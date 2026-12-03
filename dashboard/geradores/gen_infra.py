# -*- coding: utf-8 -*-
"""Bloco INFRA — contratos de infraestrutura da unidade (locação, limpeza,
ar-condicionado, seguros, etc.), da planilha "Gestão de Contratos Manaus".

Uso: python gen_infra.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

A planilha já CALCULA o status por fórmula (dias até o fim da vigência, contra
quatro faixas: Vigente ≥120 · Renovação 30-119 · Atenção 1-29 · Vencido <1), e
em parte das linhas esse cálculo foi sobrescrito à mão com "CANCELADO" — um
quinto estado que a própria planilha usa para dizer "isto não vale mais,
apesar do que a data diria". O gerador lê o valor JÁ RESOLVIDO da coluna
Status (regra 3: não deriva uma classificação que a origem já carrega) — nunca
recalcula a partir das datas.

⚠️ A planilha tem uma caixa de resumo própria no topo (contagem por status),
cuja fórmula ficou presa nas primeiras linhas da tabela (não acompanhou o
crescimento dela) — está desatualizada e este gerador NUNCA a lê. Os totais
que o painel mostra vêm de varrer a tabela inteira, coluna Status, linha a
linha — e o relatório abaixo avisa da divergência, para não ficar invisível.
"""
import openpyxl, json, re, sys, unicodedata, pathlib, glob, argparse, datetime, calendar, collections

PREFIXO = 'Gestão de Contratos Manaus'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'infra.js'))
args = ap.parse_args()


def ausente(msg):
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


B = pathlib.Path(args.fonte)
if B.is_dir():
    achados = sorted(glob.glob(str(B / (PREFIXO + '*.xlsx'))))
    if not achados:
        ausente('nenhum "%s*.xlsx" em %s' % (PREFIXO, B))
    ARQ = pathlib.Path(achados[-1])
elif B.exists():
    ARQ = B
else:
    ausente(str(B))

lim = lambda s: re.sub(r'\s+', ' ', str(s if s is not None else '')).strip()
def norm(s): return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()

wb = openpyxl.load_workbook(ARQ, data_only=True)
nome_aba = next((n for n in wb.sheetnames if 'contrato' in norm(n)), None)
assert nome_aba, 'nenhuma aba com "contrato" no nome — abas: %s' % wb.sheetnames
ws = wb[nome_aba]

# o cabeçalho é achado pelo rótulo, nunca por número de linha fixo
hdr = None
for r in range(1, 12):
    vals = [norm(lim(ws.cell(r, c).value)) for c in range(1, ws.max_column + 1)]
    if any(v == 'item' for v in vals) and any('status' in v for v in vals):
        hdr = r
        col = {norm(lim(ws.cell(r, c).value)): c for c in range(1, ws.max_column + 1)}
        break
assert hdr, 'não achei a linha de cabeçalho (procurei "Item" + "Status")'

ROTULOS = {}
FALTANDO = []
def cid(chave_logica, *termos, obrigatoria=True):
    for k, c in col.items():
        if all(t in k for t in termos):
            ROTULOS[chave_logica] = lim(ws.cell(hdr, c).value)
            return c
    if obrigatoria:
        raise SystemExit('coluna não encontrada para %s (termos %s) — cabeçalho: %s'
                          % (chave_logica, termos, list(col)))
    FALTANDO.append(chave_logica)
    return None

cItem = cid('item', 'item')
cUni = cid('unidade', 'unidade')
cTipo = cid('tipo', 'tipo')
cEmp = cid('empresa', 'empresa')
cCnpj = cid('cnpj', 'cnpj')
cContr = cid('contrato', 'contrato')
cStart = cid('start', 'start')
cVig = cid('vigencia', 'vigenc')
cDias = cid('diasBid', 'bid')
cStatus = cid('status', 'status')
cOwnAip = cid('ownerAip', 'owner', 'aip')
cOwnApc = cid('ownerApc', 'owner', 'apc')
cAditivo = cid('aditivo', 'aditivo')
cIndice = cid('indiceReajuste', 'reajuste')
cCusto = cid('custoMensal', 'custo')
cPrazo = cid('prazoRecisorio', 'prazo', obrigatoria=False)

# data de referência: a própria planilha calcula "dias até o fim" contra uma
# célula "Date" (=TODAY()) perto do resumo — é o que dá sentido ao diasBid
dataRef = None
for r in range(1, 6):
    for c in range(1, ws.max_column + 1):
        v = ws.cell(r, c).value
        if isinstance(v, datetime.datetime):
            dataRef = v
            break
    if dataRef:
        break


def data_iso(v):
    if isinstance(v, datetime.datetime):
        return v.strftime('%Y-%m-%d')
    if v is None or lim(v) == '':
        return None
    # datas gravadas como texto "dd/mm/aaaa" em algumas linhas
    m = re.match(r'^(\d{1,2})/(\d{1,2})/(\d{4})$', lim(v))
    if m:
        d, mo, a = m.groups()
        return '%s-%s-%s' % (a, mo.zfill(2), d.zfill(2))
    return lim(v)


def custo_num(v):
    if v is None or lim(v) == '':
        return None
    if isinstance(v, (int, float)):
        return round(float(v), 2)
    s = lim(v)
    # formato brasileiro ("X"): ponto de milhar, vírgula decimal
    s = s.replace('.', '').replace(',', '.')
    try:
        return round(float(s), 2)
    except ValueError:
        return None


itens = []
for r in range(hdr + 1, ws.max_row + 1):
    item = ws.cell(r, cItem).value
    if item in (None, ''):
        continue
    status = lim(ws.cell(r, cStatus).value)
    if not status:
        continue
    itens.append({
        'item': item,
        'unidade': lim(ws.cell(r, cUni).value) or None,
        'tipo': lim(ws.cell(r, cTipo).value) or None,
        'empresa': lim(ws.cell(r, cEmp).value) or None,
        'cnpj': lim(ws.cell(r, cCnpj).value) or None,
        'contrato': lim(ws.cell(r, cContr).value) or None,
        'start': data_iso(ws.cell(r, cStart).value),
        'vigencia': data_iso(ws.cell(r, cVig).value),
        'diasBid': ws.cell(r, cDias).value if isinstance(ws.cell(r, cDias).value, (int, float)) else None,
        'status': status,
        'ownerAip': lim(ws.cell(r, cOwnAip).value) or None,
        'ownerApc': lim(ws.cell(r, cOwnApc).value) or None,
        'aditivo': lim(ws.cell(r, cAditivo).value) or None,
        'indiceReajuste': lim(ws.cell(r, cIndice).value) or None,
        'custoMensal': custo_num(ws.cell(r, cCusto).value),
        'prazoRecisorio': (lim(ws.cell(r, cPrazo).value) or None) if cPrazo else None,
    })
assert itens, 'nenhum contrato lido'

# ⚠️ A PLANILHA TRAZ LINHA DUPLICADA — a mesma empresa, com o mesmo CNPJ e o
# mesmo Nº de contrato, copiada em duas linhas (apontado pelo Fábio em
# 17/11/2026, com a planilha na tela: VANARSDEL VENDING e CHUBB SEGUROS BRASIL
# aparecem duas vezes cada, idênticas). Contar as duas infla todo total e
# todo ranking por volume — a chave da duplicata é CNPJ + Nº de contrato,
# porque são as duas colunas que IDENTIFICAM o contrato; duas linhas com o
# mesmo CNPJ e o mesmo número são o mesmo contrato, não dois contratos iguais
# por coincidência. Fica a PRIMEIRA ocorrência; a(s) seguinte(s) saem, e o
# relatório e o painel dizem quais (regra 4: o que sai da conta não sai
# calado). Linha sem CNPJ ou sem número de contrato nunca entra nesta
# comparação — chave vazia não identifica nada, e casaria linhas distintas.
vistos = set()
duplicados = []
unicos = []
for i in itens:
    chave = (i['cnpj'], i['contrato']) if i['cnpj'] and i['contrato'] else None
    if chave and chave in vistos:
        duplicados.append({'item': i['item'], 'empresa': i['empresa'],
                            'contrato': i['contrato'], 'cnpj': i['cnpj']})
        continue
    if chave:
        vistos.add(chave)
    unicos.append(i)
itens = unicos

# colunas que existem no cabeçalho mas estão vazias em TODA linha de hoje —
# diferente de "coluna não encontrada": aqui o rótulo casou, só não há dado.
CAMPOS_TEXTO = ['unidade', 'tipo', 'empresa', 'cnpj', 'contrato', 'start', 'vigencia',
                'ownerAip', 'ownerApc', 'aditivo', 'indiceReajuste', 'prazoRecisorio']
vazias = [c for c in CAMPOS_TEXTO if all(i[c] is None for i in itens)]
if any(i['custoMensal'] is None for i in itens) and all(i['custoMensal'] is None for i in itens):
    vazias.append('custoMensal')

status_cont = collections.Counter(i['status'] for i in itens)
unidade_cont = collections.Counter(i['unidade'] for i in itens if i['unidade'])
tipo_cont = collections.Counter(i['tipo'] for i in itens if i['tipo'])

# ⚠️ CANCELADO sai de toda conta de dinheiro (regra 3: quem decide que um
# contrato parou de valer é a própria planilha, pela sobrescrita manual do
# status — e contrato que parou de valer não tem custo mensal, valor total
# nem gasto corrente). `porStatus`/`porUnidade`/`porTipo` acima continuam
# contando a base inteira (28), porque alimentam o funil e os rankings por
# volume, que precisam do total para a conta fechar (regra 4).
ativos = [i for i in itens if i['status'] != 'CANCELADO']
total_ativos = len(ativos)

com_custo = [i for i in ativos if i['custoMensal'] is not None]
custo_total = round(sum(i['custoMensal'] for i in com_custo), 2)

por_unidade_custo = {}
for u in unidade_cont:
    cc = [i['custoMensal'] for i in ativos if i['unidade'] == u and i['custoMensal'] is not None]
    n_un = sum(1 for i in ativos if i['unidade'] == u)
    por_unidade_custo[u] = {'soma': round(sum(cc), 2), 'contagem': len(cc),
                             'faltam': n_un - len(cc)}

por_tipo_custo = {}
for t in tipo_cont:
    cc = [i['custoMensal'] for i in ativos if i['tipo'] == t and i['custoMensal'] is not None]
    if cc:
        por_tipo_custo[t] = round(sum(cc), 2)


def _dt(iso):
    if not iso:
        return None
    try:
        return datetime.date(*(int(x) for x in iso.split('-')))
    except Exception:
        return None


# ⚠️ "Valor total do contrato" NÃO é coluna da planilha — ela só traz "Custo
# mensal" (conferido linha a linha no cabeçalho real). É uma ESTIMATIVA:
# custo mensal × duração do contrato (de Start a Vigência, em meses corridos
# de X dias). Só entra na soma quem tem as três pontas (custo, início e
# fim); os demais ficam de fora e a contagem dos dois lados vai para a tela —
# "soma de N dos M contratos vigentes" (regra 4: a população que falta nunca
# fica muda).
def _meses(ini, fim):
    dias = (fim - ini).days
    return max(1, round(dias / 30.4368)) if dias > 0 else 1


valor_itens = []
for i in ativos:
    ini, fim, c = _dt(i['start']), _dt(i['vigencia']), i['custoMensal']
    if ini and fim and c is not None:
        valor_itens.append(c * _meses(ini, fim))
valor_total_contrato = round(sum(valor_itens), 2)
valor_total_contagem = len(valor_itens)
valor_total_faltam = total_ativos - valor_total_contagem

# ⚠️ "Gasto acumulado" é o custo mensal multiplicado pelos meses, dentro do
# ano da extração, em que o contrato de fato esteve em vigor (Start ≤ fim do
# mês E Vigência ≥ início do mês) — de janeiro até o mês da extração. NÃO
# cobre contrato CANCELADO: a planilha registra o status final, nunca a data
# em que o cancelamento ocorreu, e supor que ele rodou até a Vigência
# contratual inflaria o gasto sem como conferir (regra 1: não adivinhar o que
# a origem não registrou). O rodapé do cartão diz isso.
gasto_ano = dataRef.year if dataRef else None
gasto_total = 0.0
gasto_contagem = 0
if gasto_ano:
    mes_ref = dataRef.month
    for i in ativos:
        ini, fim, c = _dt(i['start']), _dt(i['vigencia']), i['custoMensal']
        if c is None or ini is None:
            continue
        n_meses = 0
        for m in range(1, mes_ref + 1):
            ini_mes = datetime.date(gasto_ano, m, 1)
            fim_mes = datetime.date(gasto_ano, m, calendar.monthrange(gasto_ano, m)[1])
            if ini <= fim_mes and (fim is None or fim >= ini_mes):
                n_meses += 1
        if n_meses:
            gasto_total += c * n_meses
            gasto_contagem += 1
gasto_total = round(gasto_total, 2)
gasto_faltam = len(com_custo) - gasto_contagem

# ⚠️ checa a caixa de resumo da própria planilha, só para o relatório — nunca
# para alimentar o painel (ver docstring)
resumo_planilha = None
try:
    o4 = ws['O4'].value
    if isinstance(o4, (int, float)):
        resumo_planilha = int(o4)
except Exception:
    pass

# ⚠️ NÃO "const INFRA": o bloco do AIP (dados/aip.js, de gen_staff.py) já usa
# esse nome — "AIP" é literalmente "Área de Infraestrutura Predial", e quem
# escreveu aquele gerador batizou a constante assim antes deste bloco existir.
# Duas declarações do mesmo nome não avisam (SyntaxError só na página, longe
# da causa) — achado rodando dbg2.js.
G = ['const INFRA_CONTRATOS = {',
     '  fonte:%r, dataRef:%r,' % (ARQ.name, data_iso(dataRef)),
     '  total:%d, totalAtivos:%d,' % (len(itens), total_ativos),
     '  porStatus:%s,' % json.dumps(dict(status_cont), ensure_ascii=False),
     '  porUnidade:%s,' % json.dumps(dict(unidade_cont), ensure_ascii=False),
     '  porUnidadeCusto:%s,' % json.dumps(por_unidade_custo, ensure_ascii=False),
     '  porTipo:%s,' % json.dumps(dict(tipo_cont), ensure_ascii=False),
     '  porTipoCusto:%s,' % json.dumps(por_tipo_custo, ensure_ascii=False),
     '  custoMensalTotal:%s, custoMensalContagem:%d, custoMensalFaltam:%d,' % (
         json.dumps(custo_total), len(com_custo), total_ativos - len(com_custo)),
     '  valorTotalContrato:%s, valorTotalContagem:%d, valorTotalFaltam:%d,' % (
         json.dumps(valor_total_contrato), valor_total_contagem, valor_total_faltam),
     '  gastoAno:%s, gastoAcumulado:%s, gastoContagem:%d, gastoFaltam:%d,' % (
         json.dumps(gasto_ano), json.dumps(gasto_total), gasto_contagem, gasto_faltam),
     '  colunasVazias:%s,' % json.dumps(vazias, ensure_ascii=False),
     '  duplicados:%s,' % json.dumps(duplicados, ensure_ascii=False),
     '  itens:%s' % json.dumps(itens, ensure_ascii=False, indent=2),
     '};']
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(G) + '\n', encoding='utf-8', newline='\n')

print('arquivo:', ARQ.name, '· aba:', nome_aba)
print('gravado:', saida)
print('%d contratos · data de referência %s' % (len(itens), data_iso(dataRef)))
print('  cabeçalho na linha %d · colunas: %s' % (hdr, ROTULOS))
if FALTANDO:
    print('  ⚠ colunas não encontradas (opcionais): %s' % FALTANDO)
if vazias:
    print('  colunas com rótulo mas sem dado nesta semana: %s' % vazias)
if duplicados:
    print('  ⚠ %d linha(s) duplicada(s) na planilha (mesma empresa, CNPJ e nº de contrato) '
          'removida(s) da contagem:' % len(duplicados))
    for d in duplicados:
        print('    item %s — %s (%s)' % (d['item'], d['empresa'], d['contrato']))
print('  status:')
for s, n in status_cont.most_common():
    print('    %-14s %d' % (s, n))
print('  contratos vigentes (fora CANCELADO): %d de %d' % (total_ativos, len(itens)))
print('  custo mensal: R$ %.2f em %d dos %d vigentes · %d sem valor informado'
      % (custo_total, len(com_custo), total_ativos, total_ativos - len(com_custo)))
print('  valor total do contrato (estimado: custo mensal x duracao): R$ %.2f em %d dos %d vigentes'
      % (valor_total_contrato, valor_total_contagem, total_ativos))
if gasto_ano:
    print('  gasto acumulado em %d (jan-mes da extracao): R$ %.2f em %d dos %d vigentes com custo informado'
          % (gasto_ano, gasto_total, gasto_contagem, len(com_custo)))
if resumo_planilha is not None and resumo_planilha != len(itens):
    print('  ⚠ a caixa de resumo da própria planilha diz total=%d — a tabela tem %d linhas. '
          'Ela está desatualizada (fórmula presa nas primeiras linhas); o painel usa a contagem real.'
          % (resumo_planilha, len(itens)))
