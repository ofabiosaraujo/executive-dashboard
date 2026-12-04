# -*- coding: utf-8 -*-
"""Bloco INFRA_GSC — Energia e Manutenção, da "Apresentação Mensal de
Resultados" do GSC (Gestão de Serviços Corporativos: Infraestrutura Predial,
SSA, Recebimento), postada no SharePoint do TaskForce_vMX.

⚠️ A OCUPAÇÃO SAIU DAQUI EM 16/11/2026 — foi para `gen_infra_ocupacao.py`,
que lê a planilha de origem direto (`EspaçosxOcupação 00.xlsx`), em vez do
texto do slide. Energia e Manutenção CONTINUAM aqui porque não achei fonte
direta para nenhuma das duas: a planilha de energia que existe está parada
desde dez/2025 (dado só até abril/2025), e o controle diário de manutenção
não traz o SLA por tipo (Corretiva/Preditiva/Preventiva/Chamado) nem a
classificação por "tipo de serviço" — só o relatório mensal tem as duas.
Decisão do Fábio: ficam no relatório, mas a rotina de atualização virou
MENSAL (`mensal.ps1`), não mais semanal dentro do `sexta.ps1`.

Uso: python gen_infra_gsc.py --fonte "<pasta da semana ou .pptx>" [--saida <arquivo>]
Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.

⚠️ O RELATÓRIO É MENSAL. A rotina mensal confere a pasta no dia agendado;
se o GSC ainda não postou o mês novo, o arquivo que já está lá é lido do
mesmo jeito — "fonte ausente" aqui não existe nesse sentido. O que marca a
idade do bloco é o próprio mês/ano extraído do relatório (regra 5), não a
data do download.

⚠️ CADA NÚMERO É ACHADO PELO TÍTULO DO SLIDE, NUNCA PELA POSIÇÃO (regra 1).
O deck é um template reaproveitado mês a mês — a ORDEM dos slides já mudou
antes (comparar out/25→out/26) — então a leitura busca o slide cujo título
contém certos termos, nunca "o slide número N".

⚠️ E DENTRO DO SLIDE, O CARTÃO É ACHADO PELO COMPANHEIRO DE TEXTO. Os
cartões ("Total de posições" / "362" / "workstation") não são uma tabela:
são caixas de texto soltas, na ordem em que foram desenhadas. A leitura
ancora no RÓTULO (o texto que já se conhece, "Total de posições") e lê o
texto seguinte como valor — nunca "a terceira caixa do slide", que é
exatamente o acidente que a regra 1 evita.

O que este gerador NÃO lê, e por quê: "Gestão financeira" e "Gestão de
estoque e consumo" são capturas de tela do Excel (sem dado estruturado por
trás) — nível muito operacional (sacos de lixo, papel toalha) para uma visão
executiva; "Doses de café" é um contrato à parte, sem relevância estratégica;
"Chamados" e "Recebimento" ficaram fora do escopo aprovado em 16/11/2026
(podem entrar depois, e a leitura seguiria a mesma técnica).
"""
import io
import json
import re
import sys
import glob
import pathlib
import argparse
import unicodedata
from pptx import Presentation

RAIZ = pathlib.Path(__file__).resolve().parent.parent

ap = argparse.ArgumentParser()
ap.add_argument('--fonte', required=True, help='pasta da semana, ou o próprio .pptx')
ap.add_argument('--saida', default=str(RAIZ / 'dados' / 'infra_gsc.js'))
args = ap.parse_args()


def ausente(msg):
    print('fonte ausente: %s' % msg, file=sys.stderr)
    sys.exit(3)


def quebrada(msg):
    print('fonte quebrada: %s' % msg, file=sys.stderr)
    sys.exit(1)


B = pathlib.Path(args.fonte)
if B.is_dir():
    achados = sorted(glob.glob(str(B / '*presenta*esultados*.pptx')))
    achados = [a for a in achados if not re.search(r'copy|c[oó]pia', a, re.I)]
    if not achados:
        ausente('nenhum "*Apresentação de Resultados*.pptx" em %s' % B)
    ARQ = pathlib.Path(achados[-1])
elif B.exists():
    ARQ = B
else:
    ausente(str(B))

try:
    prs = Presentation(str(ARQ))
except Exception as e:
    quebrada('não consegui abrir %s (%s)' % (ARQ.name, e))

FALTANDO = []


def normch(s):
    s = str(s or '').replace('\xa0', ' ')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'\s+', ' ', s).strip().lower()


def num_br(s):
    """'X%' -> 78.73 · '43.247' -> 43247.0 · 'X' -> 2.9 — nunca adivinha
    o separador: vírgula é decimal, ponto sem vírgula no texto é milhar."""
    if s is None:
        return None
    s = str(s).replace('\xa0', ' ').strip()
    s = s.replace('−', '-').replace('‒', '-')
    s = s.replace('%', '').strip()
    m = re.match(r'^[+-]?[\d.]+(,\d+)?$', s)
    if not m:
        return None
    s2 = s.replace('.', '').replace(',', '.') if ',' in s else s.replace('.', '')
    try:
        return float(s2)
    except ValueError:
        return None


def titulo_de(slide):
    for sh in slide.shapes:
        if getattr(sh, 'name', '') == 'Titulo' and getattr(sh, 'has_text_frame', False):
            return sh.text_frame.text.strip()
    # ⚠️ NEM TODO SLIDE NOMEIA A FORMA "Titulo" — a seção SSA (slide da
    # Ocupação, por exemplo) usa só "TextBox N". Nesses, o título é o texto
    # das caixas perto do alto do slide (<1" do topo) — é onde ele sempre
    # mora, mesmo sem o nome da forma ajudar.
    partes = []
    for sh in slide.shapes:
        if getattr(sh, 'has_text_frame', False) and sh.top is not None and sh.top < 950000:
            t = sh.text_frame.text.strip()
            if t:
                partes.append(t)
    return ' '.join(partes)


def achar_slide(*termos):
    termos_n = [normch(t) for t in termos]
    for s in prs.slides:
        tn = normch(titulo_de(s))
        if all(t in tn for t in termos_n):
            return s
    return None


def textos_ordem(slide):
    """Todo texto do slide, na ordem do XML — é essa ordem que liga rótulo a
    valor (ver docstring do módulo)."""
    out = []

    def walk(shapes):
        for sh in shapes:
            if getattr(sh, 'shape_type', None) == 6:  # GROUP
                walk(sh.shapes)
                continue
            if getattr(sh, 'has_text_frame', False):
                t = sh.text_frame.text.strip()
                if t:
                    out.append(t)
    walk(slide.shapes)
    return out


def cartoes(slide, mapa):
    """mapa: {rótulo tal como aparece no slide: chave lógica}. Devolve
    {chave: valor} e {chave+'_sub': texto seguinte}, quando o texto seguinte
    não é ele mesmo outro rótulo nem uma seta de variação (▲/▼) — essas
    últimas não entram: a variação é CALCULADA da série, nunca lida do texto
    pronto (ver a nota sobre energia/manutenção abaixo)."""
    pares = textos_ordem(slide)
    normas = {normch(k): v for k, v in mapa.items()}
    out = {}
    for i, txt in enumerate(pares):
        chave = normas.get(normch(txt))
        if not chave:
            continue
        out[chave] = pares[i + 1] if i + 1 < len(pares) else None
        if i + 2 < len(pares):
            cand = pares[i + 2]
            if normch(cand) not in normas and not cand.startswith(('▲', '▼')):
                out[chave + '_sub'] = cand
    return out


def grafico(slide, contem):
    contem_n = normch(contem)
    for sh in slide.shapes:
        if getattr(sh, 'has_chart', False) and contem_n in normch(sh.name):
            try:
                return sh.chart
            except Exception:
                return None
    return None


def serie_chart(chart):
    """⚠️ UM GRÁFICO PODE TER MAIS DE UM `plot` — os dois gráficos de
    tendência mensal deste relatório (energia por andar, serviços por mês)
    são combinados: as barras empilhadas (um plot) e a linha do Total (outro
    plot), sobre o MESMO eixo de categorias. Ler só `plots[0]` faz o Total
    sumir sem erro nenhum — foi o que aconteceu na primeira versão. Por isso
    aqui percorre TODOS os plots e junta as séries de todos."""
    if chart is None:
        return [], {}
    cats = []
    series = {}
    for plot in chart.plots:
        if not cats:
            cats = [str(c) for c in plot.categories]
        for s in plot.series:
            series[str(s.name)] = [float(v) if v is not None else None for v in s.values]
    return cats, series


def categoria_valor(chart):
    """Para os gráficos de ranking (categorias = rótulos do próprio
    ranking — andar, profissional, tipo de serviço —, UMA série só com o
    valor de cada). Aqui a chave certa é a CATEGORIA, não o nome da série
    (que costuma ser só 'OS'): `serie_chart` devolveria {'OS': [X,4]},
    que perderia a ligação com Civil/Elétrico/Refrigeração."""
    cats, series = serie_chart(chart)
    if not series or not cats:
        return {}
    vals = next(iter(series.values()))
    return {c: v for c, v in zip(cats, vals)}


def variacao_pct(serie):
    """% de variação do último ponto contra o penúltimo — nunca lida do texto
    pronto do slide ("▲ +X% vs set"), que mistura seta e sinal e é texto,
    não dado. Calculada da própria série (contagem é dado; o painel só
    desenha)."""
    vals = [v for v in serie if v is not None]
    if len(vals) < 2 or not vals[-2]:
        return None
    return round((vals[-1] - vals[-2]) / vals[-2] * 100, 1)


# ─── mês/ano do relatório: achado no texto, nunca escrito à mão ────────────
MESES_PT = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho',
            'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
mes_num, ano_num, mes_nome = None, None, None
for s in prs.slides:
    for sh in s.shapes:
        if not getattr(sh, 'has_text_frame', False):
            continue
        t = normch(sh.text_frame.text)
        m = re.search(r'\b(' + '|'.join(MESES_PT) + r')\b.{0,4}(20\d\d)\b', t)
        if m:
            mes_num = MESES_PT.index(m.group(1)) + 1
            ano_num = int(m.group(2))
            mes_nome = m.group(1).capitalize()
            break
    if mes_num:
        break
if not mes_num:
    quebrada('não achei "<mês> · <ano>" em slide nenhum — o cabeçalho do template mudou?')

# ─── Energia ─────────────────────────────────────────────────────────────
s_en = achar_slide('painel', 'energia') or achar_slide('consumo', 'energia')
energia = None
if s_en is None:
    FALTANDO.append('energia (slide)')
else:
    ch = grafico(s_en, 'energia')
    meses, series = serie_chart(ch)
    total = series.pop('Total', None)
    por_andar = series  # o que sobrar são os andares, sejam quantos forem
    energia = {
        'meses': meses,
        'porAndar': por_andar,
        'total': total,
        'variacaoPct': variacao_pct(total) if total else None,
    }
    if not meses or total is None:
        FALTANDO.append('energia (grafico)')

# ─── Manutenção — The Office (dois slides: SLA por tipo + volume/tendência) ─
s_sla_office = achar_slide('controle interno', 'the office') or achar_slide('controle interno', 'orion')
s_vol_office = achar_slide('servicos da equipe de manutencao')
manut_office = None


def ler_sla(slide, titulo_total):
    """Os quatro cartões (Corretiva/Preditiva/Chamado/Preventiva) e a linha
    de total — achados pelo PRÓPRIO NOME DO TIPO, que é dado do relatório, e
    não uma lista fixa aqui: tipo que o GSC deixar de usar simplesmente não
    aparece, e um novo apareceria sozinho se eu soubesse o nome dele — por
    isso a leitura varre os rótulos em letra maiúscula do slide, não uma
    lista escrita à mão."""
    pares = textos_ordem(slide)
    sla = {}
    i = 0
    while i < len(pares):
        t = pares[i]
        # rótulo do tipo: palavra sozinha, toda em maiúsculas (CORRETIVA, …)
        if t.isupper() and 3 <= len(t) <= 20 and t not in ('OS',):
            valor_txt = pares[i + 1] if i + 1 < len(pares) else ''
            m = re.search(r'(\d+)\D+(\d+)', valor_txt.replace('\xa0', ' '))
            if m:
                sla[t.capitalize()] = {'feitas': int(m.group(1)), 'previstas': int(m.group(2))}
            elif 'sem demanda' in normch(pares[i + 2] if i + 2 < len(pares) else ''):
                m0 = re.search(r'(\d+)', valor_txt)
                sla[t.capitalize()] = {'feitas': int(m0.group(1)) if m0 else 0, 'previstas': None}
        i += 1
    total_txt = ' '.join(pares)
    mt = re.search(r'Total do m[eê]s\s*(\d+)\D+(\d+)\s*conclu\S*\D+(\d+(?:,\d+)?)\s*%', total_txt)
    total = None
    if mt:
        total = {'feitas': int(mt.group(1)), 'previstas': int(mt.group(2)), 'pct': num_br(mt.group(3))}
    return sla, total


if s_sla_office is None or s_vol_office is None:
    FALTANDO.append('manutencao.theOffice (slide)')
else:
    sla, total_sla = ler_sla(s_sla_office, 'office')
    por_categoria_mes = categoria_valor(grafico(s_sla_office, 'categorias'))

    c2 = cartoes(s_vol_office, {
        'Dias com atendimento': 'diasAtendimento',
        'Profissionais': 'profissionais',
    })
    ch_mensal = grafico(s_vol_office, 'servicos por mes')
    meses_m, series_m = serie_chart(ch_mensal)
    total_mensal = series_m.pop('Total', None)

    por_profissional = categoria_valor(grafico(s_vol_office, 'profissional'))
    por_local = categoria_valor(grafico(s_vol_office, 'local'))
    por_tipo = categoria_valor(grafico(s_vol_office, 'tipo de servico'))

    manut_office = {
        'sla': sla, 'totalSla': total_sla, 'porCategoriaMesSla': por_categoria_mes,
        'diasAtendimento': int(num_br(c2.get('diasAtendimento'))) if num_br(c2.get('diasAtendimento')) is not None else None,
        'profissionais': int(num_br(c2.get('profissionais'))) if num_br(c2.get('profissionais')) is not None else None,
        'meses': meses_m, 'porCategoriaMensal': series_m, 'totalMensal': total_mensal,
        'porProfissional': por_profissional, 'porLocal': por_local, 'porTipoServico': por_tipo,
    }

# ─── Manutenção — Orion LAB (um slide só: SLA por tipo + categorias do mês) ──
s_lab = achar_slide('controle interno', 'orion lab')
manut_lab = None
if s_lab is None:
    FALTANDO.append('manutencao.eldLab (slide)')
else:
    sla_lab, total_lab = ler_sla(s_lab, 'lab')
    por_categoria_lab = categoria_valor(grafico(s_lab, 'categorias'))
    manut_lab = {'sla': sla_lab, 'totalSla': total_lab, 'porCategoriaMesSla': por_categoria_lab}

# ─── travas: nenhum bloco sai pela metade sem dizer o que faltou ───────────
if energia is None and manut_office is None and manut_lab is None:
    quebrada('não achei NENHUM dos três blocos (energia/manutenção) — '
              'o template do relatório mudou de títulos?')

G = ['const INFRA_GSC = {',
     '  fonte:%r, mes:%d, ano:%d, mesNome:%r,' % (ARQ.name, mes_num, ano_num, mes_nome),
     '  energia:%s,' % json.dumps(energia, ensure_ascii=False),
     '  manutencaoOffice:%s,' % json.dumps(manut_office, ensure_ascii=False),
     '  manutencaoLab:%s,' % json.dumps(manut_lab, ensure_ascii=False),
     '  colunasFaltando:%s,' % json.dumps(FALTANDO, ensure_ascii=False),
     '};']
saida = pathlib.Path(args.saida)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text('\n'.join(G) + '\n', encoding='utf-8', newline='\n')

print('arquivo: %s' % ARQ.name)
print('gravado: %s' % saida)
print('mes de referencia: %s/%d' % (mes_nome, ano_num))
if energia:
    print('  energia: %s andares na serie · variacao do ultimo mes: %s%%' % (len(energia['porAndar']), energia['variacaoPct']))
if manut_office:
    print('  manutencao The Office: total do mes (SLA) = %s' % (manut_office['totalSla'],))
if manut_lab:
    print('  manutencao Orion LAB: total do mes (SLA) = %s' % (manut_lab['totalSla'],))
if FALTANDO:
    print('  AVISO: nao achei %s' % ', '.join(FALTANDO))
