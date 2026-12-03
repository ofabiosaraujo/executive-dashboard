#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Série histórica do faturamento, das pastas de semana → dados/pe_hist.json

    python geradores/gen_pe_hist.py --base "../Base de Dados" --saida dados/pe_hist.json

⚠️ POR QUE ISTO EXISTE. Nenhuma das bases do painel guarda histórico: `fat.js` é
a fotografia do exercício (YtD + Outlook) e `nn_data.json` é a extração do dia.
Sem série não há evolução mensal nem leitura de ritmo — e o PE precisa das duas.

⚠️ O ARQUIVO MORTO JÁ EXISTE, e é a pasta da semana. O `baixar.js` grava cada
planilha com a data de modificação no SharePoint, justamente para a pasta virar
o registro de qual versão gerou qual número. Então a série não é "acumulada"
num estado à parte que pode corromper: ela é **rederivada** dos arquivos
guardados. Apagar o `pe_hist.json` e rodar de novo devolve a mesma série.

⚠️ MAS LER TODAS AS PLANILHAS A CADA EXECUÇÃO CUSTA CARO — são ~X MB cada e o
`gen_fat.py` leva 9 s numa só. Por isso o que já foi lido fica em cache, chaveado
pelo nome do arquivo: a rotina lê só o que chegou desde a última vez. O cache é
conferência, não verdade — some sem perda.

⚠️ E O QUE ESTA SÉRIE MEDE NÃO É "FATURAMENTO DO MÊS". O YtD da planilha é o
CONTRATADO ACUMULADO do exercício, e ele pode CAIR de uma semana para a outra
quando uma linha é reavaliada (aconteceu na S38, com o Teclado digital da Contoso
indo de R$ X para R$ X). Então a diferença entre dois pontos não é
receita do período — é movimento da carteira. O painel rotula como "posição no
fim do mês", nunca como "faturamento do mês".

Códigos de saída: 0 gravou · 3 base ausente.
"""
import argparse, datetime as dt, json, re, sys
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pel_cubo as pc

PREFIXO = 'MANAUS PROJETOS OPORTUNIDADES'
IGNORAR = ('.parcial', '.tmp', '.crdownload')
APOSTAS_JSON = Path(__file__).resolve().parent.parent / 'dados' / 'apostas.json'


def le_cubo(cam: Path):
    """O mesmo ponto, a partir de um extrato do cubo (desde 01/12/2026).

    ⚠️ A CONTA É A DO `pel_cubo` — a mesma do fat.js do dia. E o premissado usa
    as marcações de apostas VIGENTES QUANDO O PONTO FOI LIDO: o cache guarda o
    ponto pelo nome do arquivo, então o dia fica com as marcas daquele dia.
    Refazer a série do zero (apagar o pe_hist.json) recalcula os dias antigos
    com as marcas de hoje — e isso tem de ser dito, não descoberto."""
    proj, val, _, anos = pc.ler(cam)
    aposta, _ = pc.apostas_validas(proj, pc.marcas(APOSTAS_JSON) or {})
    hoje = dt.date.today().year
    out = {}
    for a in sorted(anos):
        ty, to = pc.totais(proj, val, aposta, a)
        out[str(a)] = {'ytd': ty / 1e6, 'outlook': to / 1e6}
    tgt = pc.META.get(hoje, (None,))[0]
    return {'aba': 'cubo', 'target': tgt / 1e6 if tgt else None, 'anos': out}, None


def num(v):
    return float(v) if isinstance(v, (int, float)) else 0.0


def le_planilha(cam: Path):
    """YtD e Outlook por exercício, da aba datada. Devolve None se não der.

    A âncora da linha de totais é a MESMA do `gen_fat.py`: a última linha sem
    cliente antes da linha do Target. Duas definições da mesma linha divergiriam
    no primeiro ajuste, e aí a série contaria outra coisa que o painel.
    """
    wb = openpyxl.load_workbook(cam, data_only=True, read_only=False)
    try:
        datadas = sorted(s for s in wb.sheetnames if re.fullmatch(r'\d{8}', s.strip()))
        if not datadas:
            return None, 'nenhuma aba datada'
        ws = wb[datadas[-1]]
        lin_target = None
        for r in range(1, ws.max_row + 1):
            v = ws.cell(r, 10).value
            if isinstance(v, str) and v.strip() == 'Target':
                lin_target = r
                break
        if not lin_target:
            return None, 'linha do Target não encontrada'
        lin_tot = None
        for r in range(lin_target - 1, 1, -1):
            if (ws.cell(r, 3).value is None and num(ws.cell(r, 11).value) > 1e6
                    and num(ws.cell(r, 14).value) > 1e6):
                lin_tot = r
                break
        if not lin_tot:
            return None, 'linha de totais não encontrada'

        # os exercícios, pelo RÓTULO do cabeçalho (regra 1) — e desempatando
        # pelo valor na linha de totais, como o gen_fat faz: há um segundo
        # "Outlook 2026" vazio na coluna AC
        anos = {}
        for c in range(1, ws.max_column + 1):
            t = str(ws.cell(1, c).value or '').strip()
            m = re.fullmatch(r'(YtD|Outlook)\s+(\d{4})', t, re.I)
            if m and isinstance(ws.cell(lin_tot, c).value, (int, float)):
                anos.setdefault(int(m.group(2)), {})[m.group(1).lower()] = \
                    num(ws.cell(lin_tot, c).value)
        if not anos:
            # planilha antiga, de antes das colunas por ano: vale o par 11/14
            anos = {None: {'ytd': num(ws.cell(lin_tot, 11).value),
                           'outlook': num(ws.cell(lin_tot, 14).value)}}
        tgt = num(ws.cell(lin_target, 11).value)
        return {'aba': datadas[-1], 'target': tgt / 1e6,
                'anos': {str(k): {'ytd': v.get('ytd', 0) / 1e6,
                                  'outlook': v.get('outlook', 0) / 1e6}
                         for k, v in anos.items() if k}}, None
    finally:
        wb.close()


def data_do_nome(nome: str):
    m = re.search(r'(\d{8})', nome)
    if not m:
        return None
    try:
        return dt.datetime.strptime(m.group(1), '%Y%m%d').date()
    except ValueError:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True, help='pasta que contém as "Semana NN"')
    ap.add_argument('--saida', required=True)
    ap.add_argument('--ano', type=int, default=None,
                    help='exercício a acompanhar; sem isto, o ano de hoje')
    a = ap.parse_args()

    base = Path(a.base)
    if not base.exists():
        print('base ausente: %s' % base)
        sys.exit(3)
    ano = a.ano or dt.date.today().year
    saida = Path(a.saida)

    antes = {}
    if saida.exists():
        try:
            antes = {p['arquivo']: p for p in json.loads(
                saida.read_text(encoding='utf-8')).get('pontos', [])}
        except Exception as e:
            print('  cache ilegível (%s) — refazendo do zero' % e)

    arquivos = []
    for pasta in sorted(base.iterdir()):
        if not pasta.is_dir() or 'Semana' not in pasta.name:
            continue
        for f in pasta.iterdir():
            if (f.is_file() and f.name.startswith(PREFIXO)
                    and f.suffix.lower() == '.xlsx'
                    and not f.name.endswith(IGNORAR) and not f.name.startswith('~$')):
                arquivos.append((pasta.name, f))
            # ⚠️ E OS EXTRATOS DO CUBO, que substituíram a planilha em 01/12/2026.
            # No mesmo dia, um ponto do cubo e um da planilha disputam a data, e
            # vale o de nome maior (regra 2) — "PEL…" > "MANAUS…", ou seja, o
            # cubo, que é a fonte do painel desde então.
            elif (f.is_file() and f.name.startswith(pc.PREFIXO)
                    and f.suffix.lower() == '.csv' and not f.name.endswith(IGNORAR)):
                arquivos.append((pasta.name, f))
    if not arquivos:
        print('nenhuma planilha de faturamento nas pastas de semana')
        sys.exit(3)

    pontos, lidos, reaproveitados, falhas = [], 0, 0, []
    for semana, f in sorted(arquivos, key=lambda x: x[1].name):
        cubo = f.suffix.lower() == '.csv'
        # ⚠️ O EXTRATO DE HOJE É RELIDO SEMPRE: ele é regravado a cada execução do
        # dia (mesmo nome) e as marcações podem mudar no meio do dia. Os dias
        # passados ficam no cache — é o que os congela com as marcas daquele dia.
        de_hoje = cubo and data_do_nome(f.name) == dt.date.today()
        if f.name in antes and not de_hoje:
            pontos.append(antes[f.name])
            reaproveitados += 1
            continue
        try:
            d, erro = le_cubo(f) if cubo else le_planilha(f)
        except Exception as e:                    # extrato quebrado não derruba a série
            d, erro = None, str(e)
        if not d:
            falhas.append('%s: %s' % (f.name, erro))
            continue
        data = data_do_nome(f.name) or dt.date.fromtimestamp(f.stat().st_mtime)
        pontos.append({'arquivo': f.name, 'semana': semana,
                       'data': data.isoformat(), 'target': d['target'],
                       'anos': d['anos']})
        lidos += 1

    # um ponto por ARQUIVO; se dois arquivos trouxerem a mesma data, vale o de
    # nome maior (regra 2: sufixo maior ganha)
    por_data = {}
    for p in sorted(pontos, key=lambda x: x['arquivo']):
        por_data[p['data']] = p
    serie = sorted(por_data.values(), key=lambda x: x['data'])

    # ── o fecho de cada mês: o ÚLTIMO ponto do mês ───────────────────────────
    # ⚠️ O último, não a média nem a soma: o YtD é acumulado, então o ponto final
    # do mês É a posição do mês. Somar daria o acumulado contado várias vezes.
    meses = {}
    for p in serie:
        meses[p['data'][:7]] = p
    mensal = [{'mes': k, 'data': v['data'], 'arquivo': v['arquivo'],
               'ytd': v['anos'].get(str(ano), {}).get('ytd'),
               'outlook': v['anos'].get(str(ano), {}).get('outlook'),
               'target': v['target']}
              for k, v in sorted(meses.items())]

    out = {
        'meta': {
            'ano': ano,
            'geradoEm': dt.date.today().strftime('%d/%m/%Y'),
            'base': str(base),
            'oQueE': 'Posição do CONTRATADO ACUMULADO (YtD) e do outlook '
                     'premissado do exercício, no fim de cada mês. NÃO é o '
                     'faturamento do mês: o YtD é acumulado e pode cair quando '
                     'uma linha da planilha é reavaliada.',
            'pontos': len(serie), 'meses': len(mensal),
        },
        'pontos': serie,
        'mensal': mensal,
        'falhas': falhas,
    }
    saida.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    print('gravado : %s' % saida)
    print('  %d planilhas (%d lidas agora, %d do cache) · %d pontos · %d meses'
          % (len(arquivos), lidos, reaproveitados, len(serie), len(mensal)))
    for m in mensal:
        print('  %s  YtD %s  outlook %s  (de %s)'
              % (m['mes'],
                 ('%7.2f' % m['ytd']) if m['ytd'] is not None else '      —',
                 ('%7.2f' % m['outlook']) if m['outlook'] is not None else '      —',
                 m['data']))
    for f in falhas:
        print('  ⚠ %s' % f)


if __name__ == '__main__':
    main()
