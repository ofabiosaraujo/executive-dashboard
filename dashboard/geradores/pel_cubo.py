# -*- coding: utf-8 -*-
"""Leitura do extrato do cubo as_SalesCube e a conta do premissado.

⚠️ UM LUGAR SÓ PARA A CONTA. Quem a usa: o `gen_fat_cubo.py` (o fat.js do dia)
e o `gen_pe_hist.py` (a série histórica, que alimenta a trajetória do briefing
e os KPIs do PE). Duas cópias da regra "aposta entra sem ponderação" dariam,
no primeiro ajuste, um premissado no painel e outro na trajetória — que é
exatamente o que o briefing de 01/12/2026 mostrou enquanto a série ainda lia
só as planilhas (variação "zero" com causa de −X por cliente).
"""
import collections, csv, json, re
from pathlib import Path

PREFIXO = 'PEL Manaus cubo'
TIPOS = {'Projeto', 'Oportunidade', 'Assumptions'}
OPS_VALOR = {'REALIZADO', 'OUTLOOK', 'VENDAS'}     # o que compõe o ano
OPS_FORA = {'DESAFIO', 'PLANEJADO'}               # existem no cubo, não são faturamento
APOSTAS = {'conversao': 'Conversão', 'renovacao': 'Renovação'}

# ⚠️ A META DO EXERCÍCIO CORRENTE NÃO ESTÁ NO CUBO: vem daqui COM PROCEDÊNCIA,
# e o painel a imprime (regra 5).
META = {
    2026: (108_612_000.0, 'Target da planilha MANAUS PROJETOS OPORTUNIDADES (aba 20261127)'),
}
# ⚠️ A DO EXERCÍCIO SEGUINTE É A RECEITA PROJETADA DO CUBO (Fábio, 01/12/2026:
# "a meta vai ser o que estiver em Receita 2027 (receita projetada)"), a mesma
# coluna do [SG] Vendas e Funil: contratado ponderado + assumptions (operação
# DESAFIO). Ela anda com o cubo todo dia — e por isso o gap de funil desse ano
# fecha em zero por construção: os assumptions SÃO o que cobre a distância.
# Substituiu os X mi informados em 14/10, que eram o [valorPlanejado] do cubo.
META_PROJETADA = 'receita projetada do cubo — contratado ponderado + assumptions (regra do Fábio, 01/12/2026)'


def meta(ano, ano_corrente, projetada):
    """(valor, fonte) da meta de um exercício, ou (None, None)."""
    if ano in META:
        return META[ano]
    if ano > ano_corrente:
        return projetada, META_PROJETADA
    return None, None


def assumptions(arquivo, norm_cli=lambda n: n):
    """As linhas de Assumptions (operação DESAFIO), uma por id.

    ⚠️ A CLASSE SAI DAS COLUNAS DO CUBO, nunca do nome: LET = Sim é "LET";
    senão KAMDesafio = Sim é "kam", e o resto "nkam" — a mesma partição da
    cascata do [SG] Vendas e Funil. Extrato sem as duas colunas (anterior a
    01/12/2026) devolve classe None: tudo vira uma barra só, em vez de uma
    partição adivinhada (regra 3)."""
    linhas = list(csv.DictReader(open(arquivo, encoding='utf-8-sig'), delimiter=';'))
    tem = linhas and 'KAMDesafio' in linhas[0] and 'LET' in linhas[0]
    out = {}
    for r in linhas:
        if lim(r['operacao']) != 'DESAFIO' or lim(r['tipo']) != 'Assumptions':
            continue
        pid = lim(r['projId'])
        sim = lambda k: lim(r.get(k)).lower().startswith('s')
        a = out.setdefault(pid, {
            'id': pid, 'cli': norm_cli(lim(r['cliente'])), 'bruto': lim(r['nomeProjeto']),
            'fomento': lim(r['fomento']) or '(sem fomento)',
            'ldi': lim(r['LdI']).lower().startswith('s'),
            'classe': (('let' if sim('LET') else 'kam' if sim('KAMDesafio') else 'nkam') if tem else None),
            'anos': collections.defaultdict(float)})
        a['anos'][int(lim(r['ano']))] += num(r['valor'])
    return list(out.values())

lim = lambda s: re.sub(r'\s+', ' ', str(s or '')).strip()


def num(s):
    s = lim(s)
    return float(s) if s else 0.0


def prob(s):
    s = lim(s).rstrip('%')
    if not s:
        return 0.0
    v = float(s.replace(',', '.'))
    return v / 100 if v > 1 else v


def ler(arquivo, norm_cli=lambda n: n):
    """O extrato → (proj, val, fora, anos).

    proj[pid] = dados do projeto; val[pid][ano] = [ponderado, não ponderado];
    fora[(tipo, operação, ano)] = o que existe no cubo e não é faturamento."""
    linhas = list(csv.DictReader(open(arquivo, encoding='utf-8-sig'), delimiter=';'))
    faltam = {'projId', 'cliente', 'nomeProjeto', 'tipo', 'probabilidade', 'fomento', 'LdI',
              'ano', 'operacao', 'valor', 'valorNPond'} - set(linhas[0] if linhas else ())
    assert not faltam, 'o extrato do cubo veio sem as colunas %s' % sorted(faltam)
    proj = {}
    val = collections.defaultdict(lambda: collections.defaultdict(lambda: [0.0, 0.0]))
    fora = collections.defaultdict(float)
    anos = set()
    for r in linhas:
        t, op, pid = lim(r['tipo']), lim(r['operacao']), lim(r['projId'])
        assert t in TIPOS, 'tipo desconhecido no cubo: %r (projeto %s)' % (t, pid)
        assert op in OPS_VALOR | OPS_FORA, 'operação desconhecida no cubo: %r (projeto %s)' % (op, pid)
        ano = int(lim(r['ano']))
        anos.add(ano)
        if t == 'Assumptions' or op in OPS_FORA:
            fora[(t, op, ano)] += num(r['valor'])
            continue
        proj.setdefault(pid, {
            'cli': norm_cli(lim(r['cliente'])),
            'bruto': lim(r['nomeProjeto']), 'tipo': t, 'prob': prob(r['probabilidade']),
            'fomento': lim(r['fomento']) or '(sem fomento)',
            'ldi': lim(r['LdI']).lower().startswith('s'),
            'fase': lim(r.get('fase'))})
        p = proj[pid]
        assert p['tipo'] == t, 'o projeto %s veio como %s e %s' % (pid, p['tipo'], t)
        v = val[pid][ano]
        v[0] += num(r['valor'])
        # projeto não tem ponderação: o não ponderado dele É o valor
        v[1] += num(r['valorNPond']) if t == 'Oportunidade' else num(r['valor'])
    return proj, val, fora, anos


def marcas(arquivo):
    """As marcações do painel. Sem o arquivo, nenhuma aposta."""
    try:
        m = json.loads(Path(arquivo).read_text(encoding='utf-8')).get('apostas', {})
    except FileNotFoundError:
        return None
    for pid, x in m.items():
        assert x.get('tipo') in APOSTAS, 'marca de tipo desconhecido em %s: %r' % (pid, x.get('tipo'))
    return m


def apostas_validas(proj, marcadas):
    """(aposta, orfas). ⚠️ Marca que não aponta para uma OPORTUNIDADE não entra na
    conta: a que virou Projeto já está inteira no contratado (somar de novo seria
    contar duas vezes), e a que sumiu do cubo não tem valor a somar. As duas
    voltam nomeadas, para serem desfeitas ou mantidas de propósito (regra 4)."""
    aposta, orfas = {}, []
    for pid, m in (marcadas or {}).items():
        p = proj.get(pid)
        if p is None:
            orfas.append((pid, m, 'não está mais no cubo'))
        elif p['tipo'] != 'Oportunidade':
            orfas.append((pid, m, 'virou %s' % p['tipo'].lower()))
        else:
            aposta[pid] = m['tipo']
    return aposta, orfas


def ponto(val, aposta, pid, ano):
    """(ponderado, premissado) de uma linha num exercício."""
    w, np_ = val[pid].get(ano, (0.0, 0.0))
    return w, (np_ if pid in aposta else w)


def totais(proj, val, aposta, ano):
    """(contratado ponderado, premissado) de um exercício."""
    ty = to = 0.0
    for pid in proj:
        y, o = ponto(val, aposta, pid, ano)
        ty += y; to += o
    return ty, to
