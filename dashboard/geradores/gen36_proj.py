# -*- coding: utf-8 -*-
"""Bloco PROJ (DOM), a partir da PEA Incentivados da semana.

Uso: python gen36_proj.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

Os números vêm todos da PEA; o que é editorial (nome curto, cliente, líder,
semáforo e HC planejado) fica aqui, casado pelo nome da aba no Table of Contents.
HARD saiu da PEA na Semana 36 — o projeto encerrou em 08/2026 e seus valores
passam a viver no DOM_OUT_ENCERRADO, não mais na lista de vigentes.
"""
import openpyxl, pathlib, re, json, sys, glob, argparse

PREFIXO = 'PEA Incentivados'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'proj.js'))
ap.add_argument('--hc', default=str(RAIZ / 'dados' / 'aloc_hc.json'),
                help='resumo de HC por projeto, gravado pelo gen_aloc.py')
args = ap.parse_args()


def ausente(msg):
    # 3 = a fonte não chegou. O orquestrador mantém o arquivo da semana passada
    # e segue; quebra de verdade (exceção) sai com 1 e para a rotina.
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


B = pathlib.Path(args.fonte)
num = lambda v: float(v) if isinstance(v, (int, float)) else 0.0

# nome na PEA → (id, nome curto, cliente, líder, semáforo, HC planejado)
META = {
 'Aurora Platform':            ('aurora', 'Aurora Platform',        'ADVENTURA',        'Matheus Tavares Lopes',   ('ok','ok','ok'),   14),
 'Delta Hub E':                 ('split',   'Delta Hub',               'TAILSPIN',       'Murilo Andrade Teles',('ok','ok','ok'),    9),
 'Boreal Fase 2 E':             ('boreal',  'Boreal Fase 2',           'TAILSPIN',       'Murilo Andrade Teles',('ok','ok','ok'),   17),
 'Cedro Fase 5 E':               ('cedro',    'Cedro Fase 5',             'TAILSPIN',       'Murilo Andrade Teles',('ok','ok','ok'),   13),
 'V2S PHASE 2 (PINBOARD) – SCOPE EXPANSION V.1.1 E':
                                ('v2s',     'Voice Bridge (V2S) F2',  'CONTOSO',         'Leandro Leal Lacerda',     ('ok','warn','ok'), 17),
 'Sign Bridge (S2V) E':       ('s2v',     'Sign Bridge (S2V)',     'CONTOSO',         'Leandro Leal Lacerda',     ('ok','ok','ok'),   16),
 'Greensense - Produção Inteligente de Hortaliças':
                                ('green',   'Greensense',              'FOURTH COFFEE / FINEP','Murilo Andrade Teles',('ok','ok','ok'),    2),
 # Entraram em 24/11/2026 (pedido do Fábio). Cliente, líder e HC planejado
 # vieram da tela de Orçamentação de cada projeto (não há nada disso na PEA);
 # o HC é a soma da coluna Qtde. da tabela "Recursos Humanos Diretos".
 'Visionir E':                   ('visionir', 'Visionir',                 'FABRIKAM',         'Matheus Tavares Lopes',   ('ok','ok','ok'),   16),
 'KPM E':                       ('kpm',     'KPM',                     'FABRIKAM',         'Murilo Andrade Teles',('ok','ok','ok'),   12),
 'Equinox E':                  ('equinox','Equinox',                'CONTOSO',         'Leandro Leal Lacerda',     ('ok','ok','ok'),   14),
}
# A fonte vem ANTES do resto: PEA que não chegou é código 3, e a rotina segue
# com o bloco da semana passada. Só faz sentido cobrar o HC depois de saber que
# há o que gerar — senão uma fonte ausente viraria quebra.
# O arquivo é achado por PREFIXO porque o sufixo de data muda toda semana;
# havendo mais de um, vale o de sufixo maior.
if B.is_dir():
    achados = sorted(glob.glob(str(B / (PREFIXO + '*.xlsx'))))
    if not achados:
        ausente('nenhum "%s*.xlsx" em %s' % (PREFIXO, B))
    ARQ_FONTE = pathlib.Path(achados[-1])
elif B.exists():
    ARQ_FONTE = B
else:
    ausente(str(B))

# HC por projeto sai do mesmo lugar que a aba do DOM: o resumo que o gen_aloc.py
# grava. Sem ele o `hcAloc` de cada projeto sairia zerado, então aqui trava.
_al = pathlib.Path(args.hc)
assert _al.exists(), 'rode o gen_aloc.py antes: falta %s' % _al
HC = json.loads(_al.read_text(encoding='utf-8'))

wb = openpyxl.load_workbook(ARQ_FONTE, data_only=True)
toc = wb['Table of Contents']
abas = {}
for r in range(7, 40):
    sh, nome = toc.cell(r, 1).value, toc.cell(r, 2).value
    if sh and nome: abas[sh] = str(nome).strip()

linhas = []
for sh, nome in abas.items():
    assert nome in META, 'projeto novo na PEA sem ficha editorial: %r' % nome
    idp, curto, cli, lider, st, hcp = META[nome]
    ws = wb[sh]
    fech = str(ws['C2'].value).strip()
    fm, fy = (int(x) for x in fech.split('/'))
    meses = {}
    for c in range(6, ws.max_column + 1):
        m = re.match(r'\((\d{4})M(\d{2})\)', str(ws.cell(8, c).value or ''))
        if m: meses[c] = (int(m.group(1)), int(m.group(2)))
    plan, out = num(ws.cell(97, 5).value), num(ws.cell(98, 5).value)
    # out26 vem da linha 101 (YTD+YTG), a única que fecha com a coluna de total
    out26 = sum(num(ws.cell(101, c).value) for c, (y, _) in meses.items() if y == 2026)
    real = sum(num(ws.cell(102, c).value) for c, (y, m) in meses.items()
               if y == 2026 and (y, m) <= (fy, fm))
    realTot = sum(num(ws.cell(102, c).value) for c, (y, m) in meses.items() if (y, m) <= (fy, fm))
    postado = sum(num(ws.cell(102, c).value) for c in meses)
    e102 = num(ws.cell(102, 5).value)
    assert abs(postado - e102) < 1.0, ('%s: soma dos meses da linha 102 não fecha com E102' % nome)
    ks = sorted(meses.values())
    linhas.append(dict(id=idp, n=curto, cli=cli, ini='%02d/%d' % (ks[0][1], ks[0][0]),
                       fim='%02d/%d' % (ks[-1][1], ks[-1][0]), lider=lider, st=st, hcPlan=hcp,
                       plan=plan, out=out, out26=out26, real=real, realTot=realTot,
                       fech=fech, aberto=postado - realTot))

# visionir/kpm/equinox entraram em 24/11/2026 e foram para o FIM da ordem —
# os 7 de antes mantêm a posição relativa de sempre; sem entrada aqui o
# ordem.index(p['id']) abaixo derruba o gerador em ValueError.
ordem = ['aurora', 'split', 'boreal', 'cedro', 'v2s', 's2v', 'green',
         'visionir', 'kpm', 'equinox']
linhas.sort(key=lambda p: ordem.index(p['id']))

L = ['const PROJ = [']
for p in linhas:
    hc = HC.get('proj', {}).get(p['id'], 0.0)
    L.append("  { id:'%s', n:'%s', cli:'%s', ini:'%s', fim:'%s', lider:'%s'," % (
        p['id'], p['n'], p['cli'], p['ini'], p['fim'], p['lider']))
    L.append("    st:{prazo:'%s',custo:'%s',escopo:'%s'}, plan:%.2f, out:%.2f, out26:%.2f, real:%.2f, realTot:%.2f," % (
        p['st'][0], p['st'][1], p['st'][2], p['plan'], p['out'], p['out26'], p['real'], p['realTot']))
    L.append("    hcPlan:%d, hcAloc:%.2f }," % (p['hcPlan'], hc))
L.append('];')

saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(L) + '\n', encoding='utf-8', newline='\n')

print('arquivo:', ARQ_FONTE.name)
print('gravado:', saida)
print('PEA: fechamento %s · out26 vigentes %.2f · realizado 2026 %.2f · lançado em meses abertos %.2f'
      % (linhas[0]['fech'], sum(p['out26'] for p in linhas),
         sum(p['real'] for p in linhas), sum(p['aberto'] for p in linhas)))
