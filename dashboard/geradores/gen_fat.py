# -*- coding: utf-8 -*-
"""Faturamento e conversões — MANAUS PROJETOS OPORTUNIDADES da semana.

Uso: python gen_fat.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

Saiu do gen36.py, que também emitia ALOC, DGR e INFRA — blocos hoje cobertos
pelo gen_aloc.py, pelo gen_dgr.py e pelo slide de AIP escrito à mão.

Tanto o arquivo quanto a aba são achados por rótulo: o arquivo por PREFIXO e a
aba pelo nome em formato de data (AAAAMMDD), valendo a maior. As linhas de
Target, GAP e totais saem dos próprios rótulos, nunca do número da linha.
"""
import openpyxl, collections, re, unicodedata, pathlib, sys, glob, argparse

PREFIXO = 'MANAUS PROJETOS OPORTUNIDADES'
RAIZ = pathlib.Path(__file__).resolve().parent.parent
M = 1e6

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'fat.js'))
args = ap.parse_args()


def ausente(msg):
    # 3 = a fonte não chegou. O orquestrador mantém o arquivo da semana passada
    # e segue; quebra de verdade (exceção) sai com 1 e para a rotina.
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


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
lim = lambda s: re.sub(r'\s+', ' ', str(s)).strip()


def norm(s):
    return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()


# a planilha traz os nomes em caixa alta; `.title()` estraga siglas (IR, KPM)
MINUS = {'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'com', 'no', 'na', 'ao', 'a', 'o'}


def caps(s):
    def rep(m):
        w = m.group(0)
        if w.lower() in MINUS: return w.lower()
        if len(w) <= 3 and w.isupper(): return w
        return w[0].upper() + w[1:].lower()
    return re.sub(r'[A-Za-zÀ-ÿ]+', rep, lim(s))


# nomes longos e sem acento na origem, reescritos à mão
ROTULO = {
 'DESENVOLVIMENTO E ESTRUTURACAO DE DATASET DE LINGUAS INDIGENAS PARA USO EM LARGE':
     'Desenvolvimento e estruturação de dataset de línguas indígenas',
 'DESENVOLVIMENTO DE TECLADO DIGITAL MULTILINGUE':
     'Teclado Digital Multilingue',
 '[MUNSON] FMT/OLYMPUS - TELETROP: PLATAFORMA DE TELECONSULTORIA EM MEDICINA TROPICAL':
     '[MUNSON] FMT/Olympus — Teletrop, teleconsultoria em medicina tropical',
}

NORM = {'FABRIKAMLEAD ELETRONICA DO BRASIL': 'FABRIKAMLEAD', 'ORION - MAN': 'ORION — MAN',
        'INSTITUTO NACIONAL DE PESQUISAS DA AMAZONIA': 'WINGTIP', 'MINISTERIO DA SAUDE': 'MIN. DA SAÚDE',
        'PROSEWARE INSTRUMENTO': 'PROSEWARE'}

# ⚠️ Correção de rótulo confirmada pelo Fábio (Semana 36): a aba 20260903 trouxe o
# TIPO da coluna 13 trocado entre duas linhas — o [MUNSON] do Ministério da Saúde
# veio como "Conversão" (é oportunidade) e o Monitoramento De Fauna da BLUEYONDER veio
# como "Oportunidade" (é a conversão). O Fábio corrigiu a planilha no mesmo dia;
# o mapa fica aqui como rede de segurança e diz, ao rodar, se ainda precisou agir.
#
# ⚠️ A BLUEYONDER SAIU DAQUI EM 01/10/2026, e a lição vale mais que a linha.
# Naquele dia o relatório voltou a dizer "TIPO CORRIGIDO AQUI: BLUEYONDER" e eu reportei
# como regressão da planilha. Não era: o Fábio havia mudado o Monitoramento de
# Fauna de Conversão para **Oportunidade de propósito**. Ou seja, este mapa
# deixou de ser rede de segurança e virou o que a regra 3 proíbe — nós
# sobrescrevendo, em silêncio, uma classificação que a origem decidiu.
#
# Uma entrada aqui só se justifica enquanto a origem está ERRADA e vai ser
# consertada. Assim que ela decide, a entrada tem de sair — senão a planilha
# muda e o painel não muda junto, que é a pior falha possível neste pipeline.
#
# ⚠️ O [MUNSON] FMT/OLYMPUS SAIU DAQUI EM 13/11/2026. Na aba de 13/11 a linha não
# casava mais: o cliente mudou de "MINISTERIO DA SAUDE" para "FINEP" E a
# coluna 13 já veio nativamente "Oportunidade" — as duas coisas que esta
# entrada existia para forçar. A trava de baixo (vistos == TIPO_CORRIGIDO) foi
# o que acusou: sem ela, o cliente teria mudado em silêncio e a entrada velha
# ficaria apontando para uma linha que não existe mais.
TIPO_CORRIGIDO = {}

# texto que não sai da planilha: explica de onde vem cada número e deriva o que o
# painel usa. Vem depois dos blocos, então enxerga FAT e CONVERSOES.
MIOLO = """/* ─── 1b. Conversões — linhas com TIPO = "Conversão" na aba datada ─────────
   ⚠️ A lista NÃO pode sair da diferença entre Outlook e YtD. Uma conversão com
   100% de probabilidade já entra integralmente no projeto contratado, então tem
   Outlook igual ao YtD e incremento zero — foi o caso da Contoso na Semana 35,
   que ficou de fora do texto até alguém notar. A fonte é o rótulo da coluna 13. */
/* ⚠️ Semana 36: a primeira versão da planilha trouxe os rótulos de duas linhas
   trocados — o [MUNSON] do Ministério da Saúde como "Conversão" (é oportunidade) e
   o Monitoramento De Fauna da BLUEYONDER como "Oportunidade" (é a conversão). O Fábio
   corrigiu a planilha; o gen36.py mantém o mapa como rede de segurança e avisa,
   ao rodar, se ainda precisou agir. */"""

RABO = """/* agrupadas por cliente, da maior contribuição para a menor */
const CONV_CLI = (() => {
  const m = new Map();
  CONVERSOES.forEach(c => {
    const a = m.get(c.cli) || { n:c.cli, y:0, o:0, qtd:0, probMin:1 };
    a.y += c.y; a.o += c.o; a.qtd++; a.probMin = Math.min(a.probMin, c.prob);
    m.set(c.cli, a);
  });
  return [...m.values()].map(a => Object.assign(a, { d: a.o - a.y }))
    .sort((x, y) => y.d - x.d || y.o - x.o);
})();
/* as que ainda somam ao projeto contratado, e as que já estão dentro dele */
const CONV_SOMA = CONV_CLI.filter(c => c.d > 0.0005);
const CONV_DENTRO = CONV_CLI.filter(c => c.d <= 0.0005);
const CONV_TOTAL = CONV_SOMA.reduce((s, c) => s + c.d, 0);

/* cores do gráfico do funil: meta em grafite, projeto no azul da série,
   outlook no laranja da marca e os dois gaps na mesma cor — são a mesma
   grandeza medida em dois pontos, e o rótulo do eixo já os distingue */
const FUNIL_COR = { meta:'#404040', base:'#1565C0', out:'#F7941D', gap:'#BF360C',
  /* as três faixas de oportunidade: azul do mais provável ao menos, e dourado
     na cauda — a mesma leitura da referência da Orion, e distinguíveis entre
     si mesmo em impressão sem cor */
  opt100:'#42A5F5', opt95:'#90CAF9', opt90:'#E0B650' };"""

wb = openpyxl.load_workbook(ARQ_FONTE, data_only=True)
# a aba da semana é a datada; havendo mais de uma, vale a de data maior
datadas = sorted(s for s in wb.sheetnames if re.fullmatch(r'\d{8}', s.strip()))
assert datadas, 'nenhuma aba datada (AAAAMMDD) em %s — abas: %s' % (ARQ_FONTE.name, wb.sheetnames)
ws = wb[datadas[-1]]

tgt = gapF = gapP = lin_tot = None
for r in range(1, ws.max_row + 1):
    v10, v13 = ws.cell(r, 10).value, ws.cell(r, 13).value
    if isinstance(v10, str) and v10.strip() == 'Target':    tgt = num(ws.cell(r, 11).value)
    if isinstance(v10, str) and v10.strip() == 'GAP Funil': gapF = num(ws.cell(r, 11).value)
    if isinstance(v13, str) and v13.strip() == 'GAP Premissado': gapP = num(ws.cell(r, 14).value)
assert tgt is not None, 'linha do Target não encontrada'
# a linha de totais é a última linha sem cliente ANTES da linha do Target: sem
# essa âncora, a linha do GAP também passa no teste (na S36 o GAP Premissado
# ficou acima de R$ X e a busca de baixo para cima parava nela)
lin_target = next(r for r in range(1, ws.max_row + 1)
                  if isinstance(ws.cell(r, 10).value, str) and ws.cell(r, 10).value.strip() == 'Target')
for r in range(lin_target - 1, 1, -1):
    if ws.cell(r, 3).value is None and num(ws.cell(r, 11).value) > 1e6 and num(ws.cell(r, 14).value) > 1e6:
        lin_tot = r; break
assert lin_tot, 'linha de totais não encontrada'
TY, TO = num(ws.cell(lin_tot, 11).value), num(ws.cell(lin_tot, 14).value)

# ── os exercícios que a planilha carrega ─────────────────────────────────────
# ⚠️ A ABA TEM DOIS ANOS LADO A LADO: `YtD 2026` (K) e `Outlook 2026` (N), mas
# também `YtD 2027` (L) e `Outlook 2027` (Q). O painel só mostrava o primeiro.
#
# ⚠️ E ESTAS COLUNAS SÃO ACHADAS PELO RÓTULO, nunca pela posição — ao contrário
# das quatro de cima, que são herança. Aqui a posição seria especialmente
# perigosa: uma coluna inserida no meio faria o painel mostrar o ano errado com
# cara de certo, que é o acidente da regra 1 na forma mais cara.
#
# O ANO NÃO É ESCRITO AQUI: sai do próprio cabeçalho. Quando a planilha virar
# para 2027/2028, o seletor do painel vira junto, sem ninguém tocar em código.
#
# ⚠️ E O MESMO RÓTULO APARECE DUAS VEZES. Há um segundo "Outlook 2026" na coluna
# AC, vazio — sobra de alguma versão antiga da planilha. Guardando a última
# ocorrência, o total de 2026 vinha ZERO e o Target deixava de casar com
# exercício nenhum; guardando a primeira, seria sorte. Quem desempata é a LINHA
# DE TOTAIS: coluna de valor tem valor nela. Se duas colunas do mesmo rótulo
# tiverem total, aí é ambiguidade de verdade e o gerador para.
_cab = {}
for c in range(1, ws.max_column + 1):
    t = lim(ws.cell(1, c).value)
    m = re.fullmatch(r'(YtD|Outlook)\s+(\d{4})', t, re.I)
    if m and isinstance(ws.cell(lin_tot, c).value, (int, float)):
        _cab.setdefault(int(m.group(2)), {}).setdefault(m.group(1).lower(), []).append(c)
for ano, cols in sorted(_cab.items()):
    for kind, cs in sorted(cols.items()):
        assert len(cs) == 1, (
            'duas colunas "%s %d" com valor na linha de totais (%s) — não dá '
            'para saber qual é a boa' % (kind, ano, cs))
ANOS = []
for ano in sorted(_cab):
    cols = _cab[ano]
    if 'ytd' in cols and 'outlook' in cols:
        cy, co = cols['ytd'][0], cols['outlook'][0]
        ANOS.append({'ano': ano, 'cy': cy, 'co': co,
                     'TY': num(ws.cell(lin_tot, cy).value),
                     'TO': num(ws.cell(lin_tot, co).value)})
assert ANOS, ('nenhuma dupla "YtD AAAA"/"Outlook AAAA" com total no cabeçalho — '
              'veio: %s' % [lim(ws.cell(1, c).value) for c in range(1, ws.max_column + 1)])

# ⚠️ O TARGET NÃO DIZ DE QUE ANO É — e não dá para chutar. A planilha tem UMA
# linha "Target" e uma de cada GAP, sem rótulo de exercício. Quem responde é a
# própria identidade da planilha: `GAP Funil = Target − YtD` e
# `GAP Premissado = Target − Outlook` só fecham para o ano a que o Target
# pertence. Assim, no dia em que o DRH virar o Target para 2027, ele segue
# sozinho — e se nenhum ano fechar, o gerador para em vez de pendurar a meta no
# ano errado.
for a in ANOS:
    a['tgt'] = (tgt if abs((tgt - a['TY']) - gapF) < .01
                       and abs((tgt - a['TO']) - gapP) < .01 else None)
    a['fonte'] = 'planilha' if a['tgt'] is not None else None

# ⚠️ META QUE NÃO ESTÁ NA PLANILHA ENTRA AQUI, COM PROCEDÊNCIA — nunca
# misturada com a que saiu da linha "Target".
#
# O Fábio informou a meta de 2027 (R$ X) em 14/10/2026, antes de ela
# chegar à aba. Até então a seção saía sem barra de META e sem os dois gaps, e
# o cartão dizia por quê — o que estava certo enquanto não havia número nenhum.
# Agora há, e esconder um alvo que o dono do número já definiu é tão ruim
# quanto inventar um.
#
# ⚠️ O QUE NÃO PODE É ELE PASSAR POR DADO DA PLANILHA. `meta.fonte` viaja até
# o painel, que imprime "informada pelo Fábio em 14/10/2026" no lugar de
# "Target do exercício" — a regra 5 vale para o alvo como vale para o resto.
#
# ⚠️ E A PLANILHA GANHA DA MÃO: no dia em que a aba trouxer um Target de 2027,
# a identidade dos GAPs o reconhece sozinha, `a['tgt']` já estará preenchido e
# esta entrada é ignorada. O relatório avisa para ela sair daqui — mapa de
# correção com prazo de validade, como todos os outros (regra 3).
META_INFORMADA = {
    2027: (112_770_000.0, 'informada pelo Fábio em 14/10/2026'),
}
for a in ANOS:
    if a['tgt'] is None and a['ano'] in META_INFORMADA:
        a['tgt'], a['fonte'] = META_INFORMADA[a['ano']]
# ⚠️ A TRAVA OLHA SÓ O TARGET DA PLANILHA. Ela existe para pegar a linha
# "Target" pendurada no ano errado, e por isso tem de ignorar as metas
# informadas à mão — senão, no dia em que uma delas entrasse, o gerador pararia
# dizendo que o Target casou com dois exercícios, que não é o que aconteceu.
_comTgt = [a['ano'] for a in ANOS if a.get('fonte') == 'planilha']
assert len(_comTgt) == 1, (
    'o Target (%.0f) não casa com exatamente um exercício: casou com %s. '
    'GAP Funil=%.0f, GAP Premissado=%.0f; totais por ano: %s'
    % (tgt, _comTgt or 'nenhum', gapF, gapP,
       [(a['ano'], a['TY'], a['TO']) for a in ANOS]))
ANO_META = _comTgt[0]
# entrada que virou supérflua: a planilha passou a trazer o Target daquele ano
_redundante = [k for k in META_INFORMADA
               if any(a['ano'] == k and a.get('fonte') == 'planilha' for a in ANOS)]

# ⚠️ Semana 38: a aba passou a vir AGRUPADA — o CLIENTE aparece só na primeira
# linha de cada bloco e as de baixo herdam. Lendo linha a linha, a soma caiu de
# R$ X para R$ X, e foi a trava do total que pegou isso. Herdar o
# cliente fecha exatamente com o total nas abas 20260828, 20260903 e 20260915 —
# ou seja, funciona também nas antigas, que traziam o cliente em toda linha.
CLIENTE = {}
_atual = None
for r in range(2, lin_tot):
    v = ws.cell(r, 3).value
    if v is not None:
        _atual = lim(v)
    CLIENTE[r] = _atual


def conta(r):
    """entra na soma a linha que tem projeto ou valor, com cliente já definido"""
    return CLIENTE[r] is not None and (
        ws.cell(r, 4).value is not None
        or num(ws.cell(r, 11).value) or num(ws.cell(r, 14).value))


# ⚠️ Reparo da S36: o SIGN BRIDGE (S2V) saiu em DUAS linhas — uma com o nome e
# tudo zerado, outra logo abaixo com os valores certos (R$ X, iguais aos da
# PEA) e sem nome, área nem DPTO. O Fábio confirmou: vale a linha com valor.
reparos = []; semnome = []
for r in range(2, lin_tot):
    if not conta(r) or ws.cell(r, 4).value is not None: continue
    # só é "linha partida" quando a de cima é do mesmo cliente, tem nome e está
    # zerada. As outras são projetos sem rótulo, que continuam valendo por si.
    ant = r - 1
    if (CLIENTE.get(ant) == CLIENTE[r] and ws.cell(ant, 4).value is not None
            and num(ws.cell(ant, 11).value) == 0 and num(ws.cell(ant, 14).value) == 0):
        reparos.append((r, ant, lim(ws.cell(ant, 4).value)))
    else:
        semnome.append(r)

# ⚠️ A COLUNA M GANHOU UM QUARTO VALOR: `Renovação` (16/10/2026). Até 24/09 ela
# só tinha Projeto, Oportunidade e Conversão — hoje traz 3 linhas de renovação
# (TAILSPIN: BOREAL, CEDRO e DELTA HUB, todas "[RENOVACAO 2027]"). É classificação
# da ORIGEM, não nossa (regra 3), e entra em lista própria pelo mesmo motivo que
# a conversão: as duas são Oportunidade na coluna B, logo já estão distribuídas
# nas faixas de probabilidade do gráfico — o que muda é só quem as nomeia.
#
# ⚠️ DUAS LISTAS, NÃO UMA. Jogar renovação dentro de `CONVERSOES` mudaria, em
# silêncio, o `CONV_TOTAL` que alimenta a linha "Conversões" da aritmética dos
# gaps e o cartão "Conversões consideradas" — dois números que dizem "conversão"
# passariam a contar outra coisa. Cada tipo guarda a sua lista; a tabela da aba
# mostra as duas juntas e soma cada uma à parte.
APOSTAS = ('conversão', 'renovação')
vistos = set(); ja_certos = set()
# ⚠️ O TERCEIRO VALOR DE CADA CLIENTE É O QUE DELE JÁ É **PROJETO CONTRATADO**
# (coluna B = Projeto), e ele existe por um pedido de negócio: o KPI "quantidade
# de clientes" do Planejamento Estratégico conta CLIENTE, e Fábio definiu em
# 20/10/2026 que "os demais estão em oportunidades e não em projetos
# contratados, ou seja, ainda não viraram clientes de fato".
# Sem este campo o painel teria de deduzir isso do valor — e deduziria errado: a
# BLUEYONDER tem R$ X de OPORTUNIDADE e a FINEP R$ X de PROJETO, então
# nenhum piso em reais separa as duas. Quem separa é a coluna B, e ela é dado.
cli = collections.defaultdict(lambda: [0.0, 0.0, 0.0]); fom = collections.defaultdict(float)
apostas = {k: [] for k in APOSTAS}
for r in range(2, lin_tot):
    if not conta(r): continue
    n = CLIENTE[r]
    y, o = num(ws.cell(r, 11).value), num(ws.cell(r, 14).value)
    nm = NORM.get(n, n)
    cli[nm][0] += y; cli[nm][1] += o
    if lim(ws.cell(r, 2).value).lower() == 'projeto': cli[nm][2] += o
    fom[lim(ws.cell(r, 1).value)] += o
    chave = (n, lim(ws.cell(r, 4).value))
    tipo_bruto = lim(ws.cell(r, 13).value)
    tipo = tipo_bruto.lower()
    if chave in TIPO_CORRIGIDO:
        vistos.add(chave)
        if tipo == TIPO_CORRIGIDO[chave]: ja_certos.add(chave)
        tipo = TIPO_CORRIGIDO[chave]
    if tipo in APOSTAS:
        bruto = lim(ws.cell(r, 4).value)
        # ⚠️ CADA LINHA CARREGA TODOS OS EXERCÍCIOS (Fábio, 16/10/2026: "nas
        # conversões em andamento é importante aparecer também o valor de 2027:
        # YtD e Premissado"). As colunas saem do `ANOS`, achadas pelo RÓTULO —
        # nunca das 11/14 fixas, que são herança e valem só para 2026.
        porano = {a['ano']: (num(ws.cell(r, a['cy']).value),
                             num(ws.cell(r, a['co']).value)) for a in ANOS}
        # o rótulo do tipo é o da PLANILHA, não uma recapitalização nossa — a
        # menos que o `TIPO_CORRIGIDO` tenha mudado o valor, quando o que vale é
        # o corrigido e não há grafia de origem para preservar
        rot_tipo = tipo_bruto if tipo_bruto.lower() == tipo else tipo.capitalize()
        apostas[tipo].append((nm, ROTULO.get(bruto, caps(bruto)), y, o,
                              num(ws.cell(r, 7).value), porano, rot_tipo))


# ⚠️ A DECOMPOSIÇÃO DO GRÁFICO É UMA FUNÇÃO DO EXERCÍCIO, e por isso vale para
# os dois anos sem ser reescrita. Duas versões quase iguais divergiriam na
# primeira manutenção, e aí 2026 e 2027 passariam a decompor a receita por
# regras diferentes sem nada acusar.
#
# ⚠️ A POPULAÇÃO DE LINHAS É A MESMA NOS DOIS ANOS (`conta()` continua olhando
# as colunas de 2026). É de propósito: `nLinhas` é "as linhas da aba", e tem de
# ser comparável entre os exercícios. Linha que só tenha valor em 2027 já entra,
# porque tem nome de projeto.
def cascata(cy, co):
    """Projeto × as três faixas de oportunidade, para UM exercício."""
    # faixa -> [YtD somado, Outlook somado, nº de linhas]
    opt = {'100': [0.0, 0.0, 0], '90-95': [0.0, 0.0, 0], '0-90': [0.0, 0.0, 0]}
    projY = projOut = 0.0
    projN = 0
    nlin = 0
    fora_da_classe = []
    sem_tipo = []
    sy = so = 0.0
    for r in range(2, lin_tot):
        if not conta(r): continue
        nlin += 1
        n = CLIENTE[r]
        y, o = num(ws.cell(r, cy).value), num(ws.cell(r, co).value)
        sy += y; so += o
        # ── o gráfico de cascata: quem é PROJETO e quem é OPORTUNIDADE ────────
        # ⚠️ Quem classifica aqui é a COLUNA B (2), não a 13. São duas colunas
        # com o mesmo nome "TIPO" e elas NÃO dizem a mesma coisa: a B é grossa
        # (Projeto ou Oportunidade) e a 13 é fina, repartindo as Oportunidades
        # da B em "Oportunidade" e "Conversão". Regra do Fábio (24/09/2026): **o
        # que é Projeto na coluna B entra no OUTLOOK; o que é Oportunidade se
        # distribui entre as três faixas**, pela probabilidade da coluna G (7).
        #
        # Consequência que importa: uma CONVERSÃO é Oportunidade na coluna B,
        # então o YtD dela sai da barra OUTLOOK e vai para a faixa.
        #
        # ⚠️ CADA FAIXA GUARDA OS DOIS VALORES, YtD e Outlook, e o gráfico usa o
        # YtD. É o que faz os DOIS gaps da planilha aparecerem, em vez de um só
        # repetido: lá o `GAP Funil` é Target − YtD total e o `GAP Premissado` é
        # Target − Outlook total, e a diferença entre eles (X mi em
        # 19/09/2026) é justamente o que as conversões ainda vão somar.
        # Empilhando o Outlook, a pilha fecharia no premissado e os dois gaps
        # dariam o mesmo número.
        tipoB = lim(ws.cell(r, 2).value).lower()
        if tipoB == 'projeto':
            projY += y; projOut += o; projN += 1
        elif tipoB == 'oportunidade':
            p = num(ws.cell(r, 7).value)
            faixa = '100' if p >= 1 else ('90-95' if p >= .90 else '0-90')
            opt[faixa][0] += y
            opt[faixa][1] += o
            opt[faixa][2] += 1
        elif tipoB:
            fora_da_classe.append((r, n, tipoB))
        else:
            # coluna B VAZIA. Não é o mesmo caso do `fora_da_classe`: lá há um
            # rótulo que não conhecemos e o gerador para; aqui não há rótulo
            # nenhum. Se a linha tiver valor, as travas de valor logo abaixo já
            # derrubam tudo; se vier zerada, ela passaria despercebida e faria a
            # CONTAGEM do funil não fechar. Contamos à parte e mostramos —
            # derrubar a publicação do dia por uma linha em branco e zerada
            # seria desproporcional (regra 4).
            sem_tipo.append(r)
    return {'opt': opt, 'projY': projY, 'projOut': projOut, 'projN': projN,
            'nlin': nlin, 'sem_tipo': sem_tipo, 'fora': fora_da_classe,
            'sy': sy, 'so': so}


# trava se a linha da correção sumir: sem ela não dá para saber se a origem já
# veio certa ou se o rótulo trocado passou batido
assert vistos == set(TIPO_CORRIGIDO), (
    'a correção de TIPO não achou todas as linhas: %s' % (set(TIPO_CORRIGIDO) - vistos))
assert abs((tgt - TY) - gapF) < .01 and abs((tgt - TO) - gapP) < .01, 'gaps não conferem'

# ⚠️ AS TRAVAS VALEM PARA TODOS OS ANOS, e não só para o do Target. Um exercício
# que não feche é um gráfico que decompõe errado — e o segundo ano chegaria sem
# ninguém o conferindo linha a linha, que é justamente quando um número errado
# passa. São as mesmas quatro identidades de sempre, agora num laço.
for a in ANOS:
    c = cascata(a['cy'], a['co'])
    a['c'] = c
    assert abs(c['sy'] - a['TY']) < .01 and abs(c['so'] - a['TO']) < .01, (
        'a soma das linhas de %d não fecha com o total da planilha: '
        'YtD %.2f × %.2f · Outlook %.2f × %.2f'
        % (a['ano'], c['sy'], a['TY'], c['so'], a['TO']))
    # ⚠️ A TRAVA DO GRÁFICO: PROJETO + as três faixas têm de dar exatamente o
    # OUTLOOK PREMISSADO. Se não derem, ou sobrou linha fora da classificação da
    # coluna B, ou alguma está sendo contada duas vezes — e o gráfico passaria a
    # mostrar uma decomposição que não fecha, sem nada avisando.
    fx_y = sum(v[0] for v in c['opt'].values())
    fx_o = sum(v[1] for v in c['opt'].values())
    # a pilha do gráfico (YtD) fecha no YtD total, de onde sai o GAP Funil…
    assert abs((c['projY'] + fx_y) - a['TY']) < .01, (
        '%d: o gráfico não fecha em YtD: Projeto %.2f + faixas %.2f = %.2f, mas '
        'o YtD total é %.2f'
        % (a['ano'], c['projY'], fx_y, c['projY'] + fx_y, a['TY']))
    # …e as mesmas linhas, em Outlook, fecham no premissado, de onde sai o outro
    assert abs((c['projOut'] + fx_o) - a['TO']) < .01, (
        '%d: o gráfico não fecha em Outlook: Projeto %.2f + faixas %.2f = %.2f, '
        'mas o Outlook premissado é %.2f'
        % (a['ano'], c['projOut'], fx_o, c['projOut'] + fx_o, a['TO']))
    # linha com coluna B fora de Projeto/Oportunidade ficaria de fora do gráfico
    assert not c['fora'], (
        '%d: coluna B com valor desconhecido (nem Projeto nem Oportunidade): %s'
        % (a['ano'], c['fora'][:5]))
    # ⚠️ A TRAVA NOVA (16/10/2026): CONVERSÃO + RENOVAÇÃO FECHAM A DIFERENÇA
    # ENTRE YtD E OUTLOOK. Conferido na planilha de hoje, nos dois exercícios:
    #   2026:  X de conversão + X de renovação = X de diferença
    #   2027:  X de conversão + X de renovação = X de diferença
    # Ou seja: TODA a distância entre o contratado e o premissado sai destas duas
    # classificações da coluna M, e de mais nenhuma. É o que autoriza a tabela da
    # aba a dizer que mostra de onde vem o salto — se um dia sobrar diferença
    # fora delas, a tabela passaria a explicar só parte do gap sem nada avisar.
    dif = a['TO'] - a['TY']
    das = sum(v[1] - v[0] for k in APOSTAS for *_, pa, _ in apostas[k]
              for v in [pa.get(a['ano'], (0.0, 0.0))])
    assert abs(dif - das) < .01, (
        '%d: a diferença entre Outlook e YtD é %.3f mi, mas as linhas de %s somam '
        '%.3f mi — sobra %.3f mi de diferença fora dessas classificações, e a '
        'tabela "Apostas de conversões" deixaria de explicar o salto inteiro'
        % (a['ano'], dif / M, ' e '.join(APOSTAS), das / M, (dif - das) / M))

# o exercício do Target é o que alimenta o `FAT` de sempre — todo o resto do
# painel (pizza, conversões, fomentos) continua sendo só ele
_A = next(a for a in ANOS if a['ano'] == ANO_META)
opt, projY, projOut = _A['c']['opt'], _A['c']['projY'], _A['c']['projOut']
projN, nlin, sem_tipo = _A['c']['projN'], _A['c']['nlin'], _A['c']['sem_tipo']
# ⚠️ AS CONTAGENS TAMBÉM TÊM DE FECHAR. O funil de vendas da aba Faturamento põe
# `nProjetos` ao lado do valor de Projeto e `nLinhas` ao lado da RECEITA
# PROJETADA; se as duas não se decompuserem como os valores, a tela mostraria uma
# contagem que não corresponde ao dinheiro logo ao lado dela.
# É uma identidade contábil: o que ela pega é DUPLA CONTAGEM. A linha sem rótulo
# na coluna B entra por `sem_tipo` e aparece na tela em vez de derrubar o dia.
fx_n = sum(v[2] for v in opt.values())
assert projN + fx_n + len(sem_tipo) == nlin, (
    'as contagens não fecham: Projeto %d + faixas %d + sem tipo %d = %d, mas '
    'foram contadas %d linhas na aba datada'
    % (projN, fx_n, len(sem_tipo), projN + fx_n + len(sem_tipo), nlin))

# ⚠️ E A PARTE CONTRATADA DE CADA CLIENTE TEM DE SOMAR O PROJETO DO GRÁFICO.
# São as mesmas linhas por dois caminhos — o `cli` varre pelas colunas fixas
# 11/14 e o `cascata()` pelas colunas achadas no rótulo —, e se um dia deixarem
# de ser, o KPI "quantidade de clientes" do PE passaria a contar sobre um recorte
# que não é o Projeto da cascata, sem nada avisar (regra 4).
_pcli = sum(v[2] for v in cli.values())
assert abs(_pcli - projOut) < .01, (
    'a parte contratada dos clientes (%.2f) não fecha com o Projeto da cascata '
    '(%.2f) — as colunas fixas 11/14 e as achadas pelo rótulo deixaram de ser as '
    'mesmas' % (_pcli, projOut))

L = ['const FAT = {',
     '  meta: %.1f,             // Target do exercício' % (tgt / M),
     '  ytdytg: %.6f,      // PROJETO — YtD 2026, soma das linhas da aba datada' % (TY / M),
     '  outlook: %.6f,     // OUTLOOK PREMISSADO — Outlook 2026 da aba datada' % (TO / M),
     '  gapFunil: %.6f,      // Target − projeto' % ((tgt - TY) / M),
     '  gapPremissado: %.6f, // Target − outlook premissado' % ((tgt - TO) / M),
     '  // ── o gráfico de cascata ────────────────────────────────────────────',
     '  // Quem classifica é a COLUNA B da planilha, não a 13: Projeto entra no',
     '  // OUTLOOK, Oportunidade se distribui nas três faixas pela PROB (col G).',
     '  // Cada faixa guarda os DOIS valores: `y` (YtD) e `o` (Outlook).',
     '  //   projetos + Σy = ytdytg   → e daí sai o GAP DE FUNIL',
     '  //   projetos + Σo = outlook  → e daí sai o GAP PREMISSADO',
     '  // O gráfico empilha `y`. Empilhando `o` a pilha fecharia no premissado',
     '  // e os dois gaps dariam o mesmo número. Os dois fechamentos têm trava.',
     '  projetos: %.6f,    // TIPO(B)=Projeto (YtD = Outlook nestas linhas)' % (projY / M),
     '  // as contagens que o FUNIL DE VENDAS mostra ao lado de cada valor:',
     '  //   nProjetos + Σopt[].n + nSemTipo = nLinhas  (trava no gerador)',
     '  nProjetos: %d,        // linhas com TIPO(B)=Projeto' % projN,
     '  nLinhas: %d,         // linhas contadas na aba datada — a base do ytdytg' % nlin,
     '  nSemTipo: %d,          // linhas com a coluna B em branco (o painel avisa se > 0)' % len(sem_tipo),
     '  opt: [ ' + ', '.join(
         "{ k:'%s', y:%.6f, o:%.6f, n:%d }" % (k, opt[k][0] / M, opt[k][1] / M, opt[k][2])
         for k in ('100', '90-95', '0-90')) + ' ],',
     '  // `p` é a parte do cliente que já é PROJETO CONTRATADO (coluna B);',
     '  // `o` − `p` é o que ainda é oportunidade. O KPI de quantidade de',
     '  // clientes do Planejamento Estratégico conta quem tem `p` > 0.',
     '  clientes: [']
for n, (y, o, p) in sorted(cli.items(), key=lambda x: -x[1][1]):
    L.append("    { n:%-18s y:%12.6f, o:%12.6f, p:%12.6f, c:%.5f },"
             % ("'" + n + "',", y / M, o / M, p / M, o / TO))
L += ['  ],',
      '  fomentos: [ ' + ', '.join("{n:'%s',v:%.4f}" % (n, v / TO)
                                   for n, v in sorted(fom.items(), key=lambda x: -x[1])) + ' ],',
      '  corteOutros: 1.0      // clientes abaixo deste valor (em R$ mi) entram em "Outros" nas pizzas',
      '};', MIOLO]


def bloco_apostas(nome, linhas):
    """Uma lista de apostas (conversões ou renovações) como literal JS."""
    L.append('const %s = [' % nome)
    for nm, p, y, o, pr, porano, rt in sorted(linhas, key=lambda x: -(x[3] - x[2])):
        # ⚠️ A TRAVA QUE IMPEDE AS DUAS LEITURAS DE DIVERGIREM. `y`/`o` saem das
        # colunas fixas 11/14; `anos[ANO_META]` sai da coluna achada pelo rótulo.
        # São a MESMA célula por dois caminhos, e no dia em que deixarem de ser —
        # coluna inserida no meio, rótulo movido — o gerador para aqui em vez de
        # publicar dois números diferentes para o mesmo exercício (regra 4).
        ay, ao = porano.get(ANO_META, (y, o))
        assert abs(ay - y) < 1 and abs(ao - o) < 1, (
            '"%s · %s" lê %.2f/%.2f pelas colunas 11/14 e %.2f/%.2f pelo rótulo '
            '"YtD %d"/"Outlook %d" — as duas leituras do mesmo exercício '
            'divergiram' % (nm, p, y, o, ay, ao, ANO_META, ANO_META))
        L.append("  { cli:%-13s proj:'%s'," % ("'" + nm + "',", p.replace("'", "\\'")))
        L.append("    tipo:'%s', y:%.6f, o:%.6f, prob:%.2f," % (rt, y / M, o / M, pr))
        L.append("    anos:{%s} }," % ', '.join(
            "%d:[%.6f,%.6f]" % (an, v[0] / M, v[1] / M)
            for an, v in sorted(porano.items())))
    L.append('];')


bloco_apostas('CONVERSOES', apostas['conversão'])
# ⚠️ LISTA PRÓPRIA, e vazia é uma lista vazia — nunca ausente: o painel soma e
# conta em cima dela, e `undefined` derrubaria a aba inteira na semana em que a
# planilha não tivesse renovação nenhuma.
L.append('/* ─── 1b-bis. Renovações — TIPO(M) = "Renovação" na aba datada ─────────────')
L.append('   ⚠️ São Oportunidade na coluna B, como as conversões: já estão nas faixas')
L.append('   de probabilidade do gráfico. Lista separada de propósito — somá-las ao')
L.append('   `CONV_TOTAL` mudaria, em silêncio, a linha "Conversões" da aritmética dos')
L.append('   gaps e o cartão "Conversões consideradas". */')
bloco_apostas('RENOVACOES', apostas['renovação'])
L += [RABO]

# ── os outros exercícios da planilha ─────────────────────────────────────────
# ⚠️ BLOCO REDUZIDO, DE PROPÓSITO: só o que a seção "Evolução do faturamento
# contra a meta" lê. Pizza por cliente, conversões e fomentos continuam sendo o
# exercício do Target — são outras seções, e o seletor de ano não as alcança.
# Gerar aqui o que ninguém desenha seria convidar a usar sem conferir.
#
# ⚠️ `meta: null` NÃO É DESCUIDO: a planilha tem UMA linha de Target, e ela é do
# exercício de %d. Sem meta não há gap nenhum, e o painel mostra isso em vez de
# inventar um alvo — barra de meta chutada é o tipo de número que vira decisão.
L.append('/* ─── 1c. Os outros exercícios da mesma aba ─────────────────────────────')
L.append('   Bloco REDUZIDO: só o que a seção "Evolução do faturamento contra a meta"')
L.append('   lê. A pizza por cliente, as conversões e os fomentos continuam sendo o')
L.append('   exercício do Target (%d) — são outras seções da aba.' % ANO_META)
L.append('   ⚠️ `meta: null` quer dizer "a planilha não tem Target deste ano", e o')
L.append('   painel imprime isso. Sem Target não existem os dois gaps nem a barra')
L.append('   META: alvo chutado é o número que mais rápido vira decisão errada. */')
for a in ANOS:
    if a['ano'] == ANO_META:
        continue
    c = a['c']
    _m = a['tgt']
    L += ['const FAT_%d = {' % a['ano'],
          '  ano: %d,' % a['ano'],
          ('  meta: null,              // a planilha não traz Target de %d' % a['ano'])
          if _m is None else
          ('  meta: %.1f,              // %s' % (_m / M, a['fonte'])),
          "  metaFonte: %s," % ('null' if _m is None else "'" + a['fonte'] + "'"),
          '  ytdytg: %.6f,      // YtD %d, soma das linhas da aba datada' % (a['TY'] / M, a['ano']),
          '  outlook: %.6f,     // Outlook %d da aba datada' % (a['TO'] / M, a['ano']),
          ('  gapFunil: null, gapPremissado: null,   // dependem do Target')
          if _m is None else
          ('  gapFunil: %.6f, gapPremissado: %.6f,' % ((_m - a['TY']) / M, (_m - a['TO']) / M)),
          '  projetos: %.6f,    // TIPO(B)=Projeto' % (c['projY'] / M),
          '  nProjetos: %d,' % c['projN'],
          '  nLinhas: %d,' % c['nlin'],
          '  nSemTipo: %d,' % len(c['sem_tipo']),
          '  opt: [ ' + ', '.join(
              "{ k:'%s', y:%.6f, o:%.6f, n:%d }" % (k, c['opt'][k][0] / M, c['opt'][k][1] / M, c['opt'][k][2])
              for k in ('100', '90-95', '0-90')) + ' ],',
          '};']
L.append('/* o seletor de ano da aba Faturamento sai DAQUI, nunca de uma lista escrita')
L.append('   à mão: ano que a planilha ganhar aparece sozinho, e ano que ela perder')
L.append('   some — em vez de virar um botão que abre uma tela vazia. */')
L.append('const FAT_ANOS = {' + ', '.join(
    "%d: %s" % (a['ano'], 'FAT' if a['ano'] == ANO_META else 'FAT_%d' % a['ano'])
    for a in ANOS) + '};')
L.append('const FAT_ANO_META = %d;   // o exercício a que o Target pertence' % ANO_META)

saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(L) + '\n', encoding='utf-8', newline='\n')

print('arquivo:', ARQ_FONTE.name, '· aba', ws.title)
print('gravado:', saida)
for chave in TIPO_CORRIGIDO:
    print('  TIPO %s: %s · %s'
          % ('já corrigido na origem' if chave in ja_certos else 'CORRIGIDO AQUI',
             chave[0], chave[1][:44]))
for r, ant, nome in reparos:
    print('  reparo: linha %d (sem nome, R$ %.0f) atribuída a "%s" da linha %d, que veio zerada'
          % (r, num(ws.cell(r, 14).value), nome, ant))
if sem_tipo:
    print('  ⚠ coluna B (TIPO) em branco nas linhas %s — ficam fora das faixas do '
          'funil de vendas, e o painel diz isso' % ', '.join(map(str, sem_tipo)))
if semnome:
    print('  linhas sem nome do projeto, mantidas como estão: %s'
          % ', '.join(map(str, semnome)))
# ⚠️ A LISTA SAI NO RELATÓRIO, nome a nome: o KPI de quantidade de clientes do
# Planejamento Estratégico conta esta linha, e contagem que ninguém consegue
# auditar vira número de fé.
_contratados = sorted((n for n, v in cli.items() if v[2] > 0), key=lambda n: -cli[n][2])
print('  clientes com PROJETO CONTRATADO (coluna B): %d — %s'
      % (len(_contratados), ' · '.join(_contratados)))
_so_opt = sorted(n for n, v in cli.items() if v[2] <= 0 and v[1] > 0)
if _so_opt:
    print('  só com oportunidade, ainda sem projeto: %s' % ' · '.join(_so_opt))
print('  target %.3f mi · projeto %.3f mi · outlook %.3f mi · %d clientes · %d conversões'
      % (tgt / M, TY / M, TO / M, len(cli),
         len(apostas['conversão']) + len(apostas['renovação'])))
for _k in APOSTAS:
    if apostas[_k]:
        print('  %s: %d' % (_k, len(apostas[_k])), end='')
        for _a in ANOS:
            _y = sum(x[5].get(_a['ano'], (0, 0))[0] for x in apostas[_k])
            _o = sum(x[5].get(_a['ano'], (0, 0))[1] for x in apostas[_k])
            print(' · %d: YtD %.3f → premissado %.3f (incremento %+.3f)'
                  % (_a['ano'], _y / M, _o / M, (_o - _y) / M), end='')
        print()
    else:
        print('  %s: nenhuma linha nesta semana' % _k)
print('  exercícios na aba: %s · o Target (%.1f mi) é de %d'
      % (' · '.join(str(a['ano']) for a in ANOS), tgt / M, ANO_META))
for a in ANOS:
    if a['ano'] == ANO_META:
        _obs = ''
    elif a['tgt'] is not None:
        _obs = '  ⚠ meta %.1f mi %s — NÃO está na planilha' % (a['tgt'] / M, a['fonte'])
    else:
        _obs = '  ⚠ sem Target na planilha: a seção sai sem meta e sem os dois gaps'
    print('    %d: YtD %.3f mi · outlook %.3f mi · projeto %.3f mi%s'
          % (a['ano'], a['TY'] / M, a['TO'] / M, a['c']['projY'] / M, _obs))
if _redundante:
    print('  ℹ️ a planilha passou a trazer o Target de %s — tire a entrada do '
          'META_INFORMADA no gen_fat.py' % ', '.join(str(k) for k in _redundante))
