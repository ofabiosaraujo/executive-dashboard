# -*- coding: utf-8 -*-
"""Faturamento a partir do cubo as_SalesCube (o PEL de Manaus).

Uso: python gen_fat_cubo.py --fonte "<pasta da semana ou .csv>" [--saida dados/fat.js]
                            [--apostas dados/apostas.json]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

Substituiu o gen_fat.py (planilha MANAUS PROJETOS OPORTUNIDADES) em 01/12/2026,
por decisão do Fábio: "vamos usar esse cubo para atualizar diariamente o
faturamento". O `fat.js` sai com o MESMO contrato — as mesmas constantes, os
mesmos campos —, porque o painel, o deck, o briefing de sexta e os KPIs do PE
o leem.

⚠️ AS APOSTAS DEIXARAM DE VIR DA BASE. A planilha marcava na coluna M quais
oportunidades eram aposta de CONVERSÃO ou RENOVAÇÃO, e o Outlook dela já trazia
essas linhas SEM ponderação. O cubo não tem essa marca. Quem marca agora é o
painel (aba Faturamento, "Marcar apostas"), que grava `dados/apostas.json`; este
gerador lê o arquivo e calcula:

    premissado = Σ valor ponderado  +  Σ (não ponderado − ponderado) das apostas

Conferido em 01/12/2026 contra a planilha de 27/11, aposta a aposta: o
premissado da planilha é exatamente o `valorNPondVendas` do cubo (Boreal
X → X; Cedro X → X; BLUEYONDER X → X; Aurora X → X).
"""
import argparse, collections, datetime as dt, glob, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import pel_cubo as pc                              # a leitura e a conta, num lugar só
from pel_cubo import PREFIXO, META, APOSTAS, lim

RAIZ = pathlib.Path(__file__).resolve().parent.parent
M = 1e6

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .csv')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'fat.js'))
ap.add_argument('--apostas', default=str(RAIZ / 'dados' / 'apostas.json'))
args = ap.parse_args()


def ausente(msg):
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


B = pathlib.Path(args.fonte)
if B.is_dir():
    # regra 2: por PREFIXO, e o `.parcial` de um download interrompido não conta
    achados = sorted(f for f in glob.glob(str(B / (PREFIXO + '*.csv'))))
    if not achados:
        ausente('nenhum "%s*.csv" em %s' % (PREFIXO, B))
    ARQ = pathlib.Path(achados[-1])
elif B.exists():
    ARQ = B
else:
    ausente(str(B))

# ── rótulos: os mesmos do gen_fat.py, para o painel não mudar de grafia ──────
MINUS = {'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'para', 'com', 'no', 'na', 'ao', 'a', 'o'}


def caps(s):
    def rep(m):
        w = m.group(0)
        if w.lower() in MINUS: return w.lower()
        if len(w) <= 3 and w.isupper(): return w
        return w[0].upper() + w[1:].lower()
    return re.sub(r'[A-Za-zÀ-ÿ]+', rep, lim(s))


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

# ── leitura e marcações: o módulo comum (pel_cubo.py) ────────────────────────
proj, val, fora, anos_vistos = pc.ler(ARQ, lambda n: NORM.get(n, n))
ANO_META = dt.date.today().year
ANOS = sorted(a for a in anos_vistos if a >= ANO_META)
assert ANO_META in ANOS, 'o extrato não traz o exercício corrente (%d): %s' % (ANO_META, sorted(anos_vistos))

# ── os anos fechados, para a bridge de faturamento (01/12/2026) ─────────────
# ⚠️ ANTES de recortar a população: projeto que só existe no passado entra aqui
# e em mais lugar nenhum. O valor do ano é tudo o que o cubo soma nele
# (REALIZADO, em anos fechados).
HIST_ANOS = sorted(a for a in anos_vistos if ANO_META - 4 <= a < ANO_META)
HIST_TOT = {a: 0.0 for a in HIST_ANOS}
HIST_CLI = collections.defaultdict(lambda: {a: 0.0 for a in HIST_ANOS})
HIST_FOM = collections.defaultdict(lambda: {a: 0.0 for a in HIST_ANOS})
HIST_LDI = collections.defaultdict(collections.Counter)
for pid, p in proj.items():
    for a in HIST_ANOS:
        w = val[pid].get(a, (0.0, 0.0))[0]
        HIST_TOT[a] += w
        HIST_CLI[p['cli']][a] += w
        HIST_FOM[p['fomento']][a] += w
        if w:
            HIST_LDI[p['fomento']][p['ldi']] += 1

# ⚠️ A POPULAÇÃO DO FATURAMENTO É A DOS EXERCÍCIOS CORRENTE E SEGUINTE. Desde que o
# extrato traz também os anos fechados (para a bridge), projeto encerrado em 2024
# entraria nas contagens do funil ("Projeto · N linhas") com valor zero — e elas
# deixariam de ser as da planilha que o painel mostrava até a troca.
# (ter LINHA no ano, não valor diferente de zero: linha zerada sempre contou)
proj = {pid: p for pid, p in proj.items() if any(a in val[pid] for a in ANOS)}
for pid, p in proj.items():
    p['rot'] = ROTULO.get(p['bruto'], caps(p['bruto']))

# ── os ASSUMPTIONS (operação DESAFIO), desde 01/12/2026 ───────────────────────
# Pedido do Fábio: com 2027 escolhido, a aba mostra "os dados do cubo (...)
# inclusive os assumptions". Eles NÃO são linha do faturamento — não têm
# probabilidade, não são oportunidade e não se marcam como aposta —, então
# ficam fora do `proj` e entram no exercício como uma camada própria: na
# cascata (Assump. KAM · nKAM · LET, como no [SG] Vendas e Funil), na receita
# projetada, no premissado e na composição por cliente e por fomento.
ASS = pc.assumptions(ARQ, lambda n: NORM.get(n, n))
for x in ASS:
    x['rot'] = caps(re.sub(r'^\[\d{4}\]\s*', '', x['bruto']))
CLASSE_ROT = {'kam': 'Assump. (KAM)', 'nkam': 'Assump. (nKAM)', 'let': 'LET', None: 'Assumptions'}

MARCAS = pc.marcas(args.apostas)
if MARCAS is None:
    MARCAS = {}
    print('  ⚠ %s não existe — nenhuma aposta marcada: o premissado sai igual ao '
          'ponderado' % args.apostas)
aposta, orfas = pc.apostas_validas(proj, MARCAS)


def ponto(pid, ano):
    """(ponderado, premissado) de uma linha num exercício."""
    return pc.ponto(val, aposta, pid, ano)


# ── a cascata, por exercício: a mesma regra do gen_fat.py ────────────────────
def cascata(ano):
    opt = {'100': [0.0, 0.0, 0], '90-95': [0.0, 0.0, 0], '0-90': [0.0, 0.0, 0]}
    projY = projOut = 0.0
    projN = nlin = 0
    for pid, p in proj.items():
        # ⚠️ NO EXERCÍCIO SEGUINTE SÓ CONTA QUEM TEM LINHA NELE (01/12/2026): sem
        # isso, 2027 dizia "92 projetos" — os de 2026 com valor zero —, contra os
        # 44 do [SG] Vendas e Funil. O corrente segue a contagem conferida contra
        # a planilha no dia da troca (118 linhas, a população dos dois anos).
        if ano > ANO_META and ano not in val[pid]:
            continue
        nlin += 1
        y, o = ponto(pid, ano)
        if p['tipo'] == 'Projeto':
            projY += y; projOut += o; projN += 1
        else:
            fx = '100' if p['prob'] >= 1 else ('90-95' if p['prob'] >= .90 else '0-90')
            opt[fx][0] += y; opt[fx][1] += o; opt[fx][2] += 1
    TY = projY + sum(v[0] for v in opt.values())
    TO = projOut + sum(v[1] for v in opt.values())
    # os assumptions do ano, por classe — a ordem é a da cascata do SharePoint
    partes = collections.OrderedDict((k, [0.0, 0]) for k in ('kam', 'nkam', 'let', None))
    for x in ASS:
        v = x['anos'].get(ano, 0.0)
        if v:
            partes[x['classe']][0] += v; partes[x['classe']][1] += 1
    AS = sum(v[0] for v in partes.values())
    return {'opt': opt, 'projY': projY, 'projOut': projOut, 'projN': projN,
            'nlin': nlin, 'TY': TY, 'TO': TO, 'AS': AS, 'partes': partes}


C = {a: cascata(a) for a in ANOS}
for a in ANOS:
    c = C[a]
    # o salto entre contratado e premissado tem de ser EXATAMENTE as apostas —
    # é o que autoriza a tabela da aba a dizer que mostra de onde ele vem
    das = sum(ponto(pid, a)[1] - ponto(pid, a)[0] for pid in aposta)
    assert abs((c['TO'] - c['TY']) - das) < .01, (
        '%d: a distância entre premissado e contratado (%.3f) não é a soma das '
        'apostas (%.3f)' % (a, (c['TO'] - c['TY']) / M, das / M))
    contadas = c['projN'] + sum(v[2] for v in c['opt'].values())
    assert contadas == c['nlin'], '%d: as contagens não fecham (%d × %d)' % (a, contadas, c['nlin'])
assert C[ANO_META]['projY'] > 0, 'nenhum projeto contratado em %d — o extrato veio vazio' % ANO_META

js = lambda s: s.replace('\\', '\\\\').replace("'", "\\'")
extr = dt.datetime.fromtimestamp(ARQ.stat().st_mtime)


def bloco_ano(a, nome):
    """O exercício inteiro, no MESMO formato para todo ano (01/12/2026).

    ⚠️ ATÉ AQUI O EXERCÍCIO SEGUINTE SAÍA REDUZIDO (só o que a cascata lia), e a
    aba recortava por ano só a cascata. O Fábio pediu a aba inteira no ano
    escolhido — apostas, composição por cliente e por fomento —, então todo
    exercício sai com tudo. Um formato só é o que impede o painel de ter um
    caminho para 2026 e outro para 2027."""
    c = C[a]
    TY, TO, AS = c['TY'], c['TO'], c['AS']
    OUT = TO + AS                                   # o premissado do exercício
    tgt, fonte = pc.meta(a, ANO_META, TY + AS)
    rot = None if tgt is None else ('receita projetada do cubo' if fonte == pc.META_PROJETADA
                                    else 'Target da planilha')
    cli = collections.defaultdict(lambda: [0.0, 0.0, 0.0, 0.0])   # y, o, p, a
    fom = collections.defaultdict(float)
    fom_ldi = collections.defaultdict(collections.Counter)
    for pid, p in proj.items():
        y, o = ponto(pid, a)
        cli[p['cli']][0] += y; cli[p['cli']][1] += o
        if p['tipo'] == 'Projeto': cli[p['cli']][2] += o
        fom[p['fomento']] += o
        fom_ldi[p['fomento']][p['ldi']] += 1
    itens = []
    for x in ASS:
        v = x['anos'].get(a, 0.0)
        if not v:
            continue
        cli[x['cli']][1] += v; cli[x['cli']][3] += v
        fom[x['fomento']] += v
        fom_ldi[x['fomento']][x['ldi']] += 1
        itens.append(x)
    # as parcelas dos clientes têm de fechar com a cascata, as três (regra 4)
    assert abs(sum(v[2] for v in cli.values()) - c['projOut']) < .01, '%d: clientes × projeto não fecham' % a
    assert abs(sum(v[3] for v in cli.values()) - AS) < .01, '%d: clientes × assumptions não fecham' % a
    assert abs(sum(v[1] for v in cli.values()) - OUT) < .01, '%d: clientes × premissado não fecham' % a
    S = [('const %s = {' % nome), '  ano: %d,' % a]
    if tgt is None:
        S += ['  meta: null, metaFonte: null, metaRot: null,',
              '  gapFunil: null, gapPremissado: null,']
    else:
        S += ['  meta: %.6f,             // %s' % (tgt / M, fonte),
              "  metaFonte: '%s', metaRot: '%s'," % (js(fonte), js(rot)),
              '  gapFunil: %.6f,      // meta − ponderado − assumptions' % ((tgt - TY - AS) / M),
              '  gapPremissado: %.6f, // meta − premissado' % ((tgt - OUT) / M)]
    S += ['  ytdytg: %.6f,      // PONDERADO — projetos + oportunidades, sem os assumptions' % (TY / M),
          '  outlook: %.6f,     // PREMISSADO — ponderado + apostas sem ponderação + assumptions' % (OUT / M),
          '  projetos: %.6f,    // tipo = Projeto no cubo' % (c['projY'] / M),
          '  nProjetos: %d,' % c['projN'],
          '  nLinhas: %d,' % c['nlin'],
          '  nSemTipo: 0,',
          '  opt: [ ' + ', '.join("{ k:'%s', y:%.6f, o:%.6f, n:%d }" % (k, c['opt'][k][0] / M, c['opt'][k][1] / M, c['opt'][k][2])
                                  for k in ('100', '90-95', '0-90')) + ' ],',
          # ⚠️ os assumptions são SEMPRE objeto (zerado quando o ano não tem):
          # o painel soma `A.assump.v` em várias contas, e `undefined` ali vira NaN
          '  assump: { v:%.6f, n:%d,' % (AS / M, len(itens)),
          '    partes: [ ' + ', '.join("{ k:'%s', rot:'%s', v:%.6f, n:%d }" % (k or 'ass', CLASSE_ROT[k], v[0] / M, v[1])
                                       for k, v in c['partes'].items() if v[1]) + ' ],',
          '    itens: [ ' + ', '.join("{ id:'%s', cli:'%s', proj:'%s', fom:'%s', classe:'%s', v:%.6f }"
                                      % (js(x['id']), js(x['cli']), js(x['rot']), js(x['fomento']),
                                         x['classe'] or 'ass', x['anos'][a] / M)
                                      for x in sorted(itens, key=lambda x: -x['anos'][a])) + ' ] },',
          '  clientes: [']
    for n, (y, o, p, s_) in sorted(cli.items(), key=lambda x: -x[1][1]):
        S.append("    { n:%-18s y:%12.6f, o:%12.6f, p:%12.6f, a:%12.6f, c:%.5f },"
                 % ("'" + js(n) + "',", y / M, o / M, p / M, s_ / M, o / OUT if OUT else 0))
    # ⚠️ OS FOMENTOS SAEM COM O NOME DO CUBO, sem reagrupar em SUFRAMA/LI/OUTROS como
    # a planilha fazia: o "LI" de lá era LI + SOFTEX daqui. Cada um leva `ldi`, que
    # é a coluna LdI da própria origem — o KPI de "fomento fora da LdI" do PE usa
    # isso, em vez de adivinhar pelo nome (o SOFTEX é LdI e não se chama "li").
    S += ['  ],',
          '  fomentos: [ ' + ', '.join("{n:'%s',v:%.4f,ldi:%s}" % (js(n), v / OUT if OUT else 0,
                                        'true' if fom_ldi[n].most_common(1)[0][0] else 'false')
                                       for n, v in sorted(fom.items(), key=lambda x: -x[1])) + ' ],',
          '  corteOutros: 1.0',
          '};']
    return S


L = ['/* Faturamento — gerado por geradores/gen_fat_cubo.py a partir do cubo',
     '   as_SalesCube (extrato %s, %s). As apostas de conversão e renovação'
     % (ARQ.name, extr.strftime('%d/%m/%Y %H:%M')),
     '   saem das marcações do painel (dados/apostas.json), não da base. */',
     "const FAT_FONTE = { tipo:'cubo', catalogo:'as_SalesCube', arquivo:'%s', extraido:'%s' };"
     % (js(ARQ.name), extr.strftime('%d/%m/%Y %H:%M'))]
L += bloco_ano(ANO_META, 'FAT')


def bloco(nome, tipo):
    L.append('const %s = [' % nome)
    sel = [pid for pid, t in aposta.items() if t == tipo]
    # ⚠️ a ordem é a MESMA do recálculo do painel: incremento arredondado como o
    # painel o vê (6 casas, em mi) e desempate pelo id — sem isso as duas contas
    # davam a mesma lista em ordens diferentes quando o incremento empata (zero)
    for pid in sorted(sel, key=lambda q: (-round((ponto(q, ANO_META)[1] - ponto(q, ANO_META)[0]) / M, 6), q)):
        p = proj[pid]
        y, o = ponto(pid, ANO_META)
        L.append("  { id:'%s', cli:'%s', proj:'%s'," % (js(pid), js(p['cli']), js(p['rot'])))
        L.append("    tipo:'%s', y:%.6f, o:%.6f, prob:%.2f," % (APOSTAS[tipo], y / M, o / M, p['prob']))
        L.append("    anos:{%s} }," % ', '.join("%d:[%.6f,%.6f]" % (a, ponto(pid, a)[0] / M, ponto(pid, a)[1] / M)
                                               for a in ANOS))
    L.append('];')


bloco('CONVERSOES', 'conversao')
bloco('RENOVACOES', 'renovacao')

# ⚠️ A LISTA DA TELA DE MARCAÇÃO: TODA oportunidade do cubo, marcada ou não,
# com os dois valores de cada exercício — ponderado e não ponderado. É dela que
# o painel desenha a tabela onde se marca a aposta.
L.append('const OPORTUNIDADES = [')
for pid in sorted((q for q, p in proj.items() if p['tipo'] == 'Oportunidade'),
                  key=lambda q: (proj[q]['cli'], proj[q]['rot'])):
    p = proj[pid]
    L.append("  { id:'%s', cli:'%s', proj:'%s', prob:%.2f, fase:'%s', fom:'%s', marca:%s, anos:{%s} },"
             % (js(pid), js(p['cli']), js(p['rot']), p['prob'], js(p['fase']), js(p['fomento']),
                ("'" + aposta[pid] + "'") if pid in aposta else 'null',
                ', '.join("%d:[%.6f,%.6f]" % (a, val[pid].get(a, (0, 0))[0] / M, val[pid].get(a, (0, 0))[1] / M)
                          for a in ANOS)))
L.append('];')
L.append('const APOSTAS_ORFAS = [%s];' % ', '.join(
    "{ id:'%s', tipo:'%s', cli:'%s', proj:'%s', motivo:'%s' }"
    % (js(pid), APOSTAS[m['tipo']], js(m.get('cliente', '')), js(m.get('nome', '')), js(mot))
    for pid, m, mot in orfas))

# os outros exercícios e o índice deles vêm ANTES do recálculo: ele percorre
# o FAT_ANOS, e `const` usado antes de declarado é erro no carregamento
for a in ANOS:
    if a != ANO_META:
        L += bloco_ano(a, 'FAT_%d' % a)
L.append('const FAT_ANOS = {' + ', '.join("%d: %s" % (a, 'FAT' if a == ANO_META else 'FAT_%d' % a) for a in ANOS) + '};')
L.append('const FAT_ANO_META = %d;' % ANO_META)
# ⚠️ A BRIDGE DE FATURAMENTO: os anos FECHADOS, por cliente. O ano corrente NÃO
# entra aqui — o painel o lê do FAT (premissado), que é o que as apostas
# marcadas refazem na hora. Gravar 2026 aqui também daria dois números para o
# mesmo ano, e o da bridge ficaria parado quando alguém marcasse uma aposta.
L.append('const FAT_HIST = {')
L.append('  anos: [%s],' % ', '.join(str(a) for a in HIST_ANOS))
L.append('  total: {%s},' % ', '.join('%d:%.6f' % (a, HIST_TOT[a] / M) for a in HIST_ANOS))
L.append('  cli: {')
for n, v in sorted(HIST_CLI.items(), key=lambda x: -sum(x[1].values())):
    if any(abs(x) > 1 for x in v.values()):
        L.append("    '%s': {%s}," % (js(n), ', '.join('%d:%.6f' % (a, v[a] / M) for a in HIST_ANOS)))
L.append('  },')
# os fomentos de cada ano fechado, com o nome do cubo e o sinal LdI da origem —
# o mesmo critério do FAT.fomentos, para a barra de 2026 se ler contra as outras
L.append('  fom: {')
for n, v in sorted(HIST_FOM.items(), key=lambda x: -sum(x[1].values())):
    if any(abs(x) > 1 for x in v.values()):
        ldi = HIST_LDI[n].most_common(1)[0][0] if HIST_LDI[n] else False
        L.append("    '%s': { ldi:%s, v:{%s} }," % (js(n), 'true' if ldi else 'false',
                 ', '.join('%d:%.6f' % (a, v[a] / M) for a in HIST_ANOS)))
L.append('  },')
L.append('};')

# ⚠️ AS MARCAÇÕES DO PAINEL VALEM NA HORA (Fábio, 01/12/2026: o premissado tem
# de mudar "na hora" em que alguém marca). O painel publicado lê as marcações do
# serviço `api/apostas` do próprio servidor ANTES de qualquer número derivado
# (CONV_CLI, CONV_TOTAL, a tabela de apostas) ser calculado, e refaz o que elas
# mudam: premissado e gap de cada exercício, a faixa de probabilidade, o cliente,
# o fomento e as duas listas de apostas.
#
# ⚠️ A REGRA É A MESMA DESTE GERADOR, e é por isso que este JavaScript sai DAQUI:
# as duas contas moram no mesmo arquivo, lado a lado. E ela se confere — se,
# depois de refeita, `premissado − ponderado` não for a soma das apostas, o
# painel avisa no console e fica com os números do gerador (regra 4).
#
# ⚠️ XHR SÍNCRONO DE PROPÓSITO: os blocos de baixo e todo o código do painel são
# `const` calculados no carregamento. Assíncrono, eles leriam as marcas antigas.
# Fora do servidor (arquivo aberto do disco, SPA sem o serviço) a leitura falha
# calada e valem as marcas embutidas pelo gerador.
L.append(r"""const APOSTAS_SERVIDOR = (() => {
  try {
    if (!/^https?:$/.test(location.protocol)) return null;
    const x = new XMLHttpRequest();
    x.open('GET', 'api/apostas', false);
    x.send();
    if (x.status !== 200) return null;
    const j = JSON.parse(x.responseText);
    return j && j.apostas && typeof j.apostas === 'object' ? j : null;
  } catch (e) { return null; }
})();
(function aplicarMarcasDoServidor() {
  if (!APOSTAS_SERVIDOR) return;
  const nova = {};
  Object.keys(APOSTAS_SERVIDOR.apostas).forEach(id => {
    const t = (APOSTAS_SERVIDOR.apostas[id] || {}).tipo;
    if (t === 'conversao' || t === 'renovacao') nova[id] = t;
  });
  const faixa = p => p >= 1 ? '100' : (p >= .90 ? '90-95' : '0-90');
  const ROT = { conversao: 'Conversão', renovacao: 'Renovação' };
  let mudou = false;
  OPORTUNIDADES.forEach(o => {
    const antes = o.marca || null, depois = nova[o.id] || null;
    if (!!antes === !!depois) { o.marca = depois; if (antes !== depois) mudou = true; return; }
    mudou = true;
    const sinal = depois ? 1 : -1;
    Object.keys(FAT_ANOS).forEach(a => {
      const A = FAT_ANOS[a], v = o.anos[a];
      if (!v) return;
      const d = sinal * (v[1] - v[0]);
      if (!d) return;
      const outAntes = A.outlook;
      A.outlook += d;
      if (A.meta != null) A.gapPremissado = A.meta - A.outlook;
      const fx = (A.opt || []).find(f => f.k === faixa(o.prob));
      if (fx) fx.o += d;
      /* todo exercício leva clientes e fomentos desde 01/12/2026 */
      if (A.clientes) {
        const c = A.clientes.find(c => c.n === o.cli);
        if (c) c.o += d;
      }
      if (A.fomentos) {
        A.fomentos.forEach(f => { f.v = f.v * outAntes / A.outlook; });
        const f = A.fomentos.find(f => f.n === o.fom);
        if (f) f.v += d / A.outlook;
      }
    });
    o.marca = depois;
  });
  if (!mudou) return;
  Object.keys(FAT_ANOS).forEach(a => {
    const A = FAT_ANOS[a];
    (A.clientes || []).forEach(c => { c.c = A.outlook ? c.o / A.outlook : 0; });
  });
  const lista = t => OPORTUNIDADES.filter(o => o.marca === t).map(o => {
    const v = o.anos[FAT_ANO_META] || [0, 0];
    return { id: o.id, cli: o.cli, proj: o.proj, tipo: ROT[t], y: v[0], o: v[1], prob: o.prob, anos: o.anos };
  }).sort((a, b) => (Math.round((b.o - b.y) * 1e6) - Math.round((a.o - a.y) * 1e6)) ||
                    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  CONVERSOES.splice(0, CONVERSOES.length, ...lista('conversao'));
  RENOVACOES.splice(0, RENOVACOES.length, ...lista('renovacao'));
  const ids = new Set(OPORTUNIDADES.map(o => o.id));
  APOSTAS_ORFAS.splice(0, APOSTAS_ORFAS.length, ...Object.keys(nova).filter(id => !ids.has(id)).map(id => ({
    id, tipo: ROT[nova[id]], cli: (APOSTAS_SERVIDOR.apostas[id] || {}).cliente || '',
    proj: (APOSTAS_SERVIDOR.apostas[id] || {}).nome || id, motivo: 'não é oportunidade no cubo hoje' })));
  /* a conferência: depois de refeito, o salto entre ponderado e premissado de
     cada exercício tem de ser exatamente a soma das apostas (fora os assumptions,
     que são a outra parcela do premissado e não se marcam) */
  Object.keys(FAT_ANOS).forEach(a => {
    const A = FAT_ANOS[a];
    const s = OPORTUNIDADES.reduce((t, o) => t + (o.marca && o.anos[a] ? o.anos[a][1] - o.anos[a][0] : 0), 0);
    const salto = A.outlook - A.ytdytg - ((A.assump || {}).v || 0);
    if (Math.abs(salto - s) > 0.0005)
      console.warn('apostas: o premissado refeito de ' + a + ' não fecha (' +
        salto.toFixed(4) + ' × ' + s.toFixed(4) + ')');
  });
})();""")
L.append("""/* agrupadas por cliente, da maior contribuição para a menor */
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
const CONV_SOMA = CONV_CLI.filter(c => c.d > 0.0005);
const CONV_DENTRO = CONV_CLI.filter(c => c.d <= 0.0005);
const CONV_TOTAL = CONV_SOMA.reduce((s, c) => s + c.d, 0);
const FUNIL_COR = { meta:'#404040', base:'#1565C0', out:'#F7941D', gap:'#BF360C',
  opt100:'#42A5F5', opt95:'#90CAF9', opt90:'#E0B650',
  /* os assumptions em lilás, a família que o [SG] Vendas e Funil usa para eles */
  kam:'#8E6CC2', nkam:'#B39DDB', let:'#6A4C93', ass:'#9A85C9', acima:'#2E7D32' };""")


saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(L) + '\n', encoding='utf-8', newline='\n')

print('arquivo:', ARQ.name)
print('gravado:', saida)
print('  %d linhas (%d projetos, %d oportunidades) · %d apostas marcadas (%d conversão, %d renovação)'
      % (len(proj), sum(p['tipo'] == 'Projeto' for p in proj.values()),
         sum(p['tipo'] == 'Oportunidade' for p in proj.values()), len(aposta),
         sum(t == 'conversao' for t in aposta.values()), sum(t == 'renovacao' for t in aposta.values())))
for a in ANOS:
    ca = C[a]
    m_, mf = pc.meta(a, ANO_META, ca['TY'] + ca['AS'])
    print('    %d: ponderado %.3f mi · assumptions %.3f mi · premissado %.3f mi · projeto %.3f mi%s'
          % (a, ca['TY'] / M, ca['AS'] / M, (ca['TO'] + ca['AS']) / M, ca['projY'] / M,
             '' if m_ is None else ' · meta %.3f mi (%s)' % (m_ / M, mf)))
for pid, m, mot in orfas:
    print('  ⚠ aposta marcada que não entra na conta: %s %s · %s — %s'
          % (pid, m.get('cliente', ''), m.get('nome', '')[:40], mot))
for (t, op, a), v in sorted(fora.items()):
    if t == 'Assumptions' and op == 'DESAFIO':
        continue                                    # entraram no exercício
    if abs(v) > 1:
        print('  fora do faturamento: %s / %s em %d = %.3f mi' % (t, op, a, v / M))
