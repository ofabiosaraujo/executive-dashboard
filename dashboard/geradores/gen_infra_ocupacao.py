# -*- coding: utf-8 -*-
"""Bloco INFRA_OCUPACAO — Ocupação de espaços (The Office + Orion LAB), direto
da planilha "EspaçosxOcupação 00.xlsx" (SharePoint, TaskForce_vMX), que
alimenta o slide "Espaço x Ocupação" do relatório mensal do GSC.

Uso: python gen_infra_ocupacao.py --fonte "<pasta da semana ou .xlsx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

⚠️ ATÉ 16/11/2026 A OCUPAÇÃO VINHA DO TEXTO DO SLIDE (gen_infra_gsc.py). Esta
planilha é a fonte de onde o próprio slide tira o número — tem uma linha por
mês, com Posições/Híbrido/Presencial/"Ocupação -40%"/Taxa de Ocupação — e sai
atualizada ANTES de o relatório mensal ser publicado (conferido: a planilha
de out/26 já estava pronta em 03/11, o relatório só saiu em 12/11). Ler aqui
é mais cedo e não depende do layout do slide.

⚠️ "OCUPAÇÃO -40%" NÃO É "OCUPAÇÃO" — são duas colunas, e a sem desconto
(Híbrido + Presencial, sem ajuste) não é a que o relatório chama de "ajustada".
O desconto de 40% no híbrido já vem calculado pela própria planilha (regra 3:
não deriva uma classificação que a origem já carrega) — a leitura só pega a
coluna que já tem "40" no rótulo, nunca recalcula o desconto.
"""
import json
import re
import sys
import glob
import pathlib
import argparse
import datetime
import unicodedata
import openpyxl

RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .xlsx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'infra_ocupacao.js'))
args = ap.parse_args()


def ausente(msg):
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


def quebrada(msg):
    print('fonte quebrada: %s' % msg, file=sys.stderr)
    sys.exit(1)


B = pathlib.Path(args.fonte)
if B.is_dir():
    achados = sorted(glob.glob(str(B / 'Espa*Ocupa*.xlsx')))
    if not achados:
        ausente('nenhum "EspaçosxOcupação*.xlsx" em %s' % B)
    ARQ = pathlib.Path(sorted(set(achados))[-1])
elif B.exists():
    ARQ = B
else:
    ausente(str(B))

lim = lambda s: re.sub(r'\s+', ' ', str(s if s is not None else '')).strip()
def norm(s): return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()

try:
    wb = openpyxl.load_workbook(ARQ, data_only=True)
except Exception as e:
    quebrada('não consegui abrir %s (%s)' % (ARQ.name, e))

nome_aba = next((n for n in wb.sheetnames if 'ocupac' in norm(n) and 'espac' in norm(n)), None)
if not nome_aba:
    quebrada('nenhuma aba "Ocupação x Espaços" — abas: %s' % wb.sheetnames)
ws = wb[nome_aba]

# o cabeçalho é achado pelo rótulo, nunca por linha fixa (regra 1)
hdr = None
for r in range(1, 15):
    vals = [norm(lim(ws.cell(r, c).value)) for c in range(1, ws.max_column + 1)]
    if any('mes' in v for v in vals) and any('taxa' in v for v in vals):
        hdr = r
        col = {norm(lim(ws.cell(r, c).value)): c for c in range(1, ws.max_column + 1)}
        break
if not hdr:
    quebrada('não achei a linha de cabeçalho (procurei "Mês" + "Taxa")')

ROTULOS = {}
FALTANDO = []


def cid(chave, *termos):
    for k, c in col.items():
        if all(t in k for t in termos):
            ROTULOS[chave] = lim(ws.cell(hdr, c).value)
            return c
    FALTANDO.append(chave)
    return None


cMes = cid('mes', 'mes')
cPosicoes = cid('posicoes', 'posi')
cHibrido = cid('hibrido', 'hibrido')
cPresencial = cid('presencial', 'presencial')
# ⚠️ "Ocupação -40%" ≠ "Ocupação": a sem desconto também tem "ocupac" no
# rótulo, então exigir "40" junto é o que separa as duas (ver docstring).
cOcupAjust = cid('ocupacaoAjustada', 'ocupac', '40')
cTaxa = cid('taxaOcupacao', 'taxa')

if FALTANDO:
    quebrada('colunas não encontradas: %s — cabeçalho real: %s' % (FALTANDO, list(col)))

MESES_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
            'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

serie = []
for r in range(hdr + 1, ws.max_row + 1):
    data = ws.cell(r, cMes).value
    if not isinstance(data, datetime.datetime):
        continue
    posicoes = ws.cell(r, cPosicoes).value
    hibrido = ws.cell(r, cHibrido).value
    presencial = ws.cell(r, cPresencial).value
    ocup_adj = ws.cell(r, cOcupAjust).value
    taxa = ws.cell(r, cTaxa).value
    if posicoes is None:
        continue
    serie.append({
        'ano': data.year,
        'mesNum': data.month,
        'mes': MESES_PT[data.month - 1],
        'posicoes': posicoes,
        'hibrido': hibrido,
        'presencial': presencial,
        # contagem é dado; o painel só desenha — a subtração abaixo não é
        # classificação nenhuma, é "o que não está em `ocupacaoAjustada`".
        # Arredondado a 2 casas só para não carregar erro de ponto flutuante
        # da planilha de origem (311.20000000000005) para o JSON.
        'ocupacaoAjustada': round(ocup_adj, 2) if ocup_adj is not None else None,
        'posicoesLivres': round(posicoes - ocup_adj, 2) if ocup_adj is not None else None,
        'taxaOcupacao': round(taxa * 100, 2) if taxa is not None else None,
    })

if not serie:
    quebrada('a aba "%s" não tem nenhuma linha com data em "%s"' % (nome_aba, ROTULOS.get('mes')))

ultimo = serie[-1]
anterior = serie[-2] if len(serie) >= 2 else None


def var_pct(atual, ant):
    """% de variação contra o mês anterior — calculada aqui, nunca lida de
    texto pronto. None quando não há mês anterior na série ou ele é zero."""
    if atual is None or ant is None or not ant:
        return None
    return round((atual - ant) / ant * 100, 2)


def var_pp(atual, ant):
    """diferença em pontos percentuais (a taxa já É percentual; comparar
    duas taxas é subtração, não variação relativa)."""
    if atual is None or ant is None:
        return None
    return round(atual - ant, 2)


variacao = {
    'mesAnterior': anterior['mes'].capitalize() if anterior else None,
    'ocupacaoAjustada': var_pct(ultimo['ocupacaoAjustada'], anterior['ocupacaoAjustada']) if anterior else None,
    'taxaOcupacao': var_pp(ultimo['taxaOcupacao'], anterior['taxaOcupacao']) if anterior else None,
    'presencial': var_pct(ultimo['presencial'], anterior['presencial']) if anterior else None,
    'hibrido': var_pct(ultimo['hibrido'], anterior['hibrido']) if anterior else None,
}

G = ['const INFRA_OCUPACAO = {',
     '  fonte:%r, ano:%d, mes:%d, mesNome:%r,' % (ARQ.name, ultimo['ano'], ultimo['mesNum'], ultimo['mes'].capitalize()),
     '  totalPosicoes:%s, ocupacaoAjustada:%s, posicoesLivres:%s, presencial:%s, hibrido:%s, taxaOcupacao:%s,' % (
         json.dumps(ultimo['posicoes']), json.dumps(ultimo['ocupacaoAjustada']),
         json.dumps(ultimo['posicoesLivres']), json.dumps(ultimo['presencial']),
         json.dumps(ultimo['hibrido']), json.dumps(ultimo['taxaOcupacao'])),
     '  variacao:%s,' % json.dumps(variacao, ensure_ascii=False),
     '  serieMensal:%s,' % json.dumps(serie, ensure_ascii=False),
     '};']
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(G) + '\n', encoding='utf-8', newline='\n')

print('arquivo: %s · aba: %s' % (ARQ.name, nome_aba))
print('gravado: %s' % saida)
print('cabecalho na linha %d · colunas: %s' % (hdr, ROTULOS))
print('%d meses na serie · ultimo: %s/%d' % (len(serie), ultimo['mes'], ultimo['ano']))
print('  posicoes=%s ocupacao_ajustada=%s taxa=%s%% presencial=%s hibrido=%s' % (
    ultimo['posicoes'], ultimo['ocupacaoAjustada'], ultimo['taxaOcupacao'], ultimo['presencial'], ultimo['hibrido']))
