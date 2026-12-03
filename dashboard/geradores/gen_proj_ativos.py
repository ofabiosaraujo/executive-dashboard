# -*- coding: utf-8 -*-
"""Projetos Incentivados ativos — a PEA inteira do grupo ATIVOS.

Uso: python gen_proj_ativos.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

⚠️ ESTE GERADOR É IRMÃO DO gen36_sga.py, E DE PROPÓSITO. A PEA de Incentivados e
a de Internos têm a MESMA forma de aba: `Fechamento:` em C2, a linha de
extensões a partir de E2, os meses do exercício no cabeçalho `(2026Mnn)` e os
blocos `Total de Gastos`/categorias com as linhas Planejado, Outlook e
Realizado. Por isso a tabela da aba nova é a mesma do SG&A: não é imitação de
layout, é o mesmo dado com outra população.

⚠️ E ELE NÃO É O gen36_proj.py. Aquele lê a MESMA PEA para a aba do DOM, mas
exige ficha editorial no META para cada projeto (nome curto, cliente, ordem do
gantt, notas do líder) e quebra de propósito em aba que não esteja na lista.
Aqui a população é a que o Prophix classifica como ativa — 19 em 28/10/2026 —,
e ela muda sozinha quando o DRH/controladoria mexe no cadastro. Os dois leem
ARQUIVOS DIFERENTES, com prefixos que não se contêm: ver a nota do `fontes.json`.

⚠️ NADA AQUI É LOCALIZADO POR NÚMERO DE LINHA. Os blocos andam de aba para aba e
as abas trocam de número (`Sheet2` hoje é um projeto, amanhã é outro).
"""
import openpyxl, pathlib, re, json, sys, glob, argparse, collections

PREFIXO = 'PEA Projetos Ativos'
RAIZ = pathlib.Path(__file__).resolve().parent.parent
IGNORAR = ('.parcial', '.tmp', '.crdownload')

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'proj_ativos.json'))
args = ap.parse_args()


def ausente(msg):
    # 3 = a fonte não chegou. A rotina mantém o bloco da semana passada e segue;
    # quebra de verdade (exceção) sai com 1 e para.
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


# Regra 2: por PREFIXO, e `.parcial` ordena DEPOIS do arquivo bom — filtrar por
# extensão é o que impede creditar o bloco a um arquivo que ninguém leu.
B = pathlib.Path(args.fonte)
if B.is_dir():
    achados = sorted(x for x in glob.glob(str(B / (PREFIXO + '*.xlsx')))
                     if not x.endswith(IGNORAR))
    if not achados:
        ausente('nenhum "%s*.xlsx" em %s' % (PREFIXO, B))
    ARQ_FONTE = pathlib.Path(achados[-1])
elif B.exists():
    ARQ_FONTE = B
else:
    ausente(str(B))

num = lambda v: float(v) if isinstance(v, (int, float)) else 0.0
lim = lambda v: re.sub(r'\s+', ' ', str(v)).strip() if v is not None else ''

CATS = ['Equipamentos', 'Recursos Humanos Diretos', 'Recursos Humanos Indiretos',
        'Gastos com Infra', 'Livros e Periódicos', 'Materiais de Consumo', 'Viagens',
        'Treinamento', 'Serviço de Terceiros', 'Outros Correlatos', 'Taxa de Administração']
MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
ANO = 2026
ROTULO_EXT = re.compile(r'^\s*Extens\w*o\s+(\d+)\s*$', re.I)

wb = openpyxl.load_workbook(ARQ_FONTE, data_only=True)
print('arquivo:', ARQ_FONTE.name)
if 'Table of Contents' not in wb.sheetnames:
    raise SystemExit('o arquivo não tem "Table of Contents"')
toc = wb['Table of Contents']
abas = []
faltando = []
for r in range(7, 300):
    sh, nome, ext = lim(toc.cell(r, 1).value), lim(toc.cell(r, 2).value), lim(toc.cell(r, 3).value)
    if not (sh and nome):
        continue
    # o índice pode citar uma aba que não veio; `wb[sh]` cru daria KeyError com
    # a mensagem errada ("Worksheet Sheet9 does not exist")
    if sh not in wb.sheetnames:
        faltando.append('%s (%s)' % (nome, sh))
        continue
    abas.append((sh, nome, ext))
if not abas:
    raise SystemExit('o Table of Contents não listou projeto nenhum')
if faltando:
    print('  ⚠ no índice mas sem aba no arquivo: %s' % ', '.join(faltando))


def extensoes(ws):
    """A linha de extensões do cabeçalho (regra 1: por rótulo, nunca por coluna)."""
    out = []
    for c in range(1, ws.max_column + 1):
        m = ROTULO_EXT.match(lim(ws.cell(2, c).value))
        if m:
            out.append({'n': int(m.group(1)), 'periodo': lim(ws.cell(3, c).value)})
    return sorted(out, key=lambda x: x['n'])


projs, vazias, sem_total = [], [], []
for sh, nome, ext in abas:
    ws = wb[sh]
    fech = lim(ws['C2'].value)
    m = re.match(r'^(\d{1,2})/(\d{4})$', fech)
    if not m:
        raise SystemExit('%s: fechamento ilegível em C2: %r' % (nome, fech))
    fm, fy = int(m.group(1)), int(m.group(2))

    # ⚠️ A LINHA DO CABEÇALHO DE MESES É PROCURADA, NUNCA FIXA. No SG&A ela é a
    # 7; nesta PEA é a 8 — uma linha de diferença entre dois exports do mesmo
    # Prophix. Fixar o número devolveria "nenhum mês encontrado" em toda aba, que
    # foi exatamente o que a primeira versão fez.
    hdr = None
    for r in range(5, 15):
        if any(re.match(r'\(\d{4}M\d{2}\)', lim(ws.cell(r, c).value))
               for c in range(4, ws.max_column + 1)):
            hdr = r
            break
    if hdr is None:
        raise SystemExit('%s: não achei a linha de cabeçalho dos meses' % nome)

    # ⚠️ AS COLUNAS SEGUEM O PERÍODO DA EXTENSÃO, NÃO O ANO CIVIL — e é aqui que
    # esta PEA deixa de ser o SG&A. Um centro de custo interno é orçado de
    # janeiro a dezembro, e lá a coluna 5 (total) é a soma dos 12 meses. Um
    # projeto incentivado é orçado pela VIGÊNCIA da extensão: o Visionir vai de
    # 10/26 a 02/29, então a aba tem 29 colunas de mês e só TRÊS delas são de
    # 2026. Somar a coluna 5 aqui seria publicar o total da extensão inteira sob
    # um rótulo que diz 2026.
    todas, col = {}, {}
    for c in range(4, ws.max_column + 1):
        mm = re.match(r'\((\d{4})M(\d{2})\)', lim(ws.cell(hdr, c).value))
        if not mm:
            continue
        ano, mes = int(mm.group(1)), int(mm.group(2))
        todas[(ano, mes)] = c
        if ano == ANO:
            col[mes] = c
    if not col:
        # extensão que não alcança o exercício: não tem coluna de 2026 e não
        # entra na tabela — mesma regra que deixou o CAPEX - MAN fora do SG&A
        vazias.append(nome)
        continue
    ordemTodas = [todas[k] for k in sorted(todas)]

    blocos, atual = {}, None
    for r in range(18, ws.max_row + 1):
        rot2, rot3 = lim(ws.cell(r, 2).value), lim(ws.cell(r, 3).value)
        if rot2 and rot2 != 'None':
            atual = rot2
            blocos.setdefault(atual, {'rows': []})
        if atual is None:
            continue
        blocos[atual]['rows'].append(r)
        if rot3 in ('Planejado', 'Outlook', 'Realizado') and rot3 not in blocos[atual]:
            blocos[atual][rot3] = r
    if 'Total de Gastos' not in blocos:
        # ⚠️ aba sem o bloco não é motivo para parar a rotina inteira: com 19
        # projetos vindos do cadastro, um deles pode chegar em branco. Ela sai
        # da lista e é NOMEADA no relatório — some calada é que não pode.
        sem_total.append(nome)
        continue
    tg = blocos['Total de Gastos']

    # `lin12` é a fatia do EXERCÍCIO (doze posições, zero no mês que a extensão
    # não cobre); `linTodas` é a extensão inteira, e serve só para achar a linha
    # de outlook pela soma.
    lin12 = lambda r: [num(ws.cell(r, col[mes]).value) if mes in col else 0.0
                       for mes in range(1, 13)]
    linTodas = lambda r: [num(ws.cell(r, c).value) for c in ordemTodas]

    # ⚠️ A LINHA ROTULADA `Outlook` NÃO É A QUE TEM OS MESES — quem tem é a logo
    # abaixo, às vezes rotulada `YTD +YTG` e às vezes SEM RÓTULO NENHUM. É a
    # mesma armadilha do SG&A, e é a linha 101 que o `gen36_proj.py` lê como
    # `out26` nesta mesma planilha.
    # ⚠️ E A SOMA CONFERIDA É A DA EXTENSÃO INTEIRA, nunca a do exercício: a
    # coluna 5 é o total do PERÍODO da extensão, então comparar com a fatia de
    # 2026 nunca fecharia e a linha certa jamais seria encontrada.
    bruto5 = ws.cell(tg['Outlook'], 5).value
    totExt = num(bruto5)
    cand = [r for r in tg['rows'] if r >= tg['Outlook'] and r < tg.get('Realizado', 10 ** 6)]
    rOut = None
    if isinstance(bruto5, (int, float)) and abs(totExt) > 0.5:
        rOut = next((r for r in cand if abs(sum(linTodas(r)) - totExt) < 1), None)

    # ⚠️ E A COLUNA DE TOTAL DA ORIGEM PODE VIR QUEBRADA. Em 28/10/2026 oito dos
    # dezenove projetos trazem `#VALUE!` na célula de total do Outlook E nas doze
    # células de mês dessa linha — defeito de fórmula da própria PEA. Sem
    # tratamento, `num('#VALUE!')` vira X, qualquer linha zerada (a `Proteção`)
    # "fecha" com ele e o projeto é publicado com outlook ZERO e desvio −100%:
    # foi o que a primeira versão fez, com o PI GPD Manaus marcando X mi de
    # plano e 0 de outlook. Hoje cai-se na última linha COM NÚMERO antes do
    # `Realizado` — a YTD+YTG — e o projeto sai marcado em `outlookQuebrado`.
    outlook_quebrado = False
    if rOut is None:
        comNumero = [r for r in cand
                     if any(isinstance(ws.cell(r, c).value, (int, float)) for c in ordemTodas)]
        if not comNumero:
            raise SystemExit('%s: nenhuma linha de outlook tem valor mensal' % nome)
        rOut = comNumero[-1]
        outlook_quebrado = not isinstance(bruto5, (int, float))

    planM, outM = lin12(tg['Planejado']), lin12(rOut)
    plan, out = sum(planM), sum(outM)
    realCheck = lin12(tg['Realizado']) if 'Realizado' in tg else [0.0] * 12
    realTodos = realCheck
    closed = fm if fy == ANO else (12 if fy > ANO else 0)
    realM = realTodos[:closed]

    # ⚠️ OUTLOOK QUEBRADO NÃO VIRA NÚMERO — vira ausência. Com o `#VALUE!` na
    # origem, a linha YTD+YTG desses projetos traz SÓ o realizado: o pedaço
    # projetado para a frente também está quebrado. Publicar essa soma como
    # outlook dá "desvio −31%" num projeto que ninguém disse que vai gastar
    # menos — é número de defeito de fórmula com cara de medida. Fica `None`,
    # a tabela imprime "—" e a tela nomeia os projetos (regra 4).
    if outlook_quebrado and abs(out - sum(realM)) < 1:
        out, outM = None, [0.0] * 12
    # quantos meses de 2026 a extensão cobre — é o que diz se "Planejado 2026"
    # vale o ano todo ou só um pedaço dele
    meses2026 = sorted(col)

    cats = {}
    for cat in CATS:
        if cat not in blocos:
            continue
        b = blocos[cat]
        # também pela fatia do exercício, pelo mesmo motivo da linha de cima
        v = {'plan': sum(lin12(b['Planejado'])) if 'Planejado' in b else 0,
             'out': sum(lin12(b['Outlook'])) if 'Outlook' in b else 0,
             'real': sum(lin12(b['Realizado'])[:closed]) if 'Realizado' in b else 0}
        if any(v.values()):
            cats[cat] = {k: round(x, 2) for k, x in v.items()}

    # ⚠️ É AQUI QUE O MAPA DE EXTENSÕES É CONFERIDO, e de graça: a linha 2 lista
    # todas as extensões do projeto, então dá para saber se a que foi exportada
    # ainda é a última SEM abrir o navegador. A rotina semanal exporta pelo mapa
    # gravado e não checa nada (decisão do Fábio, 28/10/2026); quem avisa que o
    # mapa envelheceu é este gerador, no relatório e na tela.
    exts = extensoes(ws)
    m_ext = ROTULO_EXT.match(ext)
    exportada = int(m_ext.group(1)) if m_ext else None
    vigente = exts[-1]['n'] if exts else None
    projs.append({
        'sheet': sh, 'nome': nome, 'curto': nome, 'ext': ext,
        'periodo': exts[-1]['periodo'] if exts else '',
        'extensoes': [e['n'] for e in exts],
        'exportada': exportada, 'vigente': vigente,
        'meses2026': meses2026, 'anoParcial': len(meses2026) < 12,
        'outlookQuebrado': outlook_quebrado,
        'fechamento': fech, 'closed': closed,
        'plan': round(plan, 2), 'out': None if out is None else round(out, 2),
        'realYtd': round(sum(realM), 2), 'planYtd': round(sum(planM[:closed]), 2),
        'desvio': None if out is None else round(out - plan, 2),
        'desvioPct': None if (out is None or not plan) else round((out - plan) / plan * 100, 4),
        'planM': [round(x, 2) for x in planM], 'outM': [round(x, 2) for x in outM],
        'realM': [round(x, 2) for x in realM], 'cats': cats,
    })

if not projs:
    raise SystemExit('nenhuma aba com dados de %d' % ANO)

# ⚠️ O FECHAMENTO PODE DIVERGIR ENTRE PROJETOS, e aqui ele NÃO é travado por
# assert como no SG&A. Lá são centros de custo da mesma unidade e o fechamento é
# um só; aqui são 19 projetos com extensões e vigências próprias. Divergir é
# dado, não defeito — mas tem de aparecer: o rótulo da coluna de realizado sai
# do fechamento MAIS COMUM, e os que fogem dele vão nomeados para o JSON e para
# a tela (regra 4 e regra 5).
cont = collections.Counter(p['fechamento'] for p in projs)
fech_global = cont.most_common(1)[0][0]
closed_global = max(p['closed'] for p in projs if p['fechamento'] == fech_global)
fora = [{'nome': p['nome'], 'fechamento': p['fechamento']}
        for p in projs if p['fechamento'] != fech_global]

# ⚠️ A COLUNA DE OUTLOOK SOMA SÓ QUEM TEM OUTLOOK, e é isso que faz a coluna
# fechar com o total à vista: as linhas sem outlook imprimem "—" e não somam
# nada. Mas aí o DESVIO do total não existe — ele seria o plano de 19 projetos
# menos o outlook de 10. Fica `None`, e a tela diz quantos faltam (regra 4).
comOut = [p for p in projs if p['out'] is not None]
tot = {k: round(sum(p[k] for p in projs), 2) for k in ('plan', 'realYtd', 'planYtd')}
tot['out'] = round(sum(p['out'] for p in comOut), 2)
tot['semOutlook'] = len(projs) - len(comOut)
for k in ('planM', 'outM', 'realM'):
    n = max(len(p[k]) for p in projs)
    tot[k] = [round(sum(p[k][i] if i < len(p[k]) else 0 for p in projs), 2) for i in range(n)]
if tot['semOutlook']:
    tot['desvio'] = tot['desvioPct'] = None
else:
    tot['desvio'] = round(tot['out'] - tot['plan'], 2)
    tot['desvioPct'] = round(tot['desvio'] / tot['plan'] * 100, 4) if tot['plan'] else 0.0

categorias = {}
for p in projs:
    for k, v in p['cats'].items():
        d = categorias.setdefault(k, {'plan': 0, 'out': 0, 'real': 0})
        for f in d:
            d[f] = round(d[f] + v[f], 2)

# ⚠️ MAPA VELHO NÃO SAI CALADO. A rotina exporta pelo mapa gravado; se a PEA
# ganhou uma extensão desde o último `--mapear`, o número desta aba é o da
# extensão ANTERIOR — certo em si, errado como "a vigente". Vai para a tela e
# para o relatório, com o comando que conserta.
velhas = [{'nome': p['nome'], 'exportada': p['exportada'], 'vigente': p['vigente']}
          for p in projs
          if p['vigente'] and p['exportada'] and p['exportada'] != p['vigente']]

data = {'fechamento': fech_global, 'closed': closed_global, 'meses': MESES, 'ano': ANO,
        'arquivo': ARQ_FONTE.name, 'projs': projs, 'total': tot, 'categorias': categorias,
        'fechamentosDiferentes': fora, 'semDados': vazias, 'semTotal': sem_total,
        'extensaoVelha': velhas,
        'outlookQuebrado': [p['nome'] for p in projs if p['outlookQuebrado']]}
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
print('gravado:', saida)

print('fechamento %s (%d meses fechados) · %d projetos ativos'
      % (fech_global, closed_global, len(projs)))
for p in sorted(projs, key=lambda x: -x['plan']):
    if p['out'] is None:
        print('  %-46s %-12s plan %12.0f out %12s %25s real %12.0f'
              % (p['nome'][:46], p['ext'], p['plan'], '—', '(sem outlook na PEA)', p['realYtd']))
    else:
        print('  %-46s %-12s plan %12.0f out %12.0f desvio %+11.0f (%+6.2f%%) real %12.0f'
              % (p['nome'][:46], p['ext'], p['plan'], p['out'], p['desvio'],
                 p['desvioPct'], p['realYtd']))
if fora:
    print('  ⚠ fechamento diferente de %s: %s' % (fech_global,
          ', '.join('%s (%s)' % (x['nome'][:34], x['fechamento']) for x in fora)))
if vazias:
    print('  (fora: %s — sem meses de %d na extensão)' % (', '.join(vazias), ANO))
if sem_total:
    print('  ⚠ sem bloco "Total de Gastos": %s' % ', '.join(sem_total))
semOut = [p['nome'] for p in projs if p['out'] is None]
if semOut:
    print('  ⚠ SEM OUTLOOK NA PEA (#VALUE! na origem) em %d de %d projetos — a'
          ' linha YTD+YTG deles só tem o realizado:' % (len(semOut), len(projs)))
    for n in semOut:
        print('      %s' % n)
    print('      a tabela imprime "—" nesses, e o desvio do total não é calculado')
if velhas:
    print('  ⚠ MAPA DE EXTENSÕES DESATUALIZADO em %d projeto(s):' % len(velhas))
    for v in velhas:
        print('      %-44s exportada E%02d, vigente E%02d'
              % (v['nome'][:44], v['exportada'], v['vigente']))
    print('      rode:  node baixar_prophix.js --fonte "Ativos" --mapear')

# as travas de sempre: as parcelas têm de fechar com os totais
assert abs(sum(tot['outM']) - tot['out']) < 1, 'série mensal de outlook não fecha'
assert abs(sum(tot['planM']) - tot['plan']) < 1, 'série mensal de planejado não fecha'
assert abs(sum(tot['realM']) - tot['realYtd']) < 1, 'série mensal de realizado não fecha'
