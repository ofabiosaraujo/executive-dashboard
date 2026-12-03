# -*- coding: utf-8 -*-
"""Bloco DGR — contratos e convênios em andamento, do Controle de SSJ da semana.

Uso: python gen_dgr.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

A frente responsável sai do próprio rótulo de status: `analise` (jurídica ou de
negócio) é ação nossa; o resto está com o parceiro. Nunca deduzir da leitura do
projeto — o rótulo é que classifica.
"""
import openpyxl, json, re, sys, unicodedata, pathlib, glob, argparse

PREFIXO = '1. Controle de SSJ'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'dgr.js'))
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
    ARQ = pathlib.Path(achados[-1])
elif B.exists():
    ARQ = B
else:
    ausente(str(B))
lim = lambda s: re.sub(r'\s+', ' ', str(s if s is not None else '')).strip()
def norm(s): return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()

wb = openpyxl.load_workbook(ARQ, data_only=True)
assert 'CONTRATOS ANDAMENTO' in wb.sheetnames, wb.sheetnames
wd = wb['CONTRATOS ANDAMENTO']

# a linha de cabeçalho é localizada pelo rótulo, nunca pelo número
hdr = None
for r in range(1, 12):
    vals = [norm(lim(wd.cell(r, c).value)) for c in range(1, wd.max_column + 1)]
    if any('parceiro' in v for v in vals) and any('status' in v for v in vals):
        hdr = r; col = {norm(lim(wd.cell(r, c).value)): c for c in range(1, wd.max_column + 1)}
        break
assert hdr, 'não achei a linha de cabeçalho em CONTRATOS ANDAMENTO'
def cid(*chaves):
    for k, c in col.items():
        if any(ch in k for ch in chaves): return c
    raise SystemExit('coluna não encontrada: %s — cabeçalho: %s' % (chaves, list(col)))
cP, cPJ, cA, cS = cid('parceiro'), cid('projeto'), cid('assunto'), cid('status')

itens = []
for r in range(hdr + 1, wd.max_row + 1):
    p, pj, a, st = (wd.cell(r, c).value for c in (cP, cPJ, cA, cS))
    if not lim(p) or not lim(st): continue
    itens.append({'p': lim(p), 'p2': lim(pj), 'a': lim(a), 's': lim(st),
                  'f': 'nossa' if 'analise' in norm(st) else 'parceiro',
                  'moto': 'northwind' in norm(p)})
assert itens, 'nenhum contrato lido'
sm = [i for i in itens if not i['moto']]

G = ['const DGR = {',
     '  total:%d, requerAcao:%d, aguardandoParceiro:%d,' % (
         len(itens), sum(1 for i in itens if i['f'] == 'nossa'),
         sum(1 for i in itens if i['f'] == 'parceiro')),
     '  requerAcaoSemMoto:%d, aguardParceiroSemMoto:%d,' % (
         sum(1 for i in sm if i['f'] == 'nossa'), sum(1 for i in sm if i['f'] == 'parceiro')),
     '  itens:[']
for i in itens:
    G.append("    {p:'%s', p2:'%s', a:'%s', s:'%s', f:'%s', moto:%s}," % (
        i['p'].replace("'", "\\'"), i['p2'].replace("'", "\\'"), i['a'].replace("'", "\\'"),
        i['s'].replace("'", "\\'"), i['f'], 'true' if i['moto'] else 'false'))
G += ['  ]', '};']
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(G) + '\n', encoding='utf-8', newline='\n')

import collections
print('arquivo:', ARQ.name)
print('gravado:', saida)
print('%d contratos · %d ação nossa · %d aguardando parceiro · %d Northwind'
      % (len(itens), sum(1 for i in itens if i['f'] == 'nossa'),
         sum(1 for i in itens if i['f'] == 'parceiro'), len(itens) - len(sm)))
print('  cabeçalho na linha %d · colunas %s' % (hdr, (cP, cPJ, cA, cS)))
for s, n in collections.Counter(i['s'] for i in itens).most_common():
    print('    %-42s %d' % (s[:42], n))
