#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Planejamento Estratégico 2027–2031 · deck + CÁLCULO DO SAM → dados/pe.json

    python geradores/gen_pe.py --fonte "C:\\Documents\\Planejamento Estratégico\\PE 27-31" \
                               --saida dados/pe.json

⚠️ ESTE GERADOR NÃO RODA NA ROTINA DIÁRIA, e é de propósito. O Fábio disse que
o PE "não sofrerá mais alterações": a fonte é estática e mora FORA da pasta da
semana, então rodá-lo todo dia só criaria uma dependência de caminho fixo que a
rotina não tem como satisfazer (a rotina resolve tudo pela pasta da semana).
`dados/pe.json` entra na família dos arquivos que **persistem** — como o
`drh.js` e o `aip.js`. Quem muda o PE roda isto à mão e republica.

⚠️ O QUE É DADO E O QUE É LAYOUT. Daqui sai o TEXTO VERBATIM de cada slide e os
NÚMEROS lidos da planilha. A arrumação na tela é do `pe/aba.js`. Nada é
reescrito, resumido ou interpretado no caminho: se um texto não for encontrado,
o gerador grita em vez de inventar.

⚠️ AS COLUNAS DA PLANILHA SÃO ACHADAS PELO RÓTULO (regra 1). A aba `Breakdown`
tem DUAS linhas chamadas "Clientes da Base" — uma sob "S/ Northwind" e outra sem
—, então o casamento usa o par (coluna C, coluna D), nunca o número da linha.

Códigos de saída: 0 gravou · 3 fonte ausente · 1 a fonte chegou quebrada.
"""
import argparse, datetime as dt, json, re, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

import openpyxl

A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
P = 'http://schemas.openxmlformats.org/presentationml/2006/main'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
RS = 'http://schemas.openxmlformats.org/package/2006/relationships'

PREFIXO_DECK = 'PE 27-31 MAN vfinal'
PREFIXO_SAM = 'CÁLCULO DO SAM'
IGNORAR = ('.parcial', '.tmp', '.crdownload')

avisos = []


def acha(pasta: Path, prefixo: str, ext: str):
    """O arquivo de maior sufixo, como manda a regra 2 — e nunca um `.parcial`."""
    cs = [p for p in pasta.iterdir()
          if p.is_file() and p.name.startswith(prefixo) and p.suffix.lower() == ext
          and not p.name.endswith(IGNORAR) and not p.name.startswith('~$')]
    return sorted(cs, key=lambda p: p.name)[-1] if cs else None


# ═══════════════════════════════════════════════ O DECK, SLIDE A SLIDE
def texto_dos_slides(cam: Path):
    """[(n, [texto, …]), …] na ORDEM REAL da apresentação.

    ⚠️ A ordem sai do `sldIdLst` + os rels, NUNCA do nome do arquivo:
    `slide12.xml` pode vir antes de `slide3.xml` na apresentação, e um deck
    reordenado passaria a contar outra história sem nada avisar.
    """
    z = zipfile.ZipFile(cam)
    pres = ET.fromstring(z.read('ppt/presentation.xml'))
    rels = ET.fromstring(z.read('ppt/_rels/presentation.xml.rels'))
    alvo = {r.get('Id'): r.get('Target') for r in rels.findall('{%s}Relationship' % RS)}
    saida = []
    lst = pres.find('{%s}sldIdLst' % P)
    for i, sid in enumerate(lst if lst is not None else [], 1):
        t = (alvo.get(sid.get('{%s}id' % R)) or '').replace('../', 'ppt/')
        if not t.startswith('ppt/'):
            t = 'ppt/' + t.lstrip('/')
        if t not in z.namelist():
            avisos.append('slide %d (%s) não está no arquivo' % (i, t))
            continue
        raiz = ET.fromstring(z.read(t))
        linhas = []
        for sp in raiz.iter('{%s}sp' % P):
            for par in sp.iter('{%s}p' % A):
                s = ''.join(x.text or '' for x in par.iter('{%s}t' % A)).strip()
                if s:
                    linhas.append(s)
        saida.append((i, linhas))
    return saida


# as linhas que são moldura do slide, não conteúdo: aparecem em todos
MOLDURA = re.compile(r'^(Propriedade Confidencial|\d{1,2})$')


def limpo(linhas):
    return [l for l in linhas if not MOLDURA.match(l)]


# ═══════════════════════════════════════════════ A PLANILHA
def num(v):
    return float(v) if isinstance(v, (int, float)) else None


def ler_sam(cam: Path):
    wb = openpyxl.load_workbook(cam, data_only=True, read_only=True)
    if 'Breakdown' not in wb.sheetnames:
        sys.exit('PAROU: a aba "Breakdown" não existe em %s — veio: %s'
                 % (cam.name, wb.sheetnames))
    ws = wb['Breakdown']
    linhas = [list(r) for r in ws.iter_rows(values_only=True)]

    def cel(r, c):
        return linhas[r][c] if r < len(linhas) and c < len(linhas[r]) else None

    # ── os anos, pelo rótulo "ANO" na coluna D ───────────────────────────────
    lin_ano = None
    for i, r in enumerate(linhas):
        if len(r) > 3 and str(r[3] or '').strip().upper() == 'ANO':
            lin_ano = i
            break
    if lin_ano is None:
        sys.exit('PAROU: não achei a linha "ANO" na aba Breakdown — '
                 'a planilha mudou de layout (regra 1)')

    anos, cols, natureza = [], [], {}
    cabnat = linhas[lin_ano - 1] if lin_ano else []
    for c in range(4, len(linhas[lin_ano])):
        v = str(linhas[lin_ano][c] or '').strip()
        m = re.fullmatch(r'(\d{4})e?', v)
        if m:
            ano = int(m.group(1))
            anos.append(ano)
            cols.append(c)
            nat = str((cabnat[c] if c < len(cabnat) else '') or '').strip().lower()
            # ⚠️ A NATUREZA SAI DA PRÓPRIA PLANILHA (Fábio, 19/10/2026: "todos os
            # anos anteriores até 2025 são o real/executado"). A linha de cima do
            # ANO diz Real · outlook · Forecast; chutar pelo ano seria errar no
            # dia em que o ciclo virar.
            natureza[str(ano)] = ('real' if nat.startswith('real')
                                  else 'outlook' if 'outlook' in nat
                                  else 'forecast' if 'forecast' in nat else '')
    if not anos:
        sys.exit('PAROU: a linha "ANO" não trouxe nenhum ano de 4 dígitos')
    sem_nat = [a for a in anos if not natureza[str(a)]]
    if sem_nat:
        avisos.append('anos sem natureza declarada na planilha (Real/outlook/'
                      'Forecast): %s' % sem_nat)

    def serie(rotulo, grupo=None):
        """A linha cujo rótulo (col D) casa — e, se `grupo`, cuja col B ou C também.

        ⚠️ O GRUPO É OBRIGATÓRIO ONDE O RÓTULO SE REPETE. "Clientes da Base"
        existe duas vezes: uma sob "S/ Northwind" e outra sem. Casar só pelo
        rótulo traria a primeira, em silêncio. E "Estimativa Receita" existe
        três vezes, uma por agregado.

        ⚠️ O GRUPO ORA MORA NA COLUNA B, ORA NA C, e isso é da planilha: as
        linhas de cliente levam o fomento em B e a situação em C ("LdI SUFRAMA"
        / "Clientes Atuais"), mas as de agregado usam ora uma ora outra —
        "LdI SUFRAMA" em B na linha 27, "S/ Northwind" em C na 33. Olhar só uma
        das duas fazia a receita LdI SUFRAMA não casar, e o market share
        calculado sumia sem nada avisar.
        """
        achadas = []
        for i, r in enumerate(linhas):
            if len(r) <= 4:
                continue
            if str(r[3] or '').strip().lower() != rotulo.strip().lower():
                continue
            gb = str(r[1] or '').strip()
            gc = str(r[2] or '').strip()
            if grupo is not None:
                alvo = grupo.strip().lower()
                if gb.lower() != alvo and gc.lower() != alvo:
                    continue
            elif gb or gc:
                continue
            achadas.append(i)
        if not achadas:
            return None
        if len(achadas) > 1:
            avisos.append('"%s" aparece em %d linhas da Breakdown (%s) — usei a '
                          'primeira' % (rotulo, len(achadas),
                                        [a + 1 for a in achadas]))
        i = achadas[0]
        return [num(cel(i, c)) for c in cols]

    S = {}
    pedidos = [
        ('total', 'TOTAL', None),
        ('base', 'Clientes da Base', None),
        ('novosSuframa', 'Novos Clientes SUFRAMA', None),
        ('novosMercados', 'Novos Mercados', None),
        ('semNorthwind', 'Total', 'S/ Northwind'),
        ('baseSemMoto', 'Clientes da Base', 'S/ Northwind'),
        ('pctNorthwind', 'Northwind', '%'),
        ('ldiSuframa', 'Estimativa Receita', 'LdI SUFRAMA'),
        ('outrosReceita', 'Estimativa Receita', 'Outros (LdI + nLdI)'),
    ]
    faltando = []
    for chave, rot, grp in pedidos:
        v = serie(rot, grp)
        if v is None:
            faltando.append(rot + (' / %s' % grp if grp else ''))
        else:
            S[chave] = v
    if 'total' not in S:
        sys.exit('PAROU: a linha TOTAL da Breakdown não foi encontrada')
    if faltando:
        avisos.append('linhas não encontradas na Breakdown: %s' % faltando)

    # ── o plano por cliente ──────────────────────────────────────────────────
    # linhas com grupo (col B) e nome (col D), acima da linha TOTAL
    i_total = next(i for i, r in enumerate(linhas)
                   if len(r) > 3 and str(r[3] or '').strip().upper() == 'TOTAL')
    clientes = []
    for i in range(lin_ano + 1, i_total):
        r = linhas[i]
        if len(r) <= 4:
            continue
        grupo, situ, nome = (str(r[1] or '').strip(), str(r[2] or '').strip(),
                             str(r[3] or '').strip())
        if not nome or not grupo:
            continue
        v = [num(cel(i, c)) for c in cols]
        if not any(x for x in v):
            continue
        prem = ''
        for c in range(max(cols) + 1, min(max(cols) + 4, len(r))):
            s = str(r[c] or '').strip()
            if len(s) > 12:
                prem = s
                break
        clientes.append({'grupo': grupo, 'situacao': situ, 'nome': nome,
                         'v': v, 'premissa': prem})

    # ── composição por fomento (o bloco solto do pé da aba) ──────────────────
    # ⚠️ Achado pelo ANO na coluna A, não por número de linha.
    fomentos = {}
    for i, r in enumerate(linhas):
        if len(r) > 3 and isinstance(r[0], (int, float)) and 1900 < r[0] < 2100:
            ano = str(int(r[0]))
            itens, j = [], i
            while j < len(linhas):
                rr = linhas[j]
                if len(rr) > 3 and str(rr[1] or '').strip() and num(rr[2]) is not None:
                    itens.append({'n': str(rr[1]).strip(), 'v': num(rr[2]),
                                  'p': num(rr[3])})
                    j += 1
                else:
                    break
            if itens:
                tot = num(cel(j, 2)) if j < len(linhas) else None
                fomentos[ano] = {'itens': itens, 'total': tot}
    # ⚠️ A soma dos fomentos pode NÃO bater com a linha TOTAL do mesmo ano — em
    # 2026 dá X contra X. Isso é da origem; o painel mostra os dois e diz
    # de quanto é a diferença (regra 4), nunca escolhe um.
    for ano, f in fomentos.items():
        if ano in [str(a) for a in anos] and f['total'] is not None:
            k = anos.index(int(ano))
            t = S['total'][k]
            if t is not None and abs(t - f['total']) > 0.05:
                avisos.append('fomentos de %s somam %.1f e a linha TOTAL diz %.1f '
                              '(diferença de %.1f)' % (ano, f['total'], t,
                                                       t - f['total']))

    # ── CAGR, se a planilha os trouxer escritos ao lado da linha TOTAL ───────
    cagr = {}
    r = linhas[i_total]
    for c in range(max(cols) + 1, len(r)):
        rot = str(r[c] or '').strip()
        if rot.upper().startswith('CAGR'):
            for d in range(c + 1, min(c + 4, len(r))):
                if num(r[d]) is not None:
                    cagr[rot] = num(r[d])
                    break
    for i in (i_total + 1, i_total + 2, i_total + 3):
        if i < len(linhas):
            rr = linhas[i]
            for c in range(max(cols) + 1, len(rr)):
                rot = str(rr[c] or '').strip()
                if rot.upper().startswith('CAGR'):
                    for d in range(c + 1, min(c + 4, len(rr))):
                        if num(rr[d]) is not None:
                            cagr[rot] = num(rr[d])
                            break

    # ── o SAM top-down (aba Sheet1) ──────────────────────────────────────────
    sam = {}
    for nome_aba in wb.sheetnames:
        ws2 = wb[nome_aba]
        ls = [list(x) for x in ws2.iter_rows(values_only=True)]
        la = next((i for i, r in enumerate(ls)
                   if len(r) > 1 and str(r[0] or '').strip().upper() == 'ANO'), None)
        lsam = next((i for i, r in enumerate(ls)
                     if len(r) > 1 and str(r[0] or '').strip().upper() == 'SAM'), None)
        if la is not None and lsam is not None:
            aa, vv = [], []
            for c in range(1, len(ls[la])):
                m = re.fullmatch(r'(\d{4})e?', str(ls[la][c] or '').strip())
                if m and c < len(ls[lsam]) and num(ls[lsam][c]) is not None:
                    aa.append(int(m.group(1)))
                    vv.append(num(ls[lsam][c]))
            if aa:
                sam = {'aba': nome_aba, 'anos': aa, 'v': vv}
                break
    if not sam:
        avisos.append('não achei a linha "SAM" em nenhuma aba — o market share '
                      'calculado não sai')

    # ── premissas ────────────────────────────────────────────────────────────
    premissas = []
    if 'Premissas' in wb.sheetnames:
        wp = wb['Premissas']
        lp = [list(r) for r in wp.iter_rows(values_only=True)]
        lano = next((i for i, r in enumerate(lp)
                     if sum(1 for c in r if isinstance(c, (int, float))
                            and 1900 < c < 2100) >= 3), None)
        colsp, anosp = [], []
        if lano is not None:
            for c, v in enumerate(lp[lano]):
                if isinstance(v, (int, float)) and 1900 < v < 2100:
                    colsp.append(c)
                    anosp.append(int(v))
        for r in lp[(lano or 0) + 1:]:
            if len(r) < 3:
                continue
            nome = str(r[1] or '').strip()
            just = str(r[2] or '').strip()
            if not nome or len(nome) < 8:
                continue
            vals = [num(r[c]) if c < len(r) else None for c in colsp]
            premissas.append({'premissa': nome, 'justificativa': just,
                              'anos': anosp, 'v': vals})

    # ── as abas quebradas, ditas em voz alta ─────────────────────────────────
    quebradas = []
    for n in wb.sheetnames:
        w = wb[n]
        refs = 0
        for r in w.iter_rows(values_only=True):
            for c in r:
                if isinstance(c, str) and '#REF!' in c:
                    refs += 1
        if refs:
            quebradas.append({'aba': n, 'celulas': refs})

    wb.close()
    return {'anos': anos, 'natureza': natureza, 'series': S, 'clientes': clientes,
            'fomentos': fomentos, 'cagr': cagr, 'sam': sam,
            'premissas': premissas, 'quebradas': quebradas}


# ═══════════════════════════════════════════════ AS METAS DO CICLO
def montar_metas(sam_dados):
    """Os quatro indicadores do slide 7, com a régua de cada um.

    ⚠️ OS VALORES SÃO LIDOS, NÃO DIGITADOS — saem das séries da Breakdown. O que
    é editorial aqui é só o NOME, a UNIDADE e a DIREÇÃO, que o slide declara e a
    planilha não carrega.

    ⚠️ O MARKET SHARE DE 2031 É O DO SLIDE (29%), por decisão do Fábio
    (19/10/2026). A planilha traz outros dois números para o mesmo alvo — X%
    na aba Premissas e X% pelo cálculo `receita LdI SUFRAMA ÷ SAM` — e o
    painel imprime os três, porque escolher um em silêncio é o que a regra 4
    proíbe. O de 2026 fecha nos três (22%).
    """
    anos = sam_dados['anos']
    S = sam_dados['series']

    def em(chave, ano):
        if chave not in S or ano not in anos:
            return None
        return S[chave][anos.index(ano)]

    base, alvo = 2026, 2031
    ms_calc = None
    if sam_dados['sam'] and 'ldiSuframa' in S:
        sa = sam_dados['sam']

        def ms(ano):
            if ano not in anos or ano not in sa['anos']:
                return None
            r = em('ldiSuframa', ano)
            d = sa['v'][sa['anos'].index(ano)]
            return (r / d * 100) if (r is not None and d) else None
        ms_calc = {'base': ms(base), 'alvo': ms(alvo)}

    metas = [
        {'id': 'fat', 'nome': 'Faturamento total', 'unidade': 'R$ mi',
         'dir': 'maior', 'base': em('total', base), 'meta': em('total', alvo),
         'serie': 'total',
         'o_que_e': 'Toda a receita que a unidade projeta faturar no exercício, '
                    'somando todos os clientes e todas as fontes de fomento.'},
        {'id': 'dep', 'nome': 'Dependência do maior cliente', 'unidade': '%',
         'dir': 'menor',
         'base': (em('pctNorthwind', base) or 0) * 100 if em('pctNorthwind', base) else None,
         'meta': (em('pctNorthwind', alvo) or 0) * 100 if em('pctNorthwind', alvo) else None,
         'serie': 'pctNorthwind', 'escala': 100,
         'o_que_e': 'Quanto do faturamento vem do maior cliente. Quanto menor, '
                    'menos a unidade depende de uma decisão só para fechar o ano.'},
        {'id': 'semprinc', 'nome': 'Faturamento sem o principal cliente',
         'unidade': 'R$ mi', 'dir': 'maior', 'base': em('semNorthwind', base),
         'meta': em('semNorthwind', alvo), 'serie': 'semNorthwind',
         'o_que_e': 'A receita que a unidade faz sem contar o maior cliente — é '
                    'a medida de quanto o resto da carteira sustenta sozinho.'},
        {'id': 'share', 'nome': 'Market share em LdI Suframa', 'unidade': '%',
         'dir': 'maior', 'base': 22.0, 'meta': 29.0, 'serie': None,
         'fonteValor': 'slide 7 do deck',
         'calc': ms_calc,
         'o_que_e': 'Quanto a unidade captura do mercado endereçável de P&D da '
                    'Lei de Informática na Suframa (o SAM).'},
    ]
    for m in metas:
        if m['base'] is None or m['meta'] is None:
            avisos.append('a meta "%s" ficou sem base ou sem alvo' % m['nome'])
    return metas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--fonte', required=True)
    ap.add_argument('--saida', required=True)
    a = ap.parse_args()

    pasta = Path(a.fonte)
    if not pasta.exists():
        print('fonte ausente: %s' % pasta)
        sys.exit(3)
    deck = acha(pasta, PREFIXO_DECK, '.pptx')
    sam = acha(pasta, PREFIXO_SAM, '.xlsx')
    if not deck or not sam:
        print('fonte ausente: deck=%s sam=%s' % (deck, sam))
        sys.exit(3)
    print('deck    : %s' % deck.name)
    print('planilha: %s' % sam.name)

    slides = [{'n': n, 'linhas': limpo(ls)} for n, ls in texto_dos_slides(deck)]
    vazios = [s['n'] for s in slides if not s['linhas']]
    if vazios:
        avisos.append('slides sem texto: %s' % vazios)
    d = ler_sam(sam)
    metas = montar_metas(d)

    out = {
        'meta': {
            'ciclo': '2027–2031',
            'deck': deck.name,
            'planilha': sam.name,
            'deckEm': dt.datetime.fromtimestamp(deck.stat().st_mtime).strftime('%d/%m/%Y'),
            'planilhaEm': dt.datetime.fromtimestamp(sam.stat().st_mtime).strftime('%d/%m/%Y'),
            'geradoEm': dt.date.today().strftime('%d/%m/%Y'),
            'anoBase': 2026, 'anoAlvo': 2031,
        },
        'slides': slides,
        'anos': d['anos'], 'natureza': d['natureza'], 'series': d['series'],
        'clientes': d['clientes'], 'fomentos': d['fomentos'], 'cagr': d['cagr'],
        'sam': d['sam'], 'premissas': d['premissas'],
        'metas': metas,
        'quebradas': d['quebradas'],
        'avisos': avisos,
    }
    Path(a.saida).write_text(json.dumps(out, ensure_ascii=False, indent=1),
                             encoding='utf-8')
    print('gravado : %s' % a.saida)
    print('  %d slides · %d anos (%s) · %d clientes no plano'
          % (len(slides), len(d['anos']), '–'.join(str(x) for x in
                                                   (d['anos'][0], d['anos'][-1])),
             len(d['clientes'])))
    nat = ' · '.join('%d %s' % (sum(1 for v in d['natureza'].values() if v == k), k)
                     for k in ('real', 'outlook', 'forecast')
                     if any(v == k for v in d['natureza'].values()))
    print('  natureza dos anos: %s' % nat)
    for m in metas:
        print('  %-36s %s → %s %s' % (m['nome'], m['base'], m['meta'], m['unidade']))
    if d['quebradas']:
        print('  ⚠ abas com #REF!: %s'
              % ', '.join('%s (%d)' % (q['aba'], q['celulas']) for q in d['quebradas']))
    for v in avisos:
        print('  ⚠ %s' % v)


if __name__ == '__main__':
    main()
