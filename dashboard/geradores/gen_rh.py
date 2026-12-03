# -*- coding: utf-8 -*-
"""Bloco "RHs em departamentos" — o quadro de colaboradores da unidade.

Uso: python gen_rh.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

A fonte é o export da aba "RHs em departamentos" do relatório institucional do
Power BI, trazido pelo `baixar_bi_rh.js`. O arquivo vem com TODAS as filiais —
o recorte de Manaus é feito aqui, pela coluna `Filial`, e não por slicer lá.
É o caminho menos frágil: uma coluna com rótulo contra um clique numa tela que
muda de layout.

⚠️ O export do Power BI põe DUAS linhas antes do cabeçalho: a dos filtros
aplicados e uma em branco. O cabeçalho é achado pelo texto, nunca pelo número da
linha (regra 1) — se um dia o Power BI acrescentar um aviso, a busca continua
funcionando.

⚠️ `Seniordade` é assim mesmo na origem, sem o "i". Não corrigir: a coluna é
localizada por esse rótulo, e "consertar" o nome aqui quebraria a leitura.
"""
import openpyxl, json, sys, re, unicodedata, pathlib, glob, argparse, datetime

PREFIXO = 'RH colaboradores'
FILIAL = 'MAN'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'rh_dep.json'))
ap.add_argument('--filial', default=FILIAL)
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
def norm(s):
    return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()

# ⚠️ sem `read_only`: o .xlsx do Power BI declara uma dimensão errada na folha,
# e no modo somente-leitura o openpyxl acredita nela — `iter_rows` devolveu UMA
# linha ("Nenhum filtro aplicado") de um arquivo com 1.994. No modo normal ele
# varre as linhas de verdade. O arquivo tem ~100 KB; não compensa economizar.
wb = openpyxl.load_workbook(ARQ, data_only=True)
wd = wb[wb.sheetnames[0]]
linhas = list(wd.iter_rows(values_only=True))
if not linhas:
    raise SystemExit('planilha vazia: %s' % ARQ)

# ── cabeçalho pelo RÓTULO ──────────────────────────────────────────────────
PEDIDAS = ['Matricula', 'Nome', 'Filial', 'Departamento', 'Cargo',
           'Seniordade', 'Condicao', 'Curso']
hdr = None
for i, ln in enumerate(linhas[:12]):
    vals = [norm(lim(c)) for c in ln]
    if 'nome' in vals and 'filial' in vals and 'departamento' in vals:
        hdr = i
        col = {norm(lim(c)): j for j, c in enumerate(ln) if lim(c)}
        break
if hdr is None:
    raise SystemExit('não achei o cabeçalho; primeiras linhas: %s'
                     % [[lim(c) for c in l] for l in linhas[:4]])
for p in PEDIDAS:
    if norm(p) not in col:
        raise SystemExit('falta a coluna "%s" — veio: %s' % (p, list(col)))

# ⚠️ o aviso de corte fica no corpo do arquivo, não num erro: sem isto, meia
# base passaria por base inteira (ver CLAUDE.md, baixar_bi_rh.js)
todo = '\n'.join(lim(c) for l in linhas[:3] for c in l)
if re.search(r'limited to \d+ rows|limitad[ao]s? a \d+ linhas', todo, re.I):
    raise SystemExit('o Power BI CORTOU o export no teto de linhas — a base está pela metade')

def cel(ln, nome):
    j = col[norm(nome)]
    return lim(ln[j]) if j < len(ln) else ''

# ── as pessoas da filial ───────────────────────────────────────────────────
EPOCA = datetime.date(1899, 12, 30)   # serial do Excel


def data_br(v):
    """DataAdmissao vem como serial do Excel na exportação do Power BI."""
    s = lim(v)
    if not s:
        return ''
    if re.fullmatch(r'\d{4,6}', s):
        try:
            return (EPOCA + datetime.timedelta(days=int(s))).strftime('%d/%m/%Y')
        except Exception:
            return ''
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})', s)
    if m:
        return '%s/%s/%s' % (m.group(3), m.group(2), m.group(1))
    return s


pessoas, outras = [], 0
for ln in linhas[hdr + 1:]:
    if not any(lim(c) for c in ln):
        continue
    fl = cel(ln, 'Filial')
    if norm(fl) != norm(args.filial):
        outras += 1
        continue
    pessoas.append({
        'mat':  cel(ln, 'Matricula'),
        'nome': cel(ln, 'Nome'),
        'pl':   cel(ln, 'PL') if norm('PL') in col else '',
        'dep':  cel(ln, 'Departamento'),
        'adm':  data_br(ln[col[norm('DataAdmissao')]] if norm('DataAdmissao') in col else ''),
        'car':  cel(ln, 'Cargo'),
        'sen':  cel(ln, 'Seniordade'),
        'form': cel(ln, 'Condicao'),
        'curso': cel(ln, 'Curso'),
    })

if not pessoas:
    raise SystemExit('nenhuma pessoa com Filial=%s — o recorte mudou?' % args.filial)

# ── as três distribuições ──────────────────────────────────────────────────
# Campo vazio não é apagado: vira "(não informado)". Sumir com ele faria as
# barras somarem menos que o total sem nada avisando (regra 4).
VAZIO = '(não informado)'


def conta(chave):
    d = {}
    for p in pessoas:
        k = p[chave] or VAZIO
        d[k] = d.get(k, 0) + 1
    # do maior para o menor; o "(não informado)" vai para o fim, onde quer que caia
    itens = sorted(d.items(), key=lambda kv: (kv[0] == VAZIO, -kv[1], kv[0]))
    return [{'k': k, 'n': n} for k, n in itens]


# ── quadro de pessoal ────────────────────────────────────────────────────────
# Desde 25/09/2026 o quadro da Visão geral do DRH sai DAQUI, e não mais de um
# bloco escrito à mão: "os números precisam bater" (Fábio). Estes agregados são
# calculados no gerador, e não no painel, porque contagem é dado — o painel só
# desenha.
#
# ⚠️ ESTÁGIO SAI DA `Seniordade`, que é o que a base carrega. Ela traz
# "Estagiario" (90 em 24/09/2026), e a coluna `Cargo` confirma com os mesmos 90
# "Estagiário" — duas colunas independentes dizendo o mesmo número.
#
# ⚠️ "CLT" É DERIVADO, e por isso vai com o nome do que ele é: a base NÃO tem
# tipo de contrato. O que dá para afirmar é "não é estagiário". Bate de perto
# com o quadro à mão (472 aqui contra 474 lá), e a diferença mora nas 2 pessoas
# que também separam os totais (562 contra 564).
EST = 'Estagiario'          # grafia da origem, sem acento
estagiarios = sum(1 for p in pessoas if (p['sen'] or '').strip() == EST)

# ── pesquisadores ────────────────────────────────────────────────────────────
# Definição do Fábio (13/10/2026): colaborador **a partir de júnior**, em
# **alocação direta**, com **formação completa** (a partir de graduado). É o
# denominador dos quatro cartões de titulação — doutores/pesquisadores — no
# lugar do total de RHs diretos.
#
# ⚠️ AQUI SAEM AS DUAS CONDIÇÕES DO CADASTRO (senioridade e formação); a
# terceira — alocação direta — mora onde o cartão "RHs diretos" é contado, no
# painel e no deck, porque ela depende da base de alocação e do mês escolhido
# lá. Duas definições de "direto" em lugares diferentes divergiriam no primeiro
# ajuste; por isso esta não é uma terceira contagem, é a marca `pq` em cada
# pessoa, que os dois consumidores apenas filtram.
#
# ⚠️ A RÉGUA É EXPLÍCITA E TEM OS DOIS LADOS. Valor que não esteja em nenhum dos
# dois não é empurrado para o lado mais próximo: fica fora do denominador E sai
# listado em `meta.pesq.naoClassificadas`, que o painel imprime na nota do
# cartão. Senioridade nova caindo calada para fora infla a porcentagem de todos
# os quatro cartões — é a regra 1 aplicada a VALOR, não a rótulo de coluna.
SEN_PESQ = ('Junior', 'Pleno', 'Senior', 'Consultor', 'Especialista',
            'PL', 'Coordenador', 'DTL', 'GEX')
# abaixo de júnior, conferido pelo `Cargo` de cada um em 13/10/2026:
#   Trainee  → "Analista de Software Trainee"   Auxiliar → "Auxiliar Administrativo"
#   Tecnico  → trilha técnica própria ("Auxiliar Técnico", "Técnico de Software")
SEN_ABAIXO = ('Estagiario', 'Trainee', 'Tecnico', 'Auxiliar')
# "a partir de graduado": quem está EM curso de pós já concluiu a graduação,
# então Especializando, Mestrando e Doutorando entram — e têm de entrar, senão
# os cartões "Doutorandos" e "Mestrandos" teriam numerador fora do denominador.
FORM_PESQ = ('Graduado', 'Especializando', 'Especializado',
             'Mestrando', 'Mestrado', 'Doutorando', 'Doutorado')
FORM_ABAIXO = ('Graduando', 'Técnico', '2º Grau')

_sp, _sa = {norm(s) for s in SEN_PESQ}, {norm(s) for s in SEN_ABAIXO}
_fp, _fa = {norm(s) for s in FORM_PESQ}, {norm(s) for s in FORM_ABAIXO}
for p in pessoas:
    p['pq'] = 1 if norm(p['sen']) in _sp and norm(p['form']) in _fp else 0

_desc = {}
for p in pessoas:
    for rot, val, dentro in (('senioridade', p['sen'], _sp | _sa),
                             ('formação', p['form'], _fp | _fa)):
        if val and norm(val) not in dentro:
            _desc['%s "%s"' % (rot, val)] = _desc.get('%s "%s"' % (rot, val), 0) + 1
NAO_CLASS = ['%s (%d)' % (k, n) for k, n in sorted(_desc.items())]

dados = {
    'meta': {
        'arquivo': ARQ.name,
        'filial': args.filial,
        'gerado': datetime.date.today().strftime('%d/%m/%Y'),
        'total': len(pessoas),
        'foraDaFilial': outras,
        'estagiarios': estagiarios,
        'naoEstagiarios': len(pessoas) - estagiarios,
        # `noQuadro` é o pesquisador SEM o corte de alocação — é a reserva de
        # que o painel se serve quando a base de alocação não veio, do mesmo
        # jeito que a titulação cai para "do quadro" nesse caso.
        'pesq': {
            'noQuadro': sum(p['pq'] for p in pessoas),
            'senioridades': list(SEN_PESQ),
            'formacoes': list(FORM_PESQ),
            'naoClassificadas': NAO_CLASS,
        },
    },
    'dep': conta('dep'),
    'form': conta('form'),
    'sen': conta('sen'),
    'pessoas': sorted(pessoas, key=lambda p: (p['dep'], p['nome'])),
}

saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

print('arquivo: %s' % ARQ.name)
print('gravado: %s' % saida)
print('%d colaboradores em %s (%d de outras filiais, descartados)'
      % (len(pessoas), args.filial, outras))
for rot, ch in (('departamentos', 'dep'), ('formações', 'form'), ('senioridades', 'sen')):
    t = dados[ch]
    print('  %-14s %2d · maiores: %s' % (
        rot, len(t), ', '.join('%s %d' % (x['k'], x['n']) for x in t[:5])))
# a soma das barras tem de fechar com o total; se não fechar, o painel mostraria
# um gráfico que contradiz o scorecard ao lado
for ch in ('dep', 'form', 'sen'):
    s = sum(x['n'] for x in dados[ch])
    if s != len(pessoas):
        raise SystemExit('as barras de "%s" somam %d e o total é %d' % (ch, s, len(pessoas)))

# ── o quadro de pessoal tem de fechar com o total, pelo mesmo motivo ──────────
m = dados['meta']
print('  quadro: %d = %d não estagiários + %d estagiários'
      % (m['total'], m['naoEstagiarios'], m['estagiarios']))
if m['naoEstagiarios'] + m['estagiarios'] != m['total']:
    raise SystemExit('o quadro não fecha: %d + %d != %d'
                     % (m['naoEstagiarios'], m['estagiarios'], m['total']))
# a titulação que vira scorecard sai da mesma lista que desenha o gráfico
_f = {x['k']: x['n'] for x in dados['form']}
print('  titulação: doutores %d · doutorandos %d · mestres %d · mestrandos %d'
      % (_f.get('Doutorado', 0), _f.get('Doutorando', 0),
         _f.get('Mestrado', 0), _f.get('Mestrando', 0)))
# Se a origem renomear uma dessas quatro, o scorecard viraria zero sem avisar.
_faltam = [k for k in ('Doutorado', 'Doutorando', 'Mestrado', 'Mestrando') if k not in _f]
if _faltam:
    print('  ⚠️ titulação ausente na base (o cartão sairia zerado): %s' % ', '.join(_faltam))

# ── pesquisadores: o denominador dos quatro cartões de titulação ─────────────
_pq = [p for p in pessoas if p['pq']]
print('  pesquisadores: %d no quadro (a partir de júnior + formação completa);'
      ' o cartão aplica ainda a alocação direta' % len(_pq))
_cs = {}
for p in _pq:
    _cs[p['sen']] = _cs.get(p['sen'], 0) + 1
print('    por senioridade: %s' % ', '.join(
    '%s %d' % (k, n) for k, n in sorted(_cs.items(), key=lambda kv: -kv[1])))
_ct = {}
for p in _pq:
    _ct[p['form']] = _ct.get(p['form'], 0) + 1
print('    titulação dentro deles: doutores %d · doutorandos %d · mestres %d · mestrandos %d'
      % (_ct.get('Doutorado', 0), _ct.get('Doutorando', 0),
         _ct.get('Mestrado', 0), _ct.get('Mestrando', 0)))
# ⚠️ GRITAR, nunca empurrar para o lado mais próximo: valor novo fica de fora do
# denominador, e um denominador menor infla os quatro cartões sem nada acusar.
if NAO_CLASS:
    print('  ⚠️ FORA DA RÉGUA DE PESQUISADOR, e por isso fora do denominador: %s'
          % '; '.join(NAO_CLASS))
    print('     (acrescente em SEN_PESQ/SEN_ABAIXO ou FORM_PESQ/FORM_ABAIXO)')
