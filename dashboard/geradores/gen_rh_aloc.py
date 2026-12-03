# -*- coding: utf-8 -*-
"""Bloco "Alocações de RHs no Tempo" — quem está alocado em quê, mês a mês.

Uso: python gen_rh_aloc.py --fonte "<pasta da semana>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

A fonte são TRÊS exports da mesma aba do Power BI, um por Tipo de Alocação
(Direto, Indireto, Administrativo). O tipo não vem como coluna — o visual só
entrega Nome, Projeto, Alocação e Período —, mas existe como filtro e tem só
três valores; exportar uma vez por valor é o que devolve a coluna. Cada linha
fica marcada com o tipo do arquivo de onde veio.

⚠️ O DEPARTAMENTO também não vem neste export. Ele entra por junção com o
"RH colaboradores" pelo NOME, que é a única chave comum aos dois. Quem não casa
não é descartado nem recebe um departamento chutado: fica como "(sem cadastro)"
e o relatório diz quantos são (regra 4).

A janela de meses é a do próprio arquivo — o recorte foi feito na origem, pelo
`baixar_bi_rh.js`: o mês anterior ao vigente e doze à frente.
"""
import openpyxl, json, sys, re, unicodedata, pathlib, glob, argparse, datetime

TIPOS = ['Direto', 'Indireto', 'Administrativo']
PREFIXO = 'RH alocacao %s'
PREFIXO_PESSOAS = 'RH colaboradores'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'rh_aloc.json'))
args = ap.parse_args()


def ausente(msg):
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


lim = lambda s: re.sub(r'\s+', ' ', str(s if s is not None else '')).strip()
def norm(s):
    return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()


B = pathlib.Path(args.fonte)
if not B.is_dir():
    ausente('%s não é uma pasta' % B)


def achar(prefixo, obrigatorio=True):
    ach = sorted(glob.glob(str(B / (prefixo + '*.xlsx'))))
    if not ach:
        if obrigatorio:
            ausente('nenhum "%s*.xlsx" em %s' % (prefixo, B))
        return None
    return pathlib.Path(ach[-1])


def ler(arq, chaves=('nome', 'periodo')):
    """Devolve (cabeçalho->índice, linhas de dados). Cabeçalho pelo RÓTULO.

    `chaves` são os rótulos que identificam a linha de cabeçalho — diferentes
    em cada arquivo: a alocação tem Nome+Periodo, o cadastro tem Nome+Filial.
    """
    # sem read_only: o .xlsx do Power BI declara dimensão errada e o modo
    # somente-leitura devolve uma linha só (ver gen_rh.py)
    wb = openpyxl.load_workbook(arq, data_only=True)
    wd = wb[wb.sheetnames[0]]
    linhas = list(wd.iter_rows(values_only=True))
    topo = '\n'.join(lim(c) for l in linhas[:3] for c in l)
    if re.search(r'limited to \d+ rows|limitad[ao]s? a \d+ linhas', topo, re.I):
        raise SystemExit('%s: o Power BI CORTOU o export no teto de linhas' % arq.name)
    for i, ln in enumerate(linhas[:12]):
        vals = [norm(lim(c)) for c in ln]
        if all(k in vals for k in chaves):
            col = {norm(lim(c)): j for j, c in enumerate(ln) if lim(c)}
            return col, linhas[i + 1:]
    # partição legitimamente vazia não tem cabeçalho de dados
    return None, []


def cel(ln, col, nome):
    j = col.get(norm(nome))
    if j is None or j >= len(ln):
        return ''
    return lim(ln[j])


# ── as pessoas, para o departamento ────────────────────────────────────────
arq_p = achar(PREFIXO_PESSOAS)
colp, linp = ler(arq_p, ('nome', 'filial', 'departamento'))
if not colp:
    raise SystemExit('%s: não achei o cabeçalho' % arq_p.name)
CAD = {}
for ln in linp:
    nm = cel(ln, colp, 'Nome')
    if not nm:
        continue
    CAD[norm(nm)] = {
        'dep': cel(ln, colp, 'Departamento'),
        'car': cel(ln, colp, 'Cargo'),
        'sen': cel(ln, colp, 'Seniordade'),
        'fil': cel(ln, colp, 'Filial'),
    }

# ── as três partições de alocação ──────────────────────────────────────────
SEM_CAD = '(sem cadastro)'
SEM_PROJ = '(sem projeto)'
linhas_lidas, arquivos, vazias = 0, [], []
# pessoa -> (chave do projeto, tipo) -> {periodo: alocacao}
gente = {}
# chave do projeto -> {grafia: (maior periodo em que apareceu, nº de linhas)}
variantes = {}


def chave_proj(nome):
    """⚠️ O projeto é identificado pelo CÓDIGO, não pelo nome.

    A origem reescreve o nome entre um mês e outro — caixa e acento mudam sem
    aviso. Em 21/09/2026 o mesmo projeto vinha como
        `04764 - SOFTEX - RESIDENCIA EM TIC 43 - MAN E`   (ago/26)
        `04764 - SOFTEX - Residência em TIC 43 - MAN E`   (set/26 em diante)
    e, agrupado por nome, virava DUAS linhas na tabela para a mesma alocação —
    uma com o mês de agosto e outra com o resto. Quem olhava via a alocação
    duplicada. Agrupar pelo código resolve; a grafia que vale é a do mês mais
    recente, que é como a origem chama o projeto hoje.
    """
    m = re.match(r'\s*(\d{3,8})\s*-\s*', str(nome or ''))
    return ('cod', m.group(1)) if m else ('nom', norm(nome) or SEM_PROJ)

for t in TIPOS:
    arq = achar(PREFIXO % t, obrigatorio=(t == 'Direto'))
    if arq is None:
        continue
    arquivos.append(arq.name)
    col, dados = ler(arq)
    if not col:
        vazias.append(t)
        continue
    n = 0
    for ln in dados:
        nome = cel(ln, col, 'Nome')
        proj = cel(ln, col, 'Proj_NomProj')
        per = cel(ln, col, 'Periodo')
        if not (nome and per):
            continue
        j = col.get(norm('Soma de Alocacao'))
        try:
            aloc = float(ln[j]) if j is not None and ln[j] not in (None, '') else 0.0
        except (TypeError, ValueError):
            aloc = 0.0
        proj = proj or SEM_PROJ
        ch = chave_proj(proj)
        v = variantes.setdefault(ch, {})
        antes = v.get(proj, ('', 0))
        v[proj] = (max(antes[0], per), antes[1] + 1)
        p = gente.setdefault(nome, {})
        k = (ch, t)
        p.setdefault(k, {})[per] = p.setdefault(k, {}).get(per, 0.0) + aloc
        n += 1
    linhas_lidas += n
    if n == 0:
        vazias.append(t)

if not gente:
    raise SystemExit('nenhuma linha de alocação — o recorte mudou?')

# ── a janela de meses sai dos próprios dados ───────────────────────────────
MESES = sorted({per for p in gente.values() for v in p.values() for per in v})
def rotulo(p):
    m = re.match(r'(\d{4})M(\d{2})', p)
    if not m:
        return p
    nm = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun',
          'jul', 'ago', 'set', 'out', 'nov', 'dez'][int(m.group(2)) - 1]
    return '%s/%s' % (nm, m.group(1)[2:])

IDX = {p: i for i, p in enumerate(MESES)}

# ── projetos, indexados para o JSON não repetir o nome mil vezes ───────────
# A grafia que vale é a do mês MAIS RECENTE em que o projeto apareceu; empate
# desempata pela que tem mais linhas. As outras ficam registradas no relatório.
NOME_DE, com_variante = {}, []
for ch, v in variantes.items():
    NOME_DE[ch] = sorted(v.items(), key=lambda kv: (kv[1][0], kv[1][1]))[-1][0]
    if len(v) > 1:
        com_variante.append((NOME_DE[ch], sorted(n for n in v if n != NOME_DE[ch])))

CHAVES = sorted({k[0] for p in gente.values() for k in p}, key=lambda c: NOME_DE[c])
PROJ = [NOME_DE[c] for c in CHAVES]
PIDX = {c: i for i, c in enumerate(CHAVES)}

pessoas, sem_cad = [], 0
for nome in sorted(gente, key=lambda s: s.lower()):
    cad = CAD.get(norm(nome))
    if not cad:
        sem_cad += 1
    linhas_p = []
    for (ch, tipo), porMes in sorted(gente[nome].items(), key=lambda kv: (NOME_DE[kv[0][0]], kv[0][1])):
        a = [0.0] * len(MESES)
        for per, v in porMes.items():
            a[IDX[per]] = round(v, 4)
        linhas_p.append({'j': PIDX[ch], 't': tipo, 'a': a})
    tot = [round(sum(l['a'][i] for l in linhas_p), 4) for i in range(len(MESES))]
    pessoas.append({
        'n': nome,
        'd': (cad or {}).get('dep') or SEM_CAD,
        'c': (cad or {}).get('car', ''),
        's': (cad or {}).get('sen', ''),
        'p': linhas_p,
        'tot': tot,
    })

dados = {
    'meta': {
        'arquivos': arquivos,
        'filial': 'MAN',
        'gerado': datetime.date.today().strftime('%d/%m/%Y'),
        'linhas': linhas_lidas,
        'semCadastro': sem_cad,
        'tiposVazios': vazias,
    },
    'meses': MESES,
    'rotulos': [rotulo(p) for p in MESES],
    'projetos': PROJ,
    'tipos': [t for t in TIPOS if any(l['t'] == t for p in pessoas for l in p['p'])],
    'pessoas': pessoas,
}

saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text(json.dumps(dados, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

print('arquivos: %s' % ', '.join(arquivos))
print('gravado: %s' % saida)
print('%d pessoas · %d projetos · %d linhas de alocação · janela %s a %s (%d meses)'
      % (len(pessoas), len(PROJ), linhas_lidas, MESES[0], MESES[-1], len(MESES)))
print('  tipos com dado: %s' % ', '.join(dados['tipos']))
# regra 4: a origem trocando a grafia no meio da janela não pode passar calado
if com_variante:
    print('  %d projetos vieram com mais de uma grafia; vale a do mês mais recente:'
          % len(com_variante))
    for vale, outras in sorted(com_variante)[:8]:
        print('     %s' % vale)
        for o in outras:
            print('       (também veio como) %s' % o)
    if len(com_variante) > 8:
        print('     ... e mais %d' % (len(com_variante) - 8))
# uma pessoa no MESMO projeto e MESMO mês em dois tipos seria dupla contagem
dupla = []
for nome, linhas in gente.items():
    porCh = {}
    for (ch, tipo), pm in linhas.items():
        for per in pm:
            porCh.setdefault((ch, per), []).append(tipo)
    for (ch, per), ts in porCh.items():
        if len(ts) > 1:
            dupla.append((nome, NOME_DE[ch], per, ts))
if dupla:
    print('  ⚠️ %d pares pessoa/projeto/mês aparecem em MAIS DE UM tipo de alocação '
          '— os percentuais somam duas vezes:' % len(dupla))
    for n, pj, per, ts in dupla[:6]:
        print('     %s · %s · %s · %s' % (n[:28], pj[:38], per, '+'.join(ts)))
if vazias:
    print('  tipos SEM nenhuma linha em %s: %s' % (dados['meta']['filial'], ', '.join(vazias)))
if sem_cad:
    # regra 4: não sumir com quem não casou, e dizer quantos são
    print('  ⚠️ %d pessoas sem correspondência no cadastro — ficam como "%s"'
          % (sem_cad, SEM_CAD))
deps = {}
for p in pessoas:
    deps[p['d']] = deps.get(p['d'], 0) + 1
print('  departamentos: %d · maiores: %s' % (len(deps), ', '.join(
    '%s %d' % (k, v) for k, v in sorted(deps.items(), key=lambda kv: -kv[1])[:5])))
