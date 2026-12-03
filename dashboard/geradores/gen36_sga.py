# -*- coding: utf-8 -*-
"""SG&A — PEA Internos, centros de custo da unidade.

Uso: python gen36_sga.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

Nada aqui é localizado por número de linha — os blocos `Total de Gastos` e as
categorias andam de aba para aba, e as próprias abas mudaram de número
(INFRA-MAN era Sheet10, depois virou Sheet8).
"""
import openpyxl, pathlib, re, json, sys, glob, argparse

PREFIXO = 'PEA Internos'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'sga_data.json'))
args = ap.parse_args()

def ausente(msg):
    # 3 = a fonte não chegou. O orquestrador mantém o arquivo da semana passada
    # e segue; quebra de verdade (exceção) sai com 1 e para a rotina.
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


# O arquivo é achado por PREFIXO porque o sufixo de data muda toda semana;
# havendo mais de um, vale o de sufixo maior.
B = pathlib.Path(args.fonte)
if B.is_dir():
    achados = sorted(glob.glob(str(B / (PREFIXO + '*.xlsx'))))
    if not achados:
        ausente('nenhum "%s*.xlsx" em %s' % (PREFIXO, B))
    ARQ_FONTE = pathlib.Path(achados[-1])
elif B.exists():
    ARQ_FONTE = B
else:
    ausente(str(B))
num = lambda v: float(v) if isinstance(v, (int, float)) else 0.0
lim = lambda v: re.sub(r'\s+', ' ', str(v)).strip()

CATS = ['Equipamentos', 'Recursos Humanos Diretos', 'Recursos Humanos Indiretos',
        'Gastos com Infra', 'Livros e Periódicos', 'Materiais de Consumo', 'Viagens',
        'Treinamento', 'Serviço de Terceiros', 'Outros Correlatos', 'Taxa de Administração']
MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

wb = openpyxl.load_workbook(ARQ_FONTE, data_only=True)
print('arquivo:', ARQ_FONTE.name)
toc = wb['Table of Contents']
abas = []
for r in range(7, 40):
    sh, nome, ext = toc.cell(r, 1).value, toc.cell(r, 2).value, toc.cell(r, 3).value
    if sh and nome: abas.append((sh, lim(nome), lim(ext)))

ccs, fech_global, closed, vazias = [], None, None, []
for sh, nome, ext in abas:
    ws = wb[sh]
    fech = lim(ws['C2'].value)
    fm, fy = (int(x) for x in fech.split('/'))
    assert fy == 2026, 'fechamento fora de 2026: ' + fech
    fech_global = fech_global or fech
    assert fech == fech_global, 'abas com fechamentos diferentes'
    closed = fm

    # colunas dos 12 meses de 2026, pelo cabeçalho (2026Mnn) da linha 7
    col = {}
    for c in range(4, ws.max_column + 1):
        m = re.match(r'\((\d{4})M(\d{2})\)', lim(ws.cell(7, c).value))
        if m and int(m.group(1)) == 2026: col[int(m.group(2))] = c
    if not col:
        # extensão encerrada antes de 2026 (CAPEX - MAN, que vai até 12/23):
        # não tem coluna de mês no exercício e não entra na aba
        vazias.append(nome); continue
    assert sorted(col) == list(range(1, 13)), (sh, sorted(col))

    # cada bloco é um rótulo na coluna 2 seguido de linhas Planejado/Outlook/Realizado
    # na coluna 3, até o próximo rótulo — nunca por número de linha
    blocos, atual = {}, None
    for r in range(18, ws.max_row + 1):
        rot2, rot3 = lim(ws.cell(r, 2).value), lim(ws.cell(r, 3).value)
        if rot2 and rot2 != 'None':
            atual = rot2
            blocos.setdefault(atual, {'rows': []})
        if atual is None: continue
        blocos[atual]['rows'].append(r)
        if rot3 in ('Planejado', 'Outlook', 'Realizado') and rot3 not in blocos[atual]:
            blocos[atual][rot3] = r
    assert 'Total de Gastos' in blocos, sh
    tg = blocos['Total de Gastos']

    lin = lambda r: [num(ws.cell(r, col[m]).value) for m in range(1, 13)]
    plan, out = num(ws.cell(tg['Planejado'], 5).value), num(ws.cell(tg['Outlook'], 5).value)
    planM = lin(tg['Planejado'])
    # ⚠️ mesma armadilha da PEA de incentivados: a linha rotulada `Outlook` NÃO
    # fecha com a coluna de total. Quem fecha é a linha logo abaixo — às vezes
    # rotulada `YTD +YTG`, às vezes sem rótulo nenhum. Procurar pela soma.
    cand = [r for r in tg['rows'] if r >= tg['Outlook'] and r < tg.get('Realizado', 10 ** 6)]
    outM = next((lin(r) for r in cand if abs(sum(lin(r)) - out) < 1), None)
    assert outM is not None, '%s: nenhuma linha de outlook fecha com a coluna de total' % nome
    realTodos = lin(tg['Realizado'])
    assert abs(sum(realTodos) - num(ws.cell(tg['Realizado'], 5).value)) < 1, \
        '%s: série mensal de realizado não fecha com a coluna de total' % nome
    # lançamentos em meses ainda abertos existem (o INFRA tem X em setembro)
    # e ficam de fora: o acumulado do painel vai até o mês de fechamento
    realM = realTodos[:closed]
    assert abs(sum(planM) - plan) < 1, \
        '%s: série mensal de planejado não fecha com a coluna de total' % nome
    realYtd, planYtd = sum(realM), sum(planM[:closed])
    cats = {}
    for c in CATS:
        if c not in blocos: continue
        b = blocos[c]
        v = {k: num(ws.cell(b[k], 5).value) for k in ('Planejado', 'Outlook', 'Realizado') if k in b}
        if any(v.values()):
            cats[c] = {'plan': v.get('Planejado', 0), 'out': v.get('Outlook', 0),
                       'real': sum(lin(b['Realizado'])[:closed]) if 'Realizado' in b else 0}
    ccs.append({'sheet': sh, 'nome': nome, 'ext': ext, 'plan': plan, 'out': out,
                'realYtd': round(realYtd, 2), 'planYtd': round(planYtd, 2),
                'desvio': round(out - plan, 2),
                'desvioPct': round((out - plan) / plan * 100, 4) if plan else 0.0,
                'planM': [round(x, 2) for x in planM], 'outM': [round(x, 2) for x in outM],
                'realM': [round(x, 2) for x in realM], 'cats': cats})

tot = {k: round(sum(c[k] for c in ccs), 2) for k in ('plan', 'out', 'realYtd', 'planYtd')}
for k in ('planM', 'outM', 'realM'):
    n = max(len(c[k]) for c in ccs)
    tot[k] = [round(sum(c[k][i] if i < len(c[k]) else 0 for c in ccs), 2) for i in range(n)]
tot['desvio'] = round(tot['out'] - tot['plan'], 2)
tot['desvioPct'] = round(tot['desvio'] / tot['plan'] * 100, 4)
categorias = {}
for c in ccs:
    for k, v in c['cats'].items():
        d = categorias.setdefault(k, {'plan': 0, 'out': 0, 'real': 0})
        for f in d: d[f] = round(d[f] + v[f], 2)

data = {'fechamento': fech_global, 'closed': closed, 'meses': MESES,
        'ccs': ccs, 'total': tot, 'categorias': categorias}
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
print('gravado:', saida)

print('fechamento %s (%d meses fechados) · %d centros de custo' % (fech_global, closed, len(ccs)))
if vazias: print('  (fora: %s — sem meses de 2026 na extensão)' % ', '.join(vazias))
assert abs(sum(tot['outM']) - tot['out']) < 1 and abs(sum(tot['planM']) - tot['plan']) < 1
assert abs(sum(tot['realM']) - tot['realYtd']) < 1
for c in sorted(ccs, key=lambda x: -x['plan']):
    print('  %-46s plan %12.0f out %12.0f desvio %+11.0f (%+6.2f%%) real %12.0f'
          % (c['nome'][:46], c['plan'], c['out'], c['desvio'], c['desvioPct'], c['realYtd']))
print('  %-46s plan %12.0f out %12.0f desvio %+11.0f (%+6.2f%%) real %12.0f'
      % ('TOTAL', tot['plan'], tot['out'], tot['desvio'], tot['desvioPct'], tot['realYtd']))
