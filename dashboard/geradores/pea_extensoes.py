"""Lê, de um export da PEA, qual é a ÚLTIMA extensão de cada projeto.

    python geradores/pea_extensoes.py --fonte "<pasta da semana ou .xlsx>" \
                                      --cache dados/pea_vigentes.json

⚠️ A LINHA DE EXTENSÕES MORA NA LINHA 2 DA ABA, e ela lista TODAS as extensões
do projeto — não só a que foi exportada. Foi o Fábio quem apontou o caminho
(28/10/2026): *"ao acessar um projeto incentivado ativo, no cabeçalho tem uma
linha de extensões: extensão 1, extensão 2, e assim por diante. A última
extensão é a extensão vigente."*

    G2 "Extensão 01"   H2 "Extensão 02"      ← o projeto tem duas
    G3 "09/25 - 05/26" H3 "06/26 - 03/27"    ← e o período de cada uma

É isso que permite descobrir a vigente **sem ler a tela**: o grid do Prophix é
um `<canvas>` (SpreadJS) e não há texto nenhum no DOM para raspar; a lista de
"Extensão PEA" do painel Pages é a dimensão inteira, igual para todo projeto, e
o diálogo de exportação é o produto cartesiano projeto × 30 extensões. Nenhum
dos três sabe qual é a vigente. A planilha sabe.

⚠️ E A DESCOBERTA É CIRCULAR DE PROPÓSITO: para ler o cabeçalho é preciso ter
exportado alguma extensão daquele projeto. Por isso o `baixar_prophix.js`
exporta a vigente que este arquivo registrou na semana passada (ou a 01, na
primeira vez), lê o cabeçalho e, se a planilha disser que há uma mais nova,
exporta de novo. O cache é CONFERÊNCIA, não verdade: apagá-lo custa uma
exportação a mais, nunca um número errado.

Códigos de saída: 0 leu · 3 fonte ausente · 1 a fonte chegou quebrada.
"""
import argparse
import json
import pathlib
import re
import sys

import openpyxl

IGNORAR = ('.parcial', '.tmp', '.crdownload')
ROTULO = re.compile(r'^\s*Extens\w*o\s+(\d+)\s*$', re.I)


def lim(v):
    return str(v).strip() if v is not None else ''


def acha_arquivo(fonte, prefixo):
    """Regra 2: o arquivo da semana se resolve por PREFIXO, e `.parcial` ordena
    DEPOIS do arquivo bom — filtrar por extensão é o que impede creditar o bloco
    a um arquivo que ninguém leu."""
    p = pathlib.Path(fonte)
    if p.is_file():
        return p
    if not p.is_dir():
        return None
    cands = [x for x in p.glob(prefixo + '*')
             if x.suffix.lower() == '.xlsx' and not x.name.endswith(IGNORAR)]
    return max(cands, key=lambda x: x.name) if cands else None


def extensoes_da_aba(ws):
    """As extensões anunciadas no cabeçalho, com o período de cada uma.

    ⚠️ A VARREDURA É POR RÓTULO, da coluna E até o fim da linha 2 — nunca
    'G2, H2, I2'. O cabeçalho já andou de coluna neste projeto (a PEA mudou de
    layout em 06/10 e a rampa perdeu uma coluna inteira), e ler por posição
    devolveria None em silêncio, que é exatamente o que a regra 1 proíbe."""
    out = []
    for c in range(1, ws.max_column + 1):
        m = ROTULO.match(lim(ws.cell(2, c).value))
        if not m:
            continue
        out.append({'n': int(m.group(1)),
                    'rotulo': lim(ws.cell(2, c).value),
                    'periodo': lim(ws.cell(3, c).value)})
    out.sort(key=lambda x: x['n'])
    return out


def ler(arquivo):
    wb = openpyxl.load_workbook(arquivo, data_only=True, read_only=True)
    if 'Table of Contents' not in wb.sheetnames:
        raise SystemExit('o arquivo não tem "Table of Contents" — não é um export da PEA')
    toc = wb['Table of Contents']
    projs = []
    for r in range(7, 200):
        sh, nome, ext = (lim(toc.cell(r, 1).value), lim(toc.cell(r, 2).value),
                         lim(toc.cell(r, 3).value))
        if not sh or not nome:
            if sh or nome:
                continue
            break
        if sh not in wb.sheetnames:
            continue
        exts = extensoes_da_aba(wb[sh])
        m = ROTULO.match(ext)
        projs.append({
            'projeto': nome,
            'aba': sh,
            'exportada': int(m.group(1)) if m else None,
            'extensoes': [e['n'] for e in exts],
            'vigente': exts[-1]['n'] if exts else None,
            'periodo': exts[-1]['periodo'] if exts else '',
        })
    return projs


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--fonte', required=True)
    ap.add_argument('--prefixo', default='PEA Projetos Ativos')
    ap.add_argument('--cache', default='')
    ap.add_argument('--json', action='store_true', help='só o JSON, para quem chama de script')
    a = ap.parse_args()

    arq = acha_arquivo(a.fonte, a.prefixo)
    if not arq:
        print('fonte ausente: nenhum "%s*.xlsx" em %s' % (a.prefixo, a.fonte), file=sys.stderr)
        return 3
    projs = ler(arq)
    if not projs:
        print('o Table of Contents não listou projeto nenhum', file=sys.stderr)
        return 1

    vig = {p['projeto']: p['vigente'] for p in projs if p['vigente']}
    if a.cache:
        c = pathlib.Path(a.cache)
        c.parent.mkdir(parents=True, exist_ok=True)
        c.write_text(json.dumps(vig, ensure_ascii=False, indent=1), encoding='utf-8')

    if a.json:
        print(json.dumps({'arquivo': arq.name, 'projetos': projs}, ensure_ascii=False))
        return 0

    print('arquivo:', arq.name)
    desatualizados = []
    for p in sorted(projs, key=lambda x: x['projeto']):
        marca = ''
        if p['vigente'] and p['exportada'] and p['exportada'] != p['vigente']:
            marca = '  ← exportada a %02d, vigente é a %02d' % (p['exportada'], p['vigente'])
            desatualizados.append(p)
        print('  %-52s extensões %-22s vigente %s%s' % (
            p['projeto'][:52],
            ','.join('%02d' % n for n in p['extensoes']) or '(nenhuma)',
            ('%02d' % p['vigente']) if p['vigente'] else '—', marca))
    print('%d projetos · %d com extensão mais nova que a exportada'
          % (len(projs), len(desatualizados)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
