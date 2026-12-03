# -*- coding: utf-8 -*-
"""Alocação do DOM mês a mês — planilha 'Alocação colaboradores em projetos'.

Uso: python gen_aloc.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

A extração traz 12 períodos (mês base e os onze seguintes) em vez do mês único
das semanas antigas. Isso permite duas leituras que não existiam:
  · a matriz pessoa × mês, que mostra até quando cada colaborador tem alocação;
  · o filtro de mês na fragmentação por pessoa.

Grava dois arquivos: o bloco do painel e, ao lado, o resumo de HC por projeto,
que o gen36_proj.py lê para preencher o `hcAloc` de cada projeto.
"""
import openpyxl, collections, json, re, pathlib, sys, glob, argparse

PREFIXO = 'Alocação colaboradores em projetos'
RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'aloc.js'))
ap.add_argument('--hc', default=str(RAIZ / 'dados' / 'aloc_hc.json'),
                help='resumo de HC por projeto, lido pelo gerador de projetos')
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
lim = lambda s: re.sub(r'\s+', ' ', str(s)).strip()
MINUS = {'de','da','do','das','dos','e','em','para','com','no','na','ao','a','o'}
def caps(s):
    def rep(m):
        w = m.group(0)
        if w.lower() in MINUS: return w.lower()
        if len(w) <= 3 and w.isupper(): return w
        return w[0].upper() + w[1:].lower()
    return re.sub(r'[A-Za-zÀ-ÿ]+', rep, lim(s))

MAPA = {'04712':'hard','04817':'aurora','05028':'split','05026':'boreal','05018':'cedro',
        '04816':'v2s','05118':'s2v','05027':'s2v','05068':'green',
        # entraram em 24/11/2026 — os mesmos códigos da aba Pages do Prophix
        '05174':'visionir','05172':'kpm','05170':'equinox'}
FORA_PEA = {'04513':'Sustentabilidade Amazônia','04856':'OF ME — TIC O&G',
            '04764':'SOFTEX — Residência em TIC 43','04766':'SOFTEX — Residência em TIC 43'}
# Os dois códigos da residência SOFTEX são o MESMO programa, separados só pela
# unidade (MAN e BSB) e carregados pela mesma pessoa, meio HC em cada. Na leitura
# de headcount do DOM isso é uma alocação, não duas: sem juntar, a barra de
# fragmentação sairia com duas fatias de X em cinzas indistinguíveis.
AGRUPA = {'04764':'softex', '04766':'softex'}
MES = {'January':1,'February':2,'March':3,'April':4,'May':5,'June':6,
       'July':7,'August':8,'September':9,'October':10,'November':11,'December':12}

ws = openpyxl.load_workbook(ARQ, data_only=True).worksheets[0]
# a linha de cabeçalho é localizada pelo rótulo, nunca pelo número
hdr = next(r for r in range(1, 12) if lim(ws.cell(r,1).value or '') == 'Nome')
col = {lim(ws.cell(hdr,c).value or ''): c for c in range(1, ws.max_column+1)}
cN, cP, cA = col['Nome'], col['Proj_NomProj'], col['Soma de Alocacao']
cY, cM = col['Periodo_Date - Year'], col['Periodo_Date - Month']

pes = collections.defaultdict(lambda: collections.defaultdict(list))
for r in range(hdr+1, ws.max_row+1):
    nm, pr, a = ws.cell(r,cN).value, ws.cell(r,cP).value, ws.cell(r,cA).value
    if not nm or not pr: continue
    ym = int(ws.cell(r,cY).value)*100 + MES[lim(ws.cell(r,cM).value)]
    cod = lim(pr)[:5]
    pes[caps(nm)][ym].append({'id': MAPA.get(cod), 'cod': AGRUPA.get(cod, cod),
                              'n': FORA_PEA.get(cod, lim(pr)[8:]), 'v': round(float(a or 0), 4)})

meses = sorted({ym for d in pes.values() for ym in d})
lab = lambda ym: '%02d/%02d' % (ym % 100, ym // 100 % 100)
base = meses[0]

ALOC = []
for nome, porMes in pes.items():
    m = {}
    for ym, itens in porMes.items():
        # soma as linhas que caem no mesmo código depois do agrupamento
        junta = {}
        for it in itens:
            k = (it['cod'], it['id'], it['n'])
            junta[k] = junta.get(k, 0) + it['v']
        itens = [{'id': i, 'cod': c, 'n': n, 'v': round(v, 4)}
                 for (c, i, n), v in junta.items()]
        itens.sort(key=lambda x: -x['v'])
        m[str(ym)] = itens
    ALOC.append({'n': nome, 'ate': max(porMes),
                 'tot': round(sum(i['v'] for i in porMes[base]), 4) if base in porMes else 0.0,
                 'm': m})
# ordem: quem está espalhado em mais projetos primeiro, depois alfabética
ALOC.sort(key=lambda x: (-len(x['m'].get(str(base), [])), x['n']))

tot_base = sum(p['tot'] for p in ALOC)
# sem número fixo: o quadro do DOM muda de semana a semana. O que se exige é
# coerência interna — todo mundo com alocação no mês base e HC plausível.
assert 40 <= len(ALOC) <= 90, len(ALOC)
assert 30 <= tot_base <= 90, tot_base
assert all(p['tot'] > 0 for p in ALOC), [p['n'] for p in ALOC if p['tot'] <= 0]
# nenhuma pessoa some e volta: a barra da matriz é contínua até `ate`
for p in ALOC:
    ate = p['ate']
    assert all(str(ym) in p['m'] for ym in meses if ym <= ate), p['n']

proj = collections.defaultdict(float)
for i in ALOC[0]['m'][str(base)]: pass
for p in ALOC:
    for i in p['m'][str(base)]:
        if i['id']: proj[i['id']] += i['v']

bloco = [
    'const ALOC_MESES = %s;' % json.dumps([{'ym': ym, 'lab': lab(ym)} for ym in meses],
                                          ensure_ascii=False),
    'const ALOC_BASE  = ALOC_MESES[0].ym;',
    'const ALOC = %s;' % json.dumps(ALOC, ensure_ascii=False),
    '',
    '/* headcount total do DOM no mês base, somado do próprio ALOC: quando era',
    '   constante escrita à mão, envelhecia sem ninguém notar */',
    'const DOM_HC_TOTAL = ALOC.reduce((t, p) => t + p.tot, 0);',
]
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(bloco) + '\n', encoding='utf-8', newline='\n')

hc = pathlib.Path(args.hc)
hc.parent.mkdir(parents=True, exist_ok=True)
hc.write_text(json.dumps({'total': round(tot_base, 2), 'pessoas': len(ALOC),
                          'proj': {k: round(v, 2) for k, v in proj.items()}},
                         ensure_ascii=False), encoding='utf-8')

print('arquivo:', ARQ.name)
print('gravado:', saida, '+', hc.name)
print('meses:', [lab(m) for m in meses])
print('pessoas:', len(ALOC), '· HC em', lab(base), round(tot_base,2))
fim = collections.Counter(p['ate'] for p in ALOC)
for ym in sorted(fim): print('  terminam em', lab(ym), '·', fim[ym], 'pessoas')
