# -*- coding: utf-8 -*-
"""nn_data.json a partir do export do Jira (projeto NNM).

A aba do dashboard e o slide 3 do deck leem deste json — os dois não podem
divergir. Os status do board vêm mapeados na ordem do funil: Prospecção, Lead,
Análise Técnica, Proposta pronta, Oportunidade e Projeto. `Projeto` é o aceite
do cliente — probabilidade 100%, faltando só os trâmites regulatórios internos
até o projeto abrir — e por isso continua contando como frente ativa.

Uso: python gen_nn.py --fonte "<pasta da semana>" --data dd/mm/aaaa [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.
"""
import csv, json, sys, pathlib, re, difflib, unicodedata, glob, argparse
from datetime import datetime

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PREF_JIRA = 'Jira'
PREF_OPORTS = 'OPORTS'

_ap = argparse.ArgumentParser()
_ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .csv do Jira')
_ap.add_argument('--data', required=True, help='dd/mm/aaaa da extração do Jira')
_ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'nn_data.json'))
_ap.add_argument('--oports', help='planilha do CRM; sem isto, é achada na pasta da semana')
_ap.add_argument('--sem-crm', action='store_true',
                 help='gera só com o Jira, assumindo a queda de valor (ver abaixo)')
_args = _ap.parse_args()


def _ausente(msg):
    # 3 = a fonte não chegou. O orquestrador mantém o arquivo da semana passada
    # e segue; quebra de verdade (exceção) sai com 1 e para a rotina.
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


def _acha(pasta, pref, exts):
    # por PREFIXO, nunca pelo nome inteiro; com mais de um, vale o de sufixo maior
    achados = sorted(f for e in exts for f in glob.glob(str(pasta / (pref + '*' + e))))
    return pathlib.Path(achados[-1]) if achados else None


_B = pathlib.Path(_args.fonte)
if _B.is_dir():
    CSV = _acha(_B, PREF_JIRA, ['.csv'])
    if CSV is None:
        _ausente('nenhum "%s*.csv" em %s' % (PREF_JIRA, _B))
elif _B.exists():
    CSV = _B
else:
    _ausente(str(_B))
DATA = _args.data

# ── comentários pela API, quando o baixar_jira.js os tiver trazido ──────────
# O export CSV sai do índice de busca do Jira e ATRASA: em 16/09/2026 um
# comentário das 17:42 não estava num CSV exportado depois disso, e a aba
# mostrou como "status atual" o texto do dia anterior. O baixar_jira.js passou a
# gravar um `Jira_comentarios AAAAMMDD.json` lido da API, que vem do banco. Onde
# ele existe, é ele que vale; sem ele, tudo segue como antes.
API_COM = {}
_pasta_com = _B if _B.is_dir() else _B.parent
_achados_com = sorted(glob.glob(str(_pasta_com / 'Jira_comentarios*.json')))
if _achados_com:
    with open(_achados_com[-1], encoding='utf-8') as _f:
        API_COM = json.load(_f).get('issues', {})

# status do board, na ordem do funil → rótulo no Jira (caixa e grafia variam)
# Na Semana 38 o board mudou: `Análise de viabilidade técnica` e `Elaboração de
# proposta` viraram um estágio só, `Análise Técnica`. Os rótulos antigos seguem
# na lista de alias porque extrações anteriores ainda os trazem.
FUNIL = [
    ('Prospecção',                    ['prospectar', 'prospecção', 'prospeccao']),
    ('Lead',                          ['lead']),
    ('Análise Técnica',               ['analise tecnica', 'análise técnica',
                                       'analise de viabilidade tecnica', 'análise de viabilidade técnica',
                                       'proposta em elaboração', 'proposta em elaboracao',
                                       'elaboração de proposta', 'elaboracao de proposta']),
    ('Proposta pronta',               ['proposta pronta']),
    ('Oportunidade',                  ['oportunidade']),
    # aceite do cliente: probabilidade 100%, mas ainda faltam os trâmites
    # regulatórios internos até o projeto abrir de fato. Segue no funil ativo.
    ('Projeto',                       ['projeto']),
    ('On hold',                       ['on hold', 'onhold']),
    ('Done',                          ['done']),
    ('Cancelled',                     ['cancelled', 'cancelado']),
]
GRUPO = ['Análise Técnica']
GRUPO_NOME = 'Análise Técnica'
FORA = ['Done', 'Cancelled']

# ── workflow de quatro etapas ───────────────────────────────────────────────
# A leitura executiva junta os status do board em quatro etapas, na ordem em que
# a oportunidade caminha. `On hold`, `Cancelled` e `Done` não são etapas do
# caminho: são saídas, e ficam fora das setas.
#   Até a Semana 37 a etapa `Projeto` era lida do status `Done`, porque o board
#   não tinha um estágio próprio para o aceite — e o comentário das frentes que
#   estavam lá dizia "perdida", o que deixava a leitura duvidosa. Na Semana 38 o
#   board ganhou o status `Projeto` e a dúvida acabou: a etapa lê o status certo.
WF = [
    ('lead',  'Lead',            ['Prospecção', 'Lead']),
    ('vt',    'Análise Técnica', ['Análise Técnica', 'Proposta pronta']),
    ('opor',  'Oportunidade',    ['Oportunidade']),
    # o status do board é `Projeto`; o rótulo de vitrine é `Oportunidade Ganha`,
    # decidido pelo Fábio (19/09/2026) — a frente foi ganha, mas o projeto ainda
    # depende dos trâmites internos para abrir
    ('proj',  'Oportunidade Ganha', ['Projeto']),
]
# fora do caminho, mas ninguém desaparece da base
WF_FORA = [
    ('hold',    'On hold',              ['On hold']),
    ('perdida', 'Oportunidade perdida', ['Cancelled']),
    # `Done` fica com o rótulo do próprio board: hoje nenhuma frente da Equipe
    # Técnica está nele, e inventar um nome seria classificar no lugar da origem
    ('done',    'Done',                 ['Done']),
]
ETAPA = {}
for k, rot, sts in WF + WF_FORA:
    for st in sts: ETAPA[st] = k

norm = lambda s: re.sub(r'\s+', ' ', str(s or '')).strip()

# ── Cliente = épico ────────────────────────────────────────────────────────
# O `Custom field (Cliente)` do Jira vem vazio, mas o ÉPICO não: as colunas
# `Parent key` / `Parent summary` estão preenchidas nas 49 frentes e o nome do
# épico é o nome do cliente. É a fonte — nada de deduzir do título.
#
# Duas ressalvas, ambas explícitas de propósito:
#   1. a grafia dos épicos varia (`WOODGROVE`, `Adventura`, `RELECLOUD`) e um tem
#      erro de digitação na origem — normalizamos só a forma de escrever;
#   2. dois épicos são nome de PROJETO, não de cliente. Nesses o cliente vem do
#      casamento com a aba datada do faturamento, e o épico continua guardado.
EPICO_GRAFIA = {
    'WOODGROVE': 'Woodgrove', 'FABRIKAM': 'Fabrikam', 'TAILSPIN': 'Tailspin',
    'LUCERNE': 'Lucerne', 'PROSEWARE': 'Proseware', 'RELECLOUD': 'Relecloud',
    'TREYLINE': 'Treyline', 'HUMONGOUS': 'Humongous', 'MARGIE': 'Margie', 'CONTOSO': 'Contoso',
    'Tasman Cultural': 'Tasman Cultural',      # typo na origem
}
EPICO_CLIENTE = {
    'ARIA-ST Tema 2': 'ALPINE',        # ARIA-ST é o projeto; o cliente é a ALPINE
    'Projeto Ipe': 'FINEP',         # edital de centros temáticos da FINEP
}

def cliente(epico):
    e = EPICO_GRAFIA.get(epico, epico)
    return EPICO_CLIENTE.get(e, e)

def achar(st):
    n = norm(st).lower()
    for k, alias in FUNIL:
        if n in alias: return k
    raise SystemExit('status desconhecido no board: %r' % st)

def valor(v):
    v = norm(v)
    if not v: return None
    try: return float(v)
    except ValueError: return None

# ── último comentário ─────────────────────────────────────────────────────
# O `Custom field (Last Comment)` vem VAZIO no export; o que está preenchido são
# as 12 colunas `Comment`, cada uma no formato `dd/mm/aaaa hh:mm;accountId;texto`.
# O último comentário é o de data maior — não a última coluna, que nem sempre
# está em ordem. As menções (`[~accountid:...]`) e os links do markup do Jira
# viram texto legível.
def limpa_coment(t):
    t = re.sub(r'\[~accountid:[^\]]+\]', '', t)          # menções
    t = re.sub(r'\[([^\]|]+)\|[^\]]+\]', r'\1', t)       # [rótulo|url]
    t = re.sub(r'!\[?[^\]!]*\]?!', '', t)                 # imagens
    # URLs cruas: vários comentários são "Proposta enviada:\n<link do SharePoint>",
    # e o link ocupa cinco linhas da tabela sem dizer nada a quem lê o dashboard.
    # Sai o endereço, fica a marca de que existe anexo no Jira.
    t = re.sub(r'\*([^*\n]+)\*', r'\1', t)              # *negrito* do markup do Jira
    t = re.sub(r'\{\{([^}]*)\}\}', r'\1', t)              # {{monoespaçado}}
    tinha_link = bool(re.search(r'https?://', t))
    t = re.sub(r'https?://\S+', '', t)
    t = t.replace('\\n', ' ').replace('\n', ' ').replace('\r', ' ')
    t = re.sub(r'\s+', ' ', t)
    t = re.sub(r'\s*:\s*(?=(\S+\s*:|$))', ' · ', t)       # "a: b:" → "a · b ·"
    t = re.sub(r'(\s*·\s*)+', ' · ', t).strip(' -–—:;·')
    if tinha_link and t: t += ' (link no Jira)'
    return t

# ⚠️ A ORDEM AQUI JÁ ESTEVE INVERTIDA, e o painel mostrou comentário velho.
# `Custom field (Last Comment)` é um campo DERIVADO do Jira, preenchido por
# automação — e a automação está atrasada: em 16/09/2026 ele trazia texto de
# semanas atrás enquanto a frente já tinha comentário novo. As colunas `Comment`
# são o dado de verdade, cada uma `dd/mm/aaaa hh:mm;accountId;texto`, e dão a
# data junto. Então: quando o export traz `Comment`, vale a de data maior; o
# Last Comment só entra quando não há `Comment` nenhuma — o que acontece no
# export de "campos visíveis", que não deve mais ser usado (ver baixar_jira.js).
def coment_api(chave):
    """o mais recente dos comentários que a API trouxe para esta issue"""
    cs = API_COM.get(chave) or []
    melhor = None
    for c in cs:
        # a API devolve ISO 8601 com fuso ("2026-09-16T17:42:00.000-0400")
        m = re.match(r'(\d{4})-(\d{2})-(\d{2})', str(c.get('d') or ''))
        if not m: continue
        quando = tuple(int(x) for x in m.groups())
        if melhor is None or quando > melhor[0]:
            melhor = (quando, c)
    if melhor is None: return None
    t = limpa_coment(melhor[1].get('t') or '')
    if not t: return None
    a, mes, d = melhor[0]
    return {'d': '%02d/%02d/%04d' % (d, mes, a), 't': t}


def coment(r):
    # a API vem na frente: é o único dos três que não atrasa
    k = norm(col(r, 'Issue key'))
    if k:
        c = coment_api(k)
        if c: return c
    if COMENT:
        c = ultimo_coment(r, COMENT)
        if c: return c
    if TEM_LC:
        t = limpa_coment(col(r, 'Custom field (Last Comment)'))
        if t: return {'d': None, 't': t}
    return None

def ultimo_coment(r, cols):
    melhor = None
    for j in cols:
        v = norm(r[j]) if j < len(r) else ''
        if not v: continue
        partes = v.split(';', 2)
        if len(partes) < 3: continue
        q = dt(partes[0])
        txt = limpa_coment(partes[2])
        if not txt: continue
        if melhor is None or (q and melhor[0] and q > melhor[0]) or (q and not melhor[0]):
            melhor = (q, txt)
    if not melhor: return None
    return {'d': melhor[0].strftime('%d/%m/%Y') if melhor[0] else '—', 't': melhor[1]}

def dt(v):
    v = norm(v)
    for f in ('%d/%b/%y %I:%M %p', '%d/%m/%Y %H:%M', '%Y-%m-%d %H:%M:%S', '%d/%b/%y'):
        try: return datetime.strptime(v, f)
        except ValueError: pass
    return None

# ── valores das oportunidades: planilha OPORTS ABERTAS ─────────────────────
# O `Budget estimate` do Jira é a estimativa do time técnico; a planilha de
# oportunidades abertas é o número que o comercial mantém no CRM, com fase,
# expectativa de fechamento e probabilidade. Quando a frente aparece nas duas,
# vale o valor do CRM — e o dashboard diz de onde veio cada cifra.
if _args.oports:
    OPORTS = pathlib.Path(_args.oports)
elif _B.is_dir():
    OPORTS = _acha(_B, PREF_OPORTS, ['.xlsx'])
else:
    OPORTS = None
# O CRM não é enfeite: ele é quem dá valor às frentes que o Jira deixou sem
# `Budget estimate`. Na Semana 38, gerar sem ele derrubou o pipeline de
# R$ X para R$ X — 29% a menos, sem nada ter mudado no board.
# Fonte incompleta é fonte que não chegou: sai 3 e fica o bloco da semana passada.
#
# `--sem-crm` abre a exceção, e é EXPLÍCITO de propósito: quem roda assim está
# dizendo que aceita publicar o funil só com o `Budget estimate` do Jira. O
# painel e o deck passam a estampar de onde veio o número e o que falta — sem
# isso a cifra cairia um terço sem nada na tela dizendo por quê (regra 4).
if OPORTS is None and not _args.sem_crm:
    _ausente('planilha do CRM ("%s*.xlsx") — sem ela o valor do funil despenca'
             ' (use --sem-crm para gerar assim mesmo)' % PREF_OPORTS)
UNIDADE = 'MAN'

# Pares que o casamento por nome não acha, porque o nome interno da frente no
# Jira e o nome comercial da oportunidade no CRM não se parecem. O valor do mapa
# é um TRECHO que precisa aparecer no nome da oportunidade — assim o alias não
# quebra quando o comercial reescreve o resto do título.
ALIAS_OPORT = {
    'equinox':                                   'dataset de linguas',
    '[woodgrove] op2991':                         'op2991',
    '[alpine] aria-st - tema 2 - multitemas 2025': 'aria st',
    'teclado multilingue':               'teclado digital multilingue',
}

def chave(t):
    t = unicodedata.normalize('NFKD', str(t or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', t)).strip()

# as chaves do mapa passam pela mesma normalização dos nomes que elas procuram
ALIAS_OPORT = {chave(k): v for k, v in ALIAS_OPORT.items()}

def ler_oports(caminho):
    import openpyxl, warnings
    warnings.filterwarnings('ignore')
    ws = openpyxl.load_workbook(caminho, data_only=True).active
    # cabeçalho localizado pelo rótulo, nunca pelo número da linha
    hdr = next((r for r in range(1, 30)
                if norm(ws.cell(r, 5).value) == 'Nome do projeto'), None)
    assert hdr, 'não achei o cabeçalho da planilha de oportunidades'
    uni, itens = None, []
    for r in range(hdr + 1, ws.max_row + 1):
        u = ws.cell(r, 2).value
        if u not in (None, ''): uni = norm(u)          # a unidade só vem na 1ª linha do grupo
        if uni != UNIDADE or not ws.cell(r, 4).value: continue
        v = ws.cell(r, 6).value
        itens.append({'proj': norm(ws.cell(r, 5).value), 'emp': norm(ws.cell(r, 4).value),
                      'v': float(v) if isinstance(v, (int, float)) else None,
                      'fase': norm(ws.cell(r, 9).value), 'prev': ws.cell(r, 8).value,
                      'psuc': ws.cell(r, 11).value})
    assert itens, 'nenhuma oportunidade da unidade %s' % UNIDADE
    return itens

def casar(issues, oports):
    """Casa cada frente com uma oportunidade. Alias primeiro, depois similaridade
    de nome — e cada oportunidade é usada no máximo uma vez."""
    livres = list(range(len(oports)))
    achados = 0
    # os alias primeiro: sem isso a similaridade pode consumir a oportunidade
    # certa em outra frente antes de chegar na dona dela
    issues = sorted(issues, key=lambda i: chave(i['n']) not in ALIAS_OPORT)
    for i in issues:
        al = ALIAS_OPORT.get(chave(i['n']))
        k = next((j for j in livres if al and al in chave(oports[j]['proj'])), None) if al else None
        if al and k is None:
            raise SystemExit('alias sem par no CRM: %r → %r' % (i['n'], al))
        if k is None:
            alvo, melhor, ms = chave(i['n']), None, 0
            for j in livres:
                c = chave(oports[j]['proj'])
                r = difflib.SequenceMatcher(None, alvo, c).ratio()
                if alvo and (alvo in c or c in alvo): r = max(r, 0.9)
                if r > ms: ms, melhor = r, j
            k = melhor if ms >= 0.58 else None
        if k is None or k not in livres: continue
        livres.remove(k); o = oports[k]; achados += 1
        i['vJira'] = i['v']
        if o['v'] is not None: i['v'] = round(o['v'], 2)
        i['crm'] = {'proj': o['proj'], 'fase': o['fase'],
                    'psuc': round(o['psuc'] * 100) if isinstance(o['psuc'], (int, float)) else None}
    return achados, [oports[j] for j in livres]

rd = csv.reader(open(CSV, encoding='utf-8-sig'))
hdr = next(rd)
# o export completo repete nomes de coluna; a primeira ocorrência é a que vale
idx = {}
for i, h in enumerate(hdr): idx.setdefault(h, i)
col = lambda r, h: r[idx[h]] if h in idx and idx[h] < len(r) else ''
COMENT = [i for i, h in enumerate(hdr) if h == 'Comment']
TEM_LC = 'Custom field (Last Comment)' in idx
assert COMENT or TEM_LC, 'export sem comentário: nem colunas Comment nem Last Comment'

# ── quais linhas são FRENTES ──────────────────────────────────────────────
# O export da Semana 37 passou a trazer o projeto NNM inteiro (142 tarefas),
# incluindo as operacionais do time — "Assinar NDA", "Atualizar informações do
# PIM", "Análise de concorrência ICTs". Elas não são frentes comerciais e não
# podem entrar no funil: 71 delas estão em Done e virariam 71 "Projeto".
# O separador é o `Security Level`: as frentes vêm em `Equipe Tecnica`; o resto
# do projeto vem em `NNM`, `Equipe Laboratorio` ou vazio. Conferido contra a
# base da Semana 36: as 48 frentes que sobreviveram estão TODAS em Equipe
# Tecnica, e nenhuma tarefa operacional está.
NIVEL_FRENTE = 'Equipe Tecnica'
TEM_NIVEL = 'Security Level' in idx

issues = []
fora_nivel = 0
for r in rd:
    if not norm(col(r, 'Summary')): continue
    if TEM_NIVEL and norm(col(r, 'Security Level')) != NIVEL_FRENTE:
        fora_nivel += 1
        continue
    e = achar(col(r, 'Status'))
    up = dt(col(r, 'Updated'))
    # o export da Semana 37 não traz `Issue key`; a chave é opcional na leitura
    k, tit = norm(col(r, 'Issue key')), norm(col(r, 'Summary'))
    ep = norm(col(r, 'Parent summary'))
    assert ep, 'frente sem épico: %s — o cliente sai daí' % (k or tit)
    prev = dt(col(r, 'Due date'))
    criado = dt(col(r, 'Created'))
    resolvido = dt(col(r, 'Resolved'))
    issues.append({'k': k, 'n': tit, 'c': cliente(ep), 'ep': ep,
                   'epk': norm(col(r, 'Parent key')), 'e': e, 'wf': ETAPA[e],
                   'd': norm(col(r, 'Assignee')), 'v': valor(col(r, 'Custom field (Budget estimate)')),
                   'u': up.strftime('%d/%m/%Y') if up else '—',
                   'prev': prev.strftime('%d/%m/%Y') if prev else None,
                   'prevISO': prev.strftime('%Y-%m-%d') if prev else None,
                   'criado': criado.strftime('%d/%m/%Y') if criado else None,
                   'resolvido': resolvido.strftime('%d/%m/%Y') if resolvido else None,
                   'diasCiclo': (resolvido - criado).days if criado and resolvido else None,
                   'lc': coment(r)})

# valores do CRM entram antes de qualquer agregação — senão os totais das
# pizzas, do workflow e da carteira sairiam com a cifra antiga
n_crm, sobra_crm = (0, [])
if OPORTS:
    n_crm, sobra_crm = casar(issues, ler_oports(OPORTS))

ordem = {k: i for i, (k, _) in enumerate(FUNIL)}
issues.sort(key=lambda i: (ordem[i['e']], -(i['v'] or 0)))

estagios = []
for k, _ in FUNIL:
    ii = [i for i in issues if i['e'] == k]
    estagios.append({'k': k, 'n': len(ii), 'v': sum(i['v'] or 0 for i in ii),
                     'sem': sum(1 for i in ii if i['v'] is None),
                     'grupo': k in GRUPO, 'ausente': not ii})

ativas = [i for i in issues if i['e'] not in FORA]
prim = lambda d: d.split()[0] if d else '—'
bloco = lambda ks: [{'k': i['k'], 'n': i['n'], 'c': i['c'], 'e': i['e'], 'd': prim(i['d']), 'v': i['v']}
                    for i in issues if i['e'] in ks]
import collections as _c
# `semValor` é quantas frentes ATIVAS do cliente não têm cifra. Sem esse número
# a barra de valor da carteira mentiria por omissão: um cliente com quatro
# frentes sem estimativa apareceria como cliente pequeno, e não como cliente que
# ainda não foi orçado.
carteira = [{'c': c, 'n': n, 'v': sum(i['v'] or 0 for i in issues if i['c'] == c and i['e'] not in FORA),
             'ativas': sum(1 for i in issues if i['c'] == c and i['e'] not in FORA),
             'semValor': sum(1 for i in issues
                             if i['c'] == c and i['e'] not in FORA and i['v'] is None)}
            for c, n in _c.Counter(i['c'] for i in issues).most_common()]
carteira.sort(key=lambda x: (-x['ativas'], -x['v']))
# contagem por etapa do workflow dentro de cada cliente — é o que a barra
# empilhada da carteira desenha
for c in carteira:
    c['et'] = {k: sum(1 for i in issues if i['c'] == c['c'] and i['wf'] == k)
               for k, _, _ in WF + WF_FORA}
    c['perdido'] = sum(i['v'] or 0 for i in issues
                       if i['c'] == c['c'] and i['wf'] == 'perdida')
soma = lambda ks: sum(i['v'] or 0 for i in issues if i['e'] in ks)
cont = lambda ks: sum(1 for i in issues if i['e'] in ks)

# ── indicadores (12/11/2026) ────────────────────────────────────────────────
# Primeira versão da subaba de indicadores do Fábio Araújo, escopada pelo que o
# board de hoje de fato sustenta — ver o que ficou de fora em `lacunas`, abaixo.
#
# Taxa de vitória: GANHA (wf=proj, status Projeto) contra PERDIDA (wf=perdida,
# status Cancelled). `hold` e `done` ficam fora do denominador: pausada não é
# desfecho, e `done` é ambíguo na origem (ver o comentário do WF_FORA acima) —
# contá-la como vitória ou derrota seria uma classificação nossa por cima da do
# board (regra 3).
_ganhas = [i for i in issues if i['wf'] == 'proj']
_perdidas = [i for i in issues if i['wf'] == 'perdida']
_denomVit = len(_ganhas) + len(_perdidas)
taxaVitoria = {
    'ganhas': len(_ganhas), 'perdidas': len(_perdidas),
    'pct': round(len(_ganhas) / _denomVit * 100, 1) if _denomVit else None,
}

# Pipeline ativo por responsável: `Assignee` está preenchido em 57 de 57 frentes
# de nível Equipe Tecnica (12/11/2026) — diferente do motivo de perda e do valor
# contratado, este campo sustenta a leitura hoje. "Ativas" é a mesma definição
# da carteira por cliente: lead+vt+opor+proj+hold (on hold não é perdida).
_ATIVO_WF = {'lead', 'vt', 'opor', 'proj', 'hold'}
import collections as _c2
porResponsavel = []
for resp, _ in _c2.Counter(i['d'] for i in issues if i['d']).most_common():
    ii = [i for i in issues if i['d'] == resp and i['wf'] in _ATIVO_WF]
    if not ii: continue
    porResponsavel.append({'resp': resp, 'ativas': len(ii),
                           'v': sum(i['v'] or 0 for i in ii),
                           'semValor': sum(1 for i in ii if i['v'] is None)})
porResponsavel.sort(key=lambda x: (-x['ativas'], -x['v']))
semResp = sum(1 for i in issues if not i['d'])

# Lead time do ciclo (Created → Resolved), só nas frentes GANHAS ou PERDIDAS —
# a mesma população da taxa de vitória. `Resolved` vem esparso na origem (em
# 12/11/2026, 9 das 22 frentes fechadas têm as duas datas): o indicador sai com
# a amostra à vista, nunca escondendo quantas frentes ficaram de fora dela.
_comCiclo = [i for i in (_ganhas + _perdidas) if i['diasCiclo'] is not None]
_dias = sorted(i['diasCiclo'] for i in _comCiclo)
leadTime = {
    'n': len(_dias), 'totalFechadas': _denomVit,
    'medianaDias': _dias[len(_dias) // 2] if _dias else None,
    'mediaDias': round(sum(_dias) / len(_dias)) if _dias else None,
}

# O que o board de hoje NÃO sustenta — nomeado, não escondido (regra 4). Cada
# lacuna aqui é uma das que o próprio documento de indicadores já apontava;
# `lacunas` existe para a tela dizer isso em vez de simular um número.
lacunas = [
    {'o': 'Motivo da perda, por frente',
     'por_que': 'O Jira tem o campo "Reason for Losing the Proposal", mas está vazio em '
                'todas as frentes — ninguém o preenche hoje. Sem isso não dá para separar '
                '"perdeu para concorrente" de "cliente desistiu".'},
    {'o': 'Valor contratado (R$ assinado)',
     'por_que': 'O Budget estimate é a estimativa do time técnico, não o valor fechado. '
                'Não existe campo com o valor que de fato foi assinado.'},
    {'o': 'Tempo por etapa fina do funil',
     'por_que': 'O Jira guarda isso no campo [CHART] Time in Status, mas por ID interno de '
                'status, não por nome — decodificar exige buscar o esquema de status pela '
                'API do Jira, que o baixar_jira.js ainda não faz.'},
]

data = {
    'base': 'Jira · projeto NNM · extração de ' + DATA,
    'grupoNome': GRUPO_NOME,
    'estagios': estagios,
    'ativas': len(ativas),
    'valor': sum(i['v'] or 0 for i in ativas),
    'semValor': sum(1 for i in ativas if i['v'] is None),
    'prop': {'itens': bloco(GRUPO), 'n': cont(GRUPO), 'v': soma(GRUPO)},
    'opor': {'itens': bloco(['Oportunidade']), 'n': cont(['Oportunidade']), 'v': soma(['Oportunidade'])},
    'done': {'n': cont(['Done']), 'v': soma(['Done'])},
    'canc': {'n': cont(['Cancelled']), 'v': soma(['Cancelled'])},
    'issues': issues,
    'semCliente': sum(1 for i in issues if not i['c']),
    'carteira': carteira,
    'wf': [{'k': k, 'rot': rot,
            'n': sum(1 for i in issues if i['wf'] == k),
            'v': sum(i['v'] or 0 for i in issues if i['wf'] == k),
            'sem': sum(1 for i in issues if i['wf'] == k and i['v'] is None),
            'fora': k in [x[0] for x in WF_FORA]}
           for k, rot, _ in WF + WF_FORA],
    'semPrev': sum(1 for i in issues if i['prev'] is None),
    'semComent': sum(1 for i in issues if not i['lc']),
    # de onde saiu o comentário e se a base veio filtrada — o rodapé da aba
    # descreve a extração desta semana, não a da semana passada. Um comentário
    # sem data (`d` vazio) só pode ter vindo do Last Comment, que não a carrega.
    'lcFonte': 'Last Comment' if any(i['lc'] and not i['lc']['d'] for i in issues)
               else 'Comment',
    'temChave': any(i['k'] for i in issues),
    'foraNivel': fora_nivel,
    'nivel': NIVEL_FRENTE if TEM_NIVEL else None,
    'crm': {'arquivo': OPORTS.name if OPORTS else None, 'casadas': n_crm,
            # `ausente` só é verdadeiro quando se escolheu gerar sem o CRM: é o
            # que a aba e o slide leem para dizer que a cifra está incompleta
            'ausente': OPORTS is None,
            'semValorSemCrm': sum(1 for i in issues
                                  if not i.get('crm') and not i['v']) if OPORTS is None else 0,
            'semPar': [{'n': o['proj'], 'c': o['emp'], 'v': o['v']} for o in sobra_crm],
            'ganhas': [i['n'] for i in issues
                       if i.get('crm') and 'ganha' in i['crm']['fase'].lower()]},
    'indic': {
        'taxaVitoria': taxaVitoria,
        'porResponsavel': porResponsavel,
        'semResp': semResp,
        'leadTime': leadTime,
        'lacunas': lacunas,
    },
}
assert data['ativas'] == sum(e['n'] for e in estagios if e['k'] not in FORA)
assert abs(data['valor'] - sum(e['v'] for e in estagios if e['k'] not in FORA)) < 0.01
_saida = pathlib.Path(_args.saida)
_saida.parent.mkdir(parents=True, exist_ok=True)
_saida.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')

print('arquivo:', CSV.name, '+', OPORTS.name if OPORTS else '(sem CRM)')
print('gravado:', _saida)
print('%d frentes · %d ativas · R$ %.2f mi em pipeline · %d sem valor · %d sem cliente'
      % (len(issues), data['ativas'], data['valor'] / 1e6, data['semValor'], data['semCliente']))
if fora_nivel:
    print('  %d linhas fora do nível "%s" (tarefas operacionais do projeto) descartadas'
          % (fora_nivel, NIVEL_FRENTE))
print('  clientes (pelo épico): %d — %s'
      % (len(carteira), ', '.join('%s %d' % (c['c'], c['n']) for c in carteira[:6])))
for e in estagios:
    print('  %-32s %3d  R$ %10.2f mi%s' % (e['k'], e['n'], e['v'] / 1e6,
          '  (%d sem valor)' % e['sem'] if e['sem'] else ''))
print('  workflow:')
for w in data['wf']:
    print('    %-22s %3d  R$ %8.2f mi%s' % (w['rot'], w['n'], w['v'] / 1e6,
          '   (fora das setas)' if w['fora'] else ''))
print('  sem data prevista: %d · sem comentário: %d' % (data['semPrev'], data['semComent']))
print('  indicadores: taxa de vitoria %s%% (%d ganhas / %d perdidas)'
      % (taxaVitoria['pct'], taxaVitoria['ganhas'], taxaVitoria['perdidas']))
print('    lead time: mediana %s dias, media %s dias (%d de %d fechadas com as duas datas)'
      % (leadTime['medianaDias'], leadTime['mediaDias'], leadTime['n'], leadTime['totalFechadas']))
print('    responsaveis: %d, sem responsavel: %d' % (len(porResponsavel), semResp))
if OPORTS:
    print('  CRM: %d frentes casadas com %s' % (n_crm, OPORTS.name))
    mud = [i for i in issues if i.get('crm') and (i.get('vJira') or 0) != (i['v'] or 0)]
    for i in sorted(mud, key=lambda x: -abs((x['v'] or 0) - (x.get('vJira') or 0)))[:8]:
        print('     %-44s %10.2f → %10.2f mi' % (i['n'][:44], (i.get('vJira') or 0)/1e6, (i['v'] or 0)/1e6))
    if sobra_crm:
        print('  oportunidades do CRM sem frente no Jira:')
        for o in sobra_crm: print('     %-52s %s' % (o['proj'][:52], o['emp']))
    if data['crm']['ganhas']:
        print('  marcadas como GANHAS no CRM:', ', '.join(data['crm']['ganhas']))
