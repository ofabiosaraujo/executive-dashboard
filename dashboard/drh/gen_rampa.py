#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
gen_rampa.py — gera drh/rampa_dados.json a partir das planilhas-fonte.

Fontes (localizadas SEMPRE por rótulo de aba/coluna, nunca por índice fixo):

  Planilha de Rampa - Nova Versão.xlsx
      aba 'RAMPA GERAL'            -> bloco vagas (1 linha = 1 candidato)
      aba 'ANTECIPAÇÃO DE RAMPA'   -> vagas antecipadas (sem requisição na Gupy)
  Base - Entrevista de desligamento.xlsx
      aba 'Base desligamentos'     -> bloco desl (1 linha = 1 desligamento)

Schema de saída = contrato consumido por drh/rampa.js (window.RAMPA_DADOS).

Conteúdo editorial que NÃO é derivável da planilha (ordem canônica das etapas,
rótulos das 15 dimensões, taxonomia de temas e a classificação de cada
depoimento em temas) é preservado do JSON anterior — ver PRESERVADO no relatório.

Uso:  python gen_rampa.py --fonte "<pasta da semana>" [--saida <arquivo>] [--dry-run]
      Códigos de saída: 0 gravou · 3 fonte ausente · 1 fonte quebrada.
"""

import argparse
import datetime as dt
import json
import os
import re
import sys
import unicodedata
from collections import Counter, OrderedDict, defaultdict

import openpyxl

AQUI = os.path.dirname(os.path.abspath(__file__))
# o leitor de cor pelo XML vive ao lado; o `sys.path` é preciso porque este
# gerador é chamado com o cwd na raiz do pipeline, não nesta pasta
sys.path.insert(0, AQUI)
import cores_xlsx  # noqa: E402  (depois do sys.path, de propósito)
# Os arquivos ganharam sufixo de data na Semana 37 ("… 20260909.xlsx"), então a
# resolução é por PREFIXO dentro da pasta da semana — nunca pelo nome exato.
PREF_RAMPA = "Planilha de Rampa"
PREF_DESL = "Base - Entrevista de desligamento"
# STATUS = "OK" é entrevista REALIZADA; "EM AGENDAMENTO" e "PENDENTE" não são.
# Em 25/09/2026, em 2026: 106 OK, 5 em agendamento, 1 pendente.
STATUS_FEITA = "OK"

# ── para onde a pessoa foi ───────────────────────────────────────────────────
# A coluna "PROPOSTA EXTERNA: EMPRESA DE DESTINO" (até 06/10/2026 a origem
# escrevia "EMPRESTA"; ela corrigiu, e por isso a coluna é achada por termos
# contidos) deveria trazer só a empresa de destino, mas é usada para DUAS
# coisas: em 2026,
# 14 linhas trazem empresa e 6 trazem MOTIVO do desligamento no lugar
# (BAIXA PERFOMANCE, RAMPDOWN, REDUCAO DE CUSTOS). Misturados num gráfico de
# "para onde as pessoas vão", os motivos viram barras com cara de empresa.
#
# ⚠️ A lista abaixo é a ÚNICA parte disto que é decisão nossa, e por isso está
# escrita aqui e não escondida numa regex. Valor novo que não seja empresa
# aparece no gráfico até alguém o incluir — e o gerador imprime todos os valores
# encontrados justamente para isso ser notado.
#
# São DOIS grupos, e confundi-los deu uma frase errada na tela: "não se aplica"
# é ausência de destino (a pessoa não foi para empresa nenhuma), enquanto
# "baixa performance" é MOTIVO escrito na coluna errada. Chamar os 84 primeiros
# de "motivo no lugar da empresa" seria falso.
DESTINO_SEM_DESTINO = {"NAO SE APLICA", "NÃO SE APLICA", "N/A", "NA", "-"}
DESTINO_E_MOTIVO = {
    "BAIXA PERFOMANCE", "BAIXA PERFORMANCE", "RAMPDOWN",
    "REDUCAO DE CUSTOS", "REDUÇÃO DE CUSTOS",
}
DESTINO_NAO_EMPRESA = DESTINO_SEM_DESTINO | DESTINO_E_MOTIVO


def _acha(base, pref):
    cands = sorted(f for f in os.listdir(base)
                   if f.startswith(pref) and f.lower().endswith((".xlsx", ".xlsm"))
                   and not f.startswith("~$"))
    if not cands:
        # 3 = a fonte não chegou; o orquestrador mantém o arquivo da semana passada
        print("fonte ausente: nenhum arquivo começando com %r em %s" % (pref, base),
              file=sys.stderr)
        sys.exit(3)
    return cands[-1]          # com mais de um, vale o de sufixo maior (data mais nova)


ABA_GERAL = "RAMPA GERAL"
ABA_ANTE = "ANTECIPAÇÃO DE RAMPA"
ABA_DESL = "Base desligamentos"

# o JSON da semana passada, de onde vem a classificação editorial que persiste
JSON_ANTERIOR = os.path.join(os.path.dirname(AQUI), "dados", "rampa_dados.json")

# ------------------------------------------------------------------ utilidades


def s(v):
    """Célula -> string limpa."""
    if v is None:
        return ""
    if isinstance(v, dt.datetime):
        return v.strftime("%Y-%m-%d")
    if isinstance(v, float) and v == int(v):
        return str(int(v))
    return str(v).strip()


def data_iso(v):
    """Célula -> 'YYYY-MM-DD' ou None. Só aceita data de verdade;
    texto solto ('13/03/2026') vira None, como no extrator original."""
    if isinstance(v, dt.datetime):
        return v.strftime("%Y-%m-%d")
    if isinstance(v, dt.date):
        return v.strftime("%Y-%m-%d")
    return None


def chave(t):
    """Normaliza para comparação: minúsculo, sem acento, só letras/dígitos/espaço."""
    t = unicodedata.normalize("NFKD", str(t)).encode("ascii", "ignore").decode()
    t = t.lower().replace("–", " ").replace("—", " ").replace("-", " ")
    t = re.sub(r"[^a-z0-9 ]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def data_arquivo(caminho):
    return dt.date.fromtimestamp(os.path.getmtime(caminho)).isoformat()


DESTINO_BRUTO = Counter()


def destino_de(valor):
    """A empresa de destino, ou "" quando a célula não traz empresa.

    Guarda TODOS os valores vistos em DESTINO_BRUTO para o relatório — é assim
    que um valor novo que não seja empresa aparece antes de virar barra."""
    v = s(valor)
    if not v:
        return ""
    DESTINO_BRUTO[v.upper()] += 1
    return "" if v.upper() in DESTINO_NAO_EMPRESA else v


def destino_obs(valor):
    """'sem destino' | 'motivo' | "" — o que a célula traz quando não é empresa."""
    v = s(valor).upper()
    if v in DESTINO_SEM_DESTINO:
        return "sem destino"
    if v in DESTINO_E_MOTIVO:
        return "motivo"
    return ""


def hora_arquivo(caminho):
    """HH:MM da última modificação da planilha — a HORA da base.

    O cabeçalho da aba mostrava "282 vagas · 881 linhas" ao lado da data; o
    Fábio pediu a hora no lugar (28/09/2026). Volume já aparece nos scorecards;
    o que faltava era saber se a base é de antes ou depois da atualização do
    dia, e isso só a hora responde."""
    return dt.datetime.fromtimestamp(os.path.getmtime(caminho)).strftime("%H:%M")


# ─── cor da linha ─────────────────────────────────────────────────────────
# O DRH pinta a faixa W:Z de cada candidato: branca = em processo, azul = on
# hold, vermelha = candidato out, verde = candidato aceito. É convenção do time,
# e não um enfeite — em dezenas de linhas o texto do status ficou sem o prefixo
# "Out" e só a cor diz o desfecho. Por isso a leitura passou a ser: ETAPA pelo
# texto (que nomeia onde o candidato parou) e DESFECHO pela cor.
COR_CHAVE = "Status Processo Seletivo"   # a coluna W, onde a cor é lida
TEMA_COR = {0: "branca", 9: "azul"}      # branco e azul entram por tema, não por RGB

# ⚠️ A COLUNA `Rampa` (C) TAMBÉM É PINTADA, e com outro significado: ela diz se a
# VAGA ainda está sendo trabalhada. Branco puro = sim. É a definição do DRH para
# "vagas sendo trabalhadas" (25/09/2026), e é dela que saem as vagas abertas e as
# antecipações. Não confundir com a cor da faixa W:Z, que é o desfecho de cada
# CANDIDATO — são duas pinturas com significados diferentes.
#
# Na extração de 25/09/2026, entre as 312 linhas com Quant.=1:
#     77  tema 0 SEM tint  ← branco puro: sendo trabalhadas
#     17  tema 0 tint −X   } cinzas — amostras separadas no filtro do Excel,
#      2  tema 0 tint −X   } e o Fábio não as marca
#    210  verde FFB4D7A8
#      5  azul tema 9 tint +X
#      1  verde claro FFC6E0B4
COR_RAMPA = "Rampa"


def familia_cor(sc):
    """branca | azul | vermelha | verde, a partir do preenchimento da célula.

    Recebe o objeto de cor do `cores_xlsx` (fill_type/rgb/theme/tint). Sem
    preenchimento sólido — ou sem cor nenhuma — conta como branca."""
    if sc is None or sc.fill_type != "solid":
        return "branca"
    rgb = sc.rgb if isinstance(sc.rgb, str) else None
    if rgb is None:
        return TEMA_COR.get(sc.theme, "branca")
    if len(rgb) == 8:
        rgb = rgb[2:]
    try:
        r, g, b = int(rgb[0:2], 16), int(rgb[2:4], 16), int(rgb[4:6], 16)
    except ValueError:
        return "branca"
    if r > 240 and g > 240 and b > 240:
        return "branca"
    if r > g + 10 and r > b + 10:
        return "vermelha"
    if g > r + 10 and g > b + 10:
        return "verde"
    if b > r + 10 and b > g + 5:
        return "azul"
    return "branca"


def cor_rampa(sc):
    """'branco' | 'sem preenchimento' | 'outra', para a coluna Rampa.

    Branco puro e sem preenchimento contam os dois como vaga sendo trabalhada —
    na tela são idênticos. Ficam separados porque no filtro por cor do Excel são
    DUAS amostras, e o Fábio marca só a do branco: se um dia aparecer linha sem
    preenchimento, o relatório avisa em vez de ela entrar calada.

    ⚠️ BRANCO COM TINT NÃO É BRANCO. O tema 0 é o branco do tema, mas o mesmo
    tema com `tint` negativo é CINZA: −X e −X aparecem nesta planilha em
    19 linhas de Quant.=1. Lendo só o índice do tema, elas entravam como brancas
    e o total ia de 77 para 96 — e as 19 a mais eram justamente vagas de meses
    passados, o sintoma de estar contando linha morta. No filtro por cor do
    Excel cada tint é uma amostra separada, e o Fábio confirmou que só marca a
    do branco puro."""
    if sc is None or sc.fill_type != "solid":
        return "sem preenchimento"
    try:
        tint = float(getattr(sc, "tint", 0) or 0)
    except (TypeError, ValueError):
        tint = 0.0
    if abs(tint) > 1e-9:
        return "outra"
    rgb = sc.rgb if isinstance(sc.rgb, str) else None
    if rgb is None:
        return "branco" if getattr(sc, "theme", None) == 0 else "outra"
    if len(rgb) == 8:
        rgb = rgb[2:]
    return "branco" if rgb.upper() == "FFFFFF" else "outra"


TRABALHADA = ("branco", "sem preenchimento")


def ler_aba(wb, titulo, caminho=None):
    """Devolve (cabecalho:list, linhas:list[dict]) — colunas acessadas por rótulo.
    Cada linha ganha a chave __cor__ com a cor da faixa do candidato.

    ⚠️ OS VALORES VÊM EM `read_only` E AS CORES VÊM DO XML, e essa separação é a
    diferença entre dois segundos e mais de uma hora. Cor é dado (regra 7), e cor
    só existe no modo normal do openpyxl — mas o modo normal materializa TODA
    célula da planilha como objeto Python, com estilo junto. Em 08/10/2026 esta
    leitura passou de 70 minutos e era quase todo o tempo da atualização diária.
    O gerador não precisa do estilo de toda célula: precisa de DUAS colunas, e o
    `cores_xlsx` as lê direto do XML em menos de um segundo.

    `caminho` ausente = sem mapa de cores; tudo conta como branca/branco, que é
    o que o modo read_only já devolvia antes desta mudança."""
    if titulo not in wb.sheetnames:
        raise SystemExit("aba não encontrada: %r (existem: %s)" % (titulo, wb.sheetnames))
    ws = wb[titulo]
    hdr = repara_cabecalho([s(c) for c in next(ws.iter_rows(min_row=1, max_row=1, values_only=True))],
                           titulo)
    idx = OrderedDict()
    for i, h in enumerate(hdr):
        if h and h not in idx:
            idx[h] = i
    col_cor = idx.get(COR_CHAVE)
    col_rampa = idx.get(COR_RAMPA)
    alvo = [c for c in (col_cor, col_rampa) if c is not None]
    fills = cores_xlsx.fills_de(caminho, titulo, alvo) if (caminho and alvo) else {}

    linhas = []
    # ⚠️ o número da linha sai da CÉLULA, não de um contador: a planilha pode ter
    # linha vazia pulada no XML, e aí um contador desalinharia a cor da linha.
    for row in ws.iter_rows(min_row=2):
        if not row:
            continue
        nlin = getattr(row[0], "row", None)
        d = {h: (row[i].value if i < len(row) else None) for h, i in idx.items()}
        f = fills.get(nlin, {}) if nlin is not None else {}
        d["__cor__"] = familia_cor(f.get(col_cor)) if col_cor is not None else "branca"
        # a coluna Rampa em branco PURO = vaga ainda sendo trabalhada
        d["__rampa__"] = cor_rampa(f.get(col_rampa)) if col_rampa is not None else "branco"
        linhas.append(d)
    return list(idx), linhas


MESES_PT = {"janeiro", "fevereiro", "marco", "março", "abril", "maio", "junho",
            "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"}
CAB_REPARADO = []


def repara_cabecalho(hdr, titulo):
    """Conserta o cabeçalho quando a origem digita um MÊS sobre o rótulo "Mês".

    ⚠️ ISSO É UM REPARO ESTREITO, DE PROPÓSITO. Em 29/09/2026 a planilha chegou
    com "Outubro" na célula A1 da RAMPA GERAL, no lugar de "Mês" — alguém digitou
    o mês por cima do cabeçalho. O gerador PAROU (regra 1: coluna se acha pelo
    rótulo, e o rótulo tinha sumido), e parar foi o certo: ler a primeira coluna
    por posição teria funcionado naquele dia e trazido a coluna errada no dia em
    que a planilha ganhasse uma coluna à esquerda.

    O reparo só age quando as DUAS condições valem: o primeiro rótulo é o nome
    de um mês E não existe nenhuma coluna "Mês". Um mês no lugar do cabeçalho é
    inequivocamente este acidente — nenhuma coluna de verdade se chamaria assim.
    E ele NUNCA passa calado: o relatório imprime o que foi consertado, para o
    conserto sair da planilha e não virar muleta permanente."""
    if hdr and hdr[0] and chave(hdr[0]) in MESES_PT and "Mês" not in hdr:
        CAB_REPARADO.append((titulo, hdr[0]))
        return ["Mês"] + list(hdr[1:])
    return hdr


def col(linha, *nomes):
    """Lê a primeira coluna existente entre os rótulos dados."""
    for n in nomes:
        if n in linha:
            return linha[n]
    raise KeyError("nenhuma das colunas %s existe (há: %s)" % (nomes, list(linha)[:40]))


# Guarda o rótulo que col_contem() de fato encontrou, por chave lógica. Vai para
# a meta e aparece no painel: assim o nome que a origem usa hoje fica à vista em
# vez de ficar escrito à mão no nosso código.
ROTULOS_ACHADOS = {}
COLUNAS_FALTANDO = []

# O valor da coluna Funil que o painel chama de "na cara do gol" (Fábio,
# 07/10/2026). Fica aqui, e não escondido numa comparação, porque é o único
# ponto em que este gerador depende do TEXTO de uma classificação do DRH: se
# eles trocarem a grafia, o relatório grita em vez de o cartão zerar calado.
FUNIL_CARA_GOL = "Prováveis Fechamentos"


def col_contem(linha, chave_logica, *termos, **kw):
    """Como col(), mas acha a coluna cujo rótulo CONTÉM todos os termos.

    ⚠️ ISTO JÁ QUEBROU, e quebrou calado. A coluna T nasceu como "Previsão de
    início, conforme orçamento" e em 04/10/2026 virou "Previsão Fechamento
    (Conforme Orçamento)" — o DRH renomeou sem avisar, como as planilhas desta
    casa fazem. O casamento por PREFIXO que existia aqui parou de achar e passou
    a devolver None para TODAS as linhas: o painel mostrou "33 vagas sem
    previsão" com a maior cara de verdade, e só não virou número errado porque o
    Fábio conhece a planilha e disse "não tem vagas sem previsão".

    Por isso duas mudanças: casar por termos contidos (o que sobrevive a uma
    reordenação de palavras) e, quando não achar, REGISTRAR a falta em
    COLUNAS_FALTANDO. Coluna que some tem de aparecer no relatório, nunca virar
    uma coluna de nulos (regra 1 e regra 4).

    `sem=(...)` recusa rótulos que contenham algum desses termos. Existe porque
    há duas colunas de mês de fechamento, uma dentro da outra: "Mês de
    Fechamento" (B) e "Mês de Fechamento Planejamento" (A). Pedir só os termos
    comuns traria sempre a primeira que aparecesse — e A vem antes.
    """
    proibidos = [chave(t) for t in kw.get("sem", ())]
    alvos = [chave(t) for t in termos]
    for nome in linha:
        k = chave(nome)
        if all(t in k for t in alvos) and not any(p in k for p in proibidos):
            ROTULOS_ACHADOS[chave_logica] = nome.replace("\n", " ").strip()
            return linha[nome]
    if chave_logica not in COLUNAS_FALTANDO:
        COLUNAS_FALTANDO.append(chave_logica)
    return None


def col_alt(linha, chave_logica, *conjuntos):
    """col_contem() com VÁRIAS grafias aceitas, na ordem de preferência.

    ⚠️ EXISTE PORQUE UMA COLUNA PODE SER SUBSTITUÍDA, não só renomeada. Em
    06/10/2026 a "Previsão Fechamento (Conforme Orçamento)" sumiu da planilha e
    quem passou a dizer quando a vaga deve fechar foi a coluna A, "Mês de
    Fechamento Planejamento", que já existia ao lado. Duas colunas diferentes,
    um só papel no painel: tratar como chaves separadas deixaria o painel sem
    mês de um dia para o outro.

    Registra em ROTULOS_ACHADOS o rótulo que de fato achou — o painel imprime
    esse — e só marca COLUNAS_FALTANDO quando NENHUMA das grafias existe.
    """
    for termos in conjuntos:
        alvos = [chave(t) for t in termos]
        for nome in linha:
            k = chave(nome)
            if all(t in k for t in alvos):
                ROTULOS_ACHADOS[chave_logica] = nome.replace("\n", " ").strip()
                return linha[nome]
    if chave_logica not in COLUNAS_FALTANDO:
        COLUNAS_FALTANDO.append(chave_logica)
    return None


# ------------------------------------------------- vocabulário editorial (fixo)

# Ordem canônica do funil. Não existe na planilha nesta ordem nem com estes
# rótulos — é o contrato de META.etapas lido por rampa.js (régua do funil).
ETAPAS = [
    "Análise de Currículo",
    "Validação de Laudo de Enquadramento PCD",
    "Análise Prévia do Cliente",
    "Desafio Técnico - Execução",
    "Desafio Técnico - Avaliação",
    "Entrevista Técnica",
    "Preparação para Entrevista Northwind",
    "Entrevista com o Cliente",
    "Entrevista RH",
    "Validação de Budget com o Cliente",
    "Validação Pré-Proposta",
    "Exame Admissional",
    "Entrega de Documentação",
    "Conferência de Documentação",
    "Solicitação de TCE",
    "TCE em assinaturas",
    "Questionário de Conflito de Interesses",
    "Aguardando Admissão Digital",
    "Aguardando Definições Internas",
    "Tratativas Internas",
    "IN",
]
ORDEM_ETAPA = {e: i for i, e in enumerate(ETAPAS)}

# rótulo da planilha (normalizado) -> etapa canônica
ALIAS_ETAPA = {}
for _e in ETAPAS:
    ALIAS_ETAPA[chave(_e)] = _e
ALIAS_ETAPA.update({
    chave("Validação de Laudo Enquadramento PCD"): "Validação de Laudo de Enquadramento PCD",
    chave("Desafio Técnico"): "Desafio Técnico - Execução",
    chave("Desafio Tecnico Execucao"): "Desafio Técnico - Execução",
    chave("Desafio Técnico – Execução"): "Desafio Técnico - Execução",
    chave("Preparação Entrevista Northwind"): "Preparação para Entrevista Northwind",
    chave("Pré-Proposta"): "Validação Pré-Proposta",
    chave("Validação de Pré-Proposta"): "Validação Pré-Proposta",
    chave("Entrega de Documentação Admissional"): "Entrega de Documentação",
    chave("Conferência de Documentação Admissional"): "Conferência de Documentação",
    chave("TCE Solicitado – CIEE"): "Solicitação de TCE",
    chave("Aguardando TCE Assinado"): "TCE em assinaturas",
})

# Recrutadoras: a mesma pessoa aparece grafada de várias formas na coluna S.
ALIAS_REC = {
    chave("Laura"): "Laura",
    chave("Davi"): "Lara Brandão",
    chave("Davi"): "Lara Brandão",
    chave("Ellén Davi"): "Lara Brandão",
    chave("N/A"): "",
    chave("NA"): "",
}

# Clientes: a mesma conta aparece grafada de formas diferentes na planilha e o
# painel a contava duas vezes — "FABRIKAM" com 20 vagas e "Fabrikam" com 5.
ALIAS_CLI = {
    chave("FABRIKAM"): "Fabrikam",
}

# Complexidade: a planilha tem "Baixo" solto entre os "Baixa".
ALIAS_CX = {"alta": "Alta", "alto": "Alta", "media": "Média", "medio": "Média",
            "baixa": "Baixa", "baixo": "Baixa"}
PESO_CX = {"Alta": 3, "Média": 2, "Baixa": 1}

# ⚠️ O VALOR DA CRITICIDADE QUE ABRE A TABELA "VAGAS CRÍTICAS" mora numa
# constante dos DOIS lados — aqui e em `CRIT_ALTA` no `drh/rampa.js` —, como o
# `FUNIL_CARA_GOL`. Se o DRH trocar a grafia na coluna Q, o relatório grita em
# vez de a tabela esvaziar em silêncio. A comparação dos dois lados é por chave
# normalizada, nunca por igualdade de texto: "ALTA" e "Alta" são o mesmo valor,
# e a igualdade exata esvaziaria a tabela sem nada avisar.
CRIT_ALTA = "Alta"

# ⚠️ MAPA DE CORREÇÃO DA TECNOLOGIA, HOJE VAZIO, e ele vale a regra 3 de
# sempre: entrada aqui existe enquanto a ORIGEM está errada e vai ser
# consertada. Em 21/10/2026 a coluna T traz "Teste" (15) e "Testes" (18) — que
# parecem a mesma coisa e NÃO são juntadas por conta própria. O gerador nomeia
# o par no relatório; juntá-los é uma linha aqui, e a decisão é do DRH.
TEC_CORRIGIDO = {}

# Motivo da contratação: a planilha traz variantes de caixa e o nome da pessoa
# substituída colado no rótulo ("Substituição José Manuel ...").
def motivo_canonico(txt):
    k = chave(txt)
    if k.startswith("substituicao"):
        return "Substituição"
    if k.startswith("aumento de quadro"):
        return "Aumento de Quadro"
    if k.startswith("contratacao temporaria"):
        return "Contratação Temporária"
    return s(txt)

# Janela plausível do ciclo da rampa; fora disso é erro de digitação.
DATA_MIN, DATA_MAX = "2025-01-01", "2026-12-31"

# --------------------------------------------------- vocabulário desligamentos

DIMS = [
    "Desenvolvimento profissional",
    "Onboarding",
    "Comunicação no projeto",
    "Clima organizacional",
    "Fit com as atividades",
    "Infraestrutura e ferramentas",
    "Progressão de carreira",
    "Percepção do instituto",
    "Atuação dos comitês",
    "Canais de comunicação",
    "Relacionamento com a gerência",
    "Relacionamento com a liderança",
    "Acessibilidade da liderança",
    "Compatibilidade salarial",
    "Benefícios",
]
# coluna da planilha (sem acento, como está lá) na mesma ordem de DIMS
COLS_DIMS = [
    "DESENVOLVIMENTO PROFISSIONAL",
    "ONBOARDING",
    "COMUNICACAO NO PROJETO",
    "CLIMA ORGANIZACIONAL",
    "FIT COM AS ATIVIDADES",
    "INFRAESTRUTURA E FERRAMENTAS",
    "PROGRESSAO DE CARREIRA",
    "PERCEPCAO DO INSTITUTO",
    "ATUACAO DOS COMITES",
    "CANAIS DE COMUNICACAO",
    "RELACIONAMENTO COM A GERENCIA",
    "RELACIONAMENTO COM A LIDERANCA",
    "ACESSBILIDADE DA LIDERANCA",
    "COMPATIBILIDADE SALARIAL",
    "BENEFICIOS",
]
COD_NOTA = {"OTIMO": "O", "ÓTIMO": "O", "BOM": "B", "RUIM": "R"}

TEMAS = [
    "Liderança e feedback",
    "Comunicação e transparência",
    "Sobrecarga e saúde",
    "Clima e relações no time",
    "Carreira e aproveitamento",
    "Expectativa da vaga e fit",
    "Relação com o cliente",
    "Pós-desligamento",
    "Elogio e reconhecimento",
    "Outros",
]

MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho",
         "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
# a planilha grava o mês em caixa alta e sem acento; o painel usa "Marco"
ALIAS_MES = {chave(m): m for m in MESES}
ALIAS_MES[chave("MARCO")] = "Marco"
ALIAS_MES[chave("MARÇO")] = "Marco"

# valores da base de desligamento -> rótulo do painel
MAPA_CONTRATO = {"CLT": "CLT", "ESTAGIO": "Estágio", "ESTÁGIO": "Estágio"}
MAPA_TIPO = {
    "PEDIDO DE DEMISSAO": "Pedido de demissão",
    "PEDIDO DE DESLIGAMENTO": "Pedido de demissão",
    "DISPENSA SEM JUSTA CAUSA": "Dispensa sem justa causa",
    "DISPENSA COM JUSTA CAUSA": "Dispensa com justa causa",
    "TERMINO DE CONTRATO": "Término de contrato",
}
MAPA_MOTIVO = {
    "NAO INFORMADO": "Não informado",
    "BAIXA PERFORMANCE": "Baixa performance",
    "FALTA DE REALOCACAO": "Falta de realocação",
    "FINALIZACAO DE CONTRATO": "Finalização de contrato",
    "MOTIVOS PESSOAIS": "Motivos pessoais",
    "MUDANCA DE CIDADE": "Mudança de cidade",
    "MUDANCA DE ESTADO": "Mudança de estado",
    "MUDANCA DE PAIS": "Mudança de país",
    "PROPOSTA EM OUTRA EMPRESA": "Proposta em outra empresa",
    "REDUCAO DE CUSTO": "Redução de custo",
    "REESTRUTURACAO": "Reestruturação",
    "RETORNO AOS ESTUDOS": "Retorno aos estudos",
}
MAPA_ENTREV = {
    "LIVIA JARDIM": "Lívia Jardim", "HELENA": "Helena", "SAMUEL": "Samuel",
    "SAMUEL FABIANE": "Samuel", "LARA BRANDAO": "Lara Brandão",
    "DAVI": "Lara Brandão", "MURILO": "Murilo", "CLARA": "Clara",
    "RENAN": "Renan", "LAURA": "Laura", "LAURA": "Laura",
    "IGOR": "Igor",
}
MAPA_SIMNAO = {"SIM": "Sim", "NAO": "Não", "NÃO": "Não", "PENDENTE": "Pendente"}
MAPA_RETORNO = {"ALTA": "Alta", "MEDIA": "Média", "MÉDIA": "Média", "BAIXA": "Baixa"}
# "não se aplica" / "não informado" viram vazio em todos esses campos
VAZIO = {"", "NA", "N/A", "NAO SE APLICA", "NÃO SE APLICA", "NAO INFORMADO",
         "NÃO INFORMADO", "NONE"}
# comentário sem conteúdo. Casamento por PREFIXO além do exato: a base traz
# variações como "Não há comentários relevantes", que passavam pelo conjunto e
# entravam na aba como depoimento — uma citação dizendo que não há citação.
COMENT_VAZIO = {"nao ha comentarios", "nao ha comentario", "nao se aplica",
                "nao informado", "na", "n a"}
COMENT_VAZIO_PREF = ("nao ha comentario", "nao ha nada", "sem comentario",
                     "nada a declarar", "nada a acrescentar", "nao se aplica")


def coment_vazio(t):
    k = chave(t)
    return k in COMENT_VAZIO or k.startswith(COMENT_VAZIO_PREF)

# funções: minúsculas que ficam minúsculas no title-case do painel
MINUSCULAS = {"de", "da", "do", "das", "dos", "e", "em", "com", "a", "o", "para"}
ACENTOS_FUNCAO = {}  # preenchido a partir do JSON anterior

# ── SKILL TECNICA ──────────────────────────────────────────────────────────
# A coluna existe desde sempre e ninguém lia. É o que responde "que competência
# a unidade está perdendo": EMBARCADO, PYTHON, ANDROID, WEB…
#
# Só a GRAFIA é corrigida aqui — o mesmo que o gen_fat faz com nome de cliente e
# o gen_nn com nome de épico. Agrupar famílias (juntar TESTES MANUAIS com TESTES
# AUTOMATIZADOS, ou QA com TESTES) seria criar uma classificação que a planilha
# não carrega, e isso é decisão do Fábio, não do código (regra 3). Enquanto ele
# não decidir, cada grafia é uma barra, e o painel diz quantos vieram sem skill.
SKILL_GRAFIA = {
    "PYHTON": "Python",
    "PYTHON": "Python",
    "EMBARCADO": "Embarcado",
    "EMBARCADOS": "Embarcado",
    "TESTES": "Testes",
    "TESTES MANUAIS": "Testes manuais",
    "TESTES AUTOMATIZADOS": "Testes automatizados",
    "TESTES MANUAIS E AUTOMATIZADOS": "Testes manuais e automatizados",
    "TESTES DE SOFTWARE": "Testes de software",
    "QA": "QA",
    "WEB": "Web",
    "ANDROID": "Android",
    "FULLSTACK": "Fullstack",
    "JAVA": "Java",
    "DADOS": "Dados",
    "DESIGN": "Design",
    "AUTOMACAO": "Automação",
    "INTEGRACAO": "Integração",
    "TELECOM": "Telecom",
    "REGULATORIO": "Regulatório",
    "SEGURANCA DO TRABALLHO": "Segurança do trabalho",   # typo na origem
    "SEGURANCA DO TRABALHO": "Segurança do trabalho",
    "DESENVOLVIMENTO MOBILE": "Desenvolvimento mobile",
    "DESENVOLVIMENTO": "Desenvolvimento",
    "PROJETOS": "Projetos",
    "PROCESSOS": "Processos",
    "TI": "TI",
}
# o que está na coluna mas não é competência nenhuma
SKILL_VAZIA = {"", "NAO INFORMADO", "NÃO INFORMADO", "NAO SE APLICA",
               "NÃO SE APLICA", "TERMINO DE CONTRATO", "TÉRMINO DE CONTRATO",
               "BASICO", "BÁSICO", "-", "N/A"}


def skill_tecnica(valor):
    up = s(valor).upper().strip()
    if up in SKILL_VAZIA:
        return None
    return SKILL_GRAFIA.get(up, titulo(s(valor)))


def titulo(txt):
    """Title-case no estilo do painel (preposições em minúscula, siglas mantidas)."""
    palavras = txt.split()
    out = []
    for i, p in enumerate(palavras):
        low = p.lower()
        if len(p) <= 3 and p.isupper() and low not in MINUSCULAS:
            out.append(p)          # sigla: CLT, DCM, PCD...
        elif i and low in MINUSCULAS:
            out.append(low)
        else:
            out.append(low[:1].upper() + low[1:])
    return " ".join(out)


def mapear(valor, mapa, fallback=titulo):
    """Rótulo da planilha -> rótulo do painel. O mapa tem prioridade sobre a
    lista de vazios: 'NAO INFORMADO' é categoria real em MOTIVO e vazio em RISK."""
    v = s(valor)
    up = v.upper()
    if up in mapa:
        return mapa[up]
    if up in VAZIO:
        return ""
    if v in mapa.values():
        return v
    return fallback(v) if fallback else v


# ---------------------------------------------------------------- bloco vagas


def parse_status_ps(bruto):
    """'Out Entrevista Técnica' -> ('Out', 'Entrevista Técnica', 5).

    Devolve (desfecho, etapa canônica, ordem no funil). ordem = -1 para os
    desfechos que não ficam na régua (declínio, movido, sem status)."""
    txt = s(bruto)
    k = chave(txt)
    k = re.sub(r"\s+recomendado$", "", k)
    if not k:
        return "Sem status", "", -1
    if k == "in":
        return "IN", "IN", 20
    if k.startswith("declinio"):
        return "Declínio", "Declínio do processo", -1
    if k.startswith("movido"):
        return "Movido", "Movido para outra vaga", -1
    desfecho = "Ativo"
    if k.startswith("on hold"):
        desfecho, k = "On hold", k[len("on hold"):].strip()
    elif k.startswith("out"):
        desfecho, k = "Out", k[len("out"):].strip()
    etapa = ALIAS_ETAPA.get(k)
    if etapa is None:
        return desfecho, txt, -1        # etapa desconhecida: preserva o texto
    return desfecho, etapa, ORDEM_ETAPA[etapa]


# cor -> desfecho, quando o texto não é mais específico
COR_DESFECHO = {"vermelha": "Out", "verde": "Aceito", "azul": "On hold", "branca": "Ativo"}
DIVERG_COR = Counter()      # cor x texto que não batem, para o relatório


def cand_de_linha(l):
    """Etapa pelo texto (nomeia onde parou); desfecho pela COR da linha.

    O texto ganha da cor só onde é mais específico do que ela: IN, Declínio do
    processo e Movido para outra vaga dizem algo que o vermelho não distingue.
    No resto, vale a cor — é o que o DRH de fato mantém, e em ~90 linhas o texto
    ficou sem o prefixo 'Out'/'On Hold' enquanto a cor estava certa."""
    txt, etapa, ordem = parse_status_ps(col(l, "Status Processo Seletivo"))
    nome = s(col(l, "Candidato"))
    cor = l.get("__cor__", "branca")
    if txt in ("IN", "Declínio", "Movido"):
        desfecho = txt
    elif not nome and txt == "Sem status":
        desfecho = "Sem candidato"      # linha de vaga ainda sem ninguém
    else:
        desfecho = COR_DESFECHO.get(cor, txt)
    if txt not in ("IN", "Declínio", "Movido", "Sem status") and desfecho != txt:
        DIVERG_COR[(cor, txt)] += 1
    return {
        "nome": nome,
        "rec": ALIAS_REC.get(chave(col(l, "Recrutadora do candidato")),
                             s(col(l, "Recrutadora do candidato"))),
        "origem": s(col(l, "Origem Contratação")),
        "fonte": s(col(l, "Fonte de Captação")),
        "desfecho": desfecho,
        "cor": cor,
        "txt": txt,
        "etapa": etapa,
        "ordem": ordem,
        "data": data_iso(col(l, "Data Status Processo Seletivo")),
        "feedback": s(col(l, "Feedback Candidato")),
        "obs": s(col(l, "Comentários")),
    }


def quant(l):
    v = col(l, "Quant.")
    try:
        return int(float(s(v) or 0))
    except ValueError:
        return 0


# ── O que é REQUISIÇÃO, e portanto o que separa vaga aberta de antecipação ────
# Definição do Fábio (25/09/2026): tem requisição a célula com o número; não tem
# requisição é antecipação, "tendo qualquer outro valor ou nenhum valor".
#
# ⚠️ O formato descrito é `xxxxx-xxxxxxxx` (5 e 8), mas a origem também escreve
# com 7 casas depois do hífen — na extração de 24/09/2026 eram 6 linhas, com
# `40033-9064444` e parentes. Elas têm requisição de verdade, e o Fábio decidiu
# que valem como vaga aberta: o tamanho é variação da origem, não significado.
# Por isso o teste é "número-hífen-número", e não o gabarito exato. O gerador
# imprime toda grafia que fuja do 5-8 para a variação não passar calada.
REQ_NUM = re.compile(r"\d+-\d+")
REQ_PADRAO = re.compile(r"\d{5}-\d{8}")


def tem_requisicao(v):
    return bool(REQ_NUM.fullmatch(s(v)))


# ── VAGAS SENDO TRABALHADAS ──────────────────────────────────────────────────
# Definição do Fábio, 25/09/2026. Ela substituiu a leitura pelo Status Gupy:
#
#     Quant. (B) = 1  ·  coluna Rampa (C) com preenchimento BRANCO
#         →  VAGA SENDO TRABALHADA
#
#     dentro delas, pela Requisição (M):
#         com número     →  VAGA ABERTA
#         sem número     →  ANTECIPAÇÃO
#
# ⚠️ QUEM DIZ SE A VAGA ESTÁ VIVA É A COR, NÃO O STATUS. A primeira versão desta
# regra (também de 25/09/2026) usava "Status Processo Seletivo ≠ IN" no lugar da
# cor, e varria para dentro 33 requisições que a Gupy já tinha cancelado,
# congelado ou encerrado — 25 delas de meses passados. Dava 96 abertas + 24
# antecipações; pela cor dá 73 + 23, e são 96 sendo trabalhadas ao todo.
# O DRH pinta a coluna de verde quando a vaga sai do radar, e é esse o gesto que
# a planilha registra. Status não diz isso; cor diz.
GUPY_FORA_DO_RECRUTAMENTO = {"Cancelada", "Congelada", "Reprovada", "Encerrada"}
STATUS_DESCONHECIDO = Counter()
# linha branca cujo Status Processo Seletivo é IN: pela cor está sendo
# trabalhada, pelo status já foi preenchida. Não escolhemos em silêncio — vale a
# cor (é ela a definição) e o número aparece no relatório (regra 4).
BRANCA_COM_IN = Counter()
# ⚠️ FUNIL=CONTRATADO SEM "IN" AINDA LANÇADO (25/11/2026, Fábio: "para avaliar
# o status da vaga, avalie a coluna C"). Achado num caso real: Northwind req
# 40033-11584346 tem a Rampa fora do branco (não trabalhada) e candidato em
# "Exame Admissional" com desfecho "Aceito" — ainda não "IN" — mas o Funil
# (coluna C) já diz "Contratado". Pela cor+IN isso caía em "Encerrada" (o
# balde de "saiu do radar sem ninguém"), contando 10 contratações para
# Northwind/CLT/nov-dez-jan em vez das 11 que a planilha mostra.
# O Funil é o julgamento do DRH sobre o estado da vaga; o "IN" é um evento
# administrativo que é lançado DEPOIS, e o atraso entre os dois não pode
# fazer uma vaga praticamente fechada contar como perdida. Contado no
# relatório, nunca em silêncio — é o mesmo tratamento do `BRANCA_COM_IN` ao
# lado.
FUNIL_CONTRATADO_SEM_IN = Counter()


def monta_vaga(req, linhas, ante):
    p = linhas[0]
    cands = [cand_de_linha(l) for l in linhas]
    ins = [c for c in cands if c["desfecho"] == "IN"]
    # "aceito" (linha verde sem IN ainda) também é candidato vivo: está
    # aprovado e em admissão
    vivos = sum(1 for c in cands if c["desfecho"] in ("Ativo", "On hold", "Aceito"))
    gupy = s(col(p, "Status Gupy"))
    # lido aqui (e não só mais abaixo) porque o próprio cálculo da situação
    # precisa dele — ver `FUNIL_CONTRATADO_SEM_IN` logo abaixo
    funil = s(col_contem(p, "funil", "funil"))
    # ⚠️ A situação sai da COR da coluna Rampa na linha da vaga (a de Quant.=1) —
    # regra do Fábio, 25/09/2026. Branca = sendo trabalhada; dentro dela, a
    # Requisição separa vaga aberta de antecipação. O que não está branca já saiu
    # do radar: fechada se alguém foi contratado, encerrada se não.
    trabalhada = p.get("__rampa__", "branco") in TRABALHADA
    if trabalhada:
        sit = "Antecipada" if ante else "Em andamento"
        if ins or s(col(p, "Status Processo Seletivo")).upper() == "IN":
            BRANCA_COM_IN[sit] += 1
    elif ins:
        sit = "Fechada"
    elif funil == "Contratado":
        sit = "Fechada"
        FUNIL_CONTRATADO_SEM_IN[req] += 1
    else:
        sit = "Encerrada"
    if gupy in GUPY_FORA_DO_RECRUTAMENTO and trabalhada:
        # não muda a classificação — só alimenta a conta que o relatório imprime
        STATUS_DESCONHECIDO[gupy] += 1
    fechou = ins[0]["data"] if ins else None
    receb = data_iso(col(p, "Data de Recebimento da Vaga - Gupy",
                         "Data de Recebimento da Vaga"))
    dias = None
    if fechou and receb:
        d = (dt.date.fromisoformat(fechou) - dt.date.fromisoformat(receb)).days
        dias = d if d >= 0 else None
    cx_bruto = s(col(p, "Complexidade"))
    cx = ALIAS_CX.get(chave(cx_bruto), cx_bruto)
    return {
        "req": req,
        "cli": ALIAS_CLI.get(chave(col(p, "Cliente")), s(col(p, "Cliente"))),
        "rampa": s(col(p, "Rampa")),
        "mes": s(col(p, "Mês")),
        "mod": s(col(p, "Modalidade de Contratação")),
        "dep": s(col(p, "Departamento")),
        # ⚠️ "Projeto" virou "Projeto - AX" na versão das 16:01 de 07/10/2026, no
        # mesmo dia em que a planilha já tinha trocado outras duas colunas. Por
        # rótulo exato isto quebrava a cada sufixo novo; por termo contido
        # sobrevive ao "- AX" e ao que vier depois dele.
        "proj": s(col_contem(p, "proj", "projeto")),
        "gestor": s(col(p, "Gestor")),
        "vaga": s(col(p, "Vaga")),
        "sen": s(col(p, "Senioridade")),
        "motivo": motivo_canonico(col(p, "Motivo da Contratação")),
        "replace": s(col(p, "Nome do colaborador (Replace)")),
        "cx": cx,
        "peso": PESO_CX.get(cx, 0),
        "gupy": gupy,
        "resp": ALIAS_REC.get(chave(col(p, "Responsável pela vaga")),
                              s(col(p, "Responsável pela vaga"))),
        "receb": receb,
        # O MÊS ORÇADO para a vaga fechar — um só campo, duas colunas possíveis.
        # Hoje é a coluna A, "Mês de Fechamento Planejamento"; até 06/10/2026 era
        # a coluna T, "Previsão Fechamento (Conforme Orçamento)", que o DRH
        # removeu da planilha. Aceitar as duas é o que mantém o painel de pé
        # quando um arquivo antigo volta a ser lido.
        #
        # ⚠️ São TRÊS colunas de mês na rampa, e confundi-las troca plano por
        # realizado: A = planejado (esta), B = "Mês de Fechamento" (quando de
        # fato fechou), E = "Mês" (o mês da rampa, que vira o filtro). A e B
        # casam "mes" e "fechamento"; o que separa é o radical "planejad".
        #
        # ⚠️ "PLANEJAMENTO" VIROU "PLANEJADO" EM 08/10/2026 — a terceira
        # renomeação desta mesma coluna em cinco dias. O radical `planejad`
        # cobre as duas (e "planejada", se vier), em vez de exigir a palavra
        # inteira. Foi o `sem=` do `mesOut` que tornou isto caro: ele excluía
        # "planejamento", então "Mês de Fechamento Planejado" NÃO era excluído e
        # a coluna A passou a atender ao pedido da B, que vem depois. O outlook
        # saiu idêntico ao planejado, e o único sintoma visível foi a tabela
        # "Vagas planejadas" desaparecer — o número errado não avisou nada.
        "plan": data_iso(col_alt(p, "plan",
                                 ("mes", "fechamento", "planejad"),
                                 ("previs", "orcamento"))),
        # coluna B, "Mês de Fechamento": o OUTLOOK — quando o DRH espera hoje
        # que a vaga feche. É a coluna A revista pelo andamento do processo, e a
        # diferença entre as duas é o remanejamento: em 06/10/2026, 17 vagas
        # saíram de out/26 para nov/26 e 2 anteciparam de nov para out.
        # ⚠️ "Mês de Fechamento" está CONTIDO no nome da coluna A, qualquer que
        # seja o sufixo dela: sem o `sem=`, o casamento traria a A, que vem
        # antes — e o outlook sairia igual ao planejado, sem nada avisar.
        # O `sem=` leva o RADICAL, não a palavra: com "planejamento" ele parou
        # de excluir no dia em que a coluna virou "Planejado" (08/10/2026).
        "mesOut": data_iso(col_contem(p, "mesOut", "mes", "fechamento",
                                      sem=("planejad", "previs", "orcamento"))),
        # coluna C, "Funil": em que altura do funil o DRH põe a vaga. Quatro
        # valores em 07/10/2026 — Contratado (219), Em Etapa Inicial (51),
        # Em Processo (19) e Prováveis Fechamentos (17). É esta última que o
        # painel chama de "na cara do gol", por definição do Fábio.
        # ⚠️ O VALOR VAI CRU, sem mapa nem tradução: quem classifica é o DRH
        # (regra 3). Se eles criarem um quinto valor, ele chega ao painel
        # inteiro em vez de virar "outros" calado.
        # (já lido em `funil`, no começo da função — reaproveitado aqui para
        # não haver uma segunda leitura da mesma coluna)
        "funil": funil,
        # coluna Q, "Criticidade da Vaga": Baixa 55 · Alta 18 · Média 8 · vazio
        # 247 (21/10/2026). Alimenta a tabela "Vagas críticas" da subaba Vagas,
        # que mostra só as `Alta`.
        # ⚠️ NÃO É A COMPLEXIDADE (coluna P, em `cx`). São duas colunas vizinhas
        # com nomes parecidos e perguntas diferentes: complexidade é o quanto a
        # posição é difícil de preencher, criticidade é o quanto doi não
        # preenchê-la. O valor vai CRU, como o do funil — quem classifica é o
        # DRH (regra 3), e valor novo chega à tela em vez de virar "outros".
        "crit": s(col_contem(p, "crit", "criticidade")),
        # coluna T, "Principal Tecnologia": 23 valores distintos e 122 vazios
        # em 21/10/2026. Vira a nuvem de tecnologias da subaba Vagas.
        # ⚠️ Esta coluna T NÃO é a antiga "Previsão Fechamento (Conforme
        # Orçamento)", que ocupava a mesma letra até 06/10/2026 e some do
        # arquivo desde então. Posição não identifica coluna nesta planilha
        # (regra 1) — quem acha é o rótulo.
        "tec": TEC_CORRIGIDO.get(chave(col_contem(p, "tec", "principal",
                                                  "tecnologia")),
                                 s(col_contem(p, "tec", "principal",
                                              "tecnologia"))),
        # coluna X na LINHA DA VAGA: Externo 159 · Interno 135 · vazio 21 · N/A 6
        # (08/10/2026). O mesmo rótulo já era lido por CANDIDATO em
        # `cand_de_linha`; aqui é a leitura da vaga, e são coisas diferentes —
        # a do candidato diz de onde veio quem se inscreveu, esta diz como a
        # vaga foi aberta. Alimenta os cartões "interno" e "externo" do
        # planejado, a pedido do Fábio.
        "fonte": s(col(p, "Fonte de Captação")),
        "dataGupy": data_iso(col(p, "Data Status Gupy")),
        "pos": sum(quant(l) for l in linhas),
        "sit": sit,
        "fechouEm": fechou,
        "recFechou": ins[0]["rec"] if ins else "",
        "dias": dias,
        "vivos": vivos,
        "maxEtapa": max([c["ordem"] for c in cands] + [-1]),
        "cands": cands,
        "ante": ante,
    }


def bloco_vagas(caminho):
    # `read_only` para os VALORES; as cores vêm do XML, pelo `cores_xlsx` — ver
    # a nota em `ler_aba`. Era aqui que a atualização inteira parava por mais de
    # uma hora.
    wb = openpyxl.load_workbook(caminho, read_only=True, data_only=True)
    _, ger = ler_aba(wb, ABA_GERAL, caminho)
    _, ant = ler_aba(wb, ABA_ANTE, caminho)
    wb.close()

    # ── RAMPA GERAL ────────────────────────────────────────────────────────
    # ⚠️ QUEM SEPARA UMA VAGA DA OUTRA É A COLUNA `Quant.`, NÃO A REQUISIÇÃO.
    # A planilha é uma matriz: a linha da vaga traz Quant.=1 e as linhas de
    # baixo, com Quant.=0, são os candidatos daquela vaga. O DRH conta as vagas
    # do mês filtrando Quant.=1 — é essa a definição, e é dela que saem os
    # números que o DRH confere.
    #
    # Agrupar por requisição (como se fazia até 17/09/2026) parece equivalente e
    # não é: requisição se repete entre vagas diferentes. Em 17/09 isso fundia
    # 293 vagas em 281, e o pior caso era a antecipação — as 13 vagas com
    # "Pendente de Abertura" na requisição viravam UMA. Foi o que o DRH viu:
    # FABRIKAM em outubro dava 22 no painel contra 26 na planilha.
    #
    # Linha sem Quant.=1 antes dela é órfã: entra como vaga própria em vez de
    # sumir, e o relatório avisa (regra 4).
    ger = [l for l in ger if s(col(l, "Requisição")) or quant(l) == 1
           or s(col(l, "Candidato"))]
    grupos, orfas = [], 0
    for l in ger:
        if quant(l) == 1 or not grupos:
            if quant(l) != 1:
                orfas += 1
            grupos.append([l])
        else:
            grupos[-1].append(l)

    # Antecipação é a vaga SEM número de requisição — necessidade já acordada com
    # o cliente, mas ainda sem requisição na Gupy. Até 25/09/2026 o teste era a
    # palavra "pendente" no texto; agora é a ausência do número, que é o que o
    # Fábio definiu e o que não depende de como a origem escreve o texto.
    def eh_ante(linhas):
        return not tem_requisicao(col(linhas[0], "Requisição"))

    # grafias de requisição que contam como número mas fogem do gabarito 5-8 que
    # o Fábio descreveu. Não mudam a classificação; ficam à vista para a variação
    # da origem não passar calada (regra 4).
    req_fora = sorted({s(col(g[0], "Requisição")) for g in grupos
                       if tem_requisicao(col(g[0], "Requisição"))
                       and not REQ_PADRAO.fullmatch(s(col(g[0], "Requisição")))})

    vagas = []
    for i, ls in enumerate(grupos, 1):
        req = s(col(ls[0], "Requisição"))
        a = eh_ante(ls)
        # sem requisição de verdade, a vaga precisa de uma chave própria para a
        # ficha e a tabela não colapsarem várias numa só
        vagas.append(monta_vaga(req if req and not a else "ANTG-%03d" % i, ls, a))

    # ── ANTECIPAÇÃO DE RAMPA (aba separada) ────────────────────────────────
    # Registro mais antigo da mesma coisa: em 17/09/2026 esta aba tinha 9 vagas,
    # todas de setembro, e as de outubro já estavam na GERAL como "Pendente".
    # Zero sobreposição entre as duas, então somam — mas se o DRH voltar a
    # escrever nos dois lugares no mesmo mês, isso vira contagem dobrada. O
    # relatório imprime os dois números para que a divergência apareça.
    dados_ant = []
    for l in ant:
        if not s(col(l, "Cliente")) or not s(col(l, "Candidato")):
            break
        dados_ant.append(l)
    # Aqui vale a MESMA regra da GERAL: Quant.=1 abre uma vaga, Quant.=0 são os
    # candidatos dela. Agrupar por (cliente, vaga, senioridade), como se fazia
    # até 17/09/2026, funde vagas iguais e distintas: a Fabrikam tinha três
    # "Visão Computacional/ML" abertas, e as três viravam uma.
    gant = []
    for l in dados_ant:
        if quant(l) == 1 or not gant:
            gant.append([l])
        else:
            gant[-1].append(l)
    # ⚠️ ELA NÃO ENTRA MAIS NA CONTAGEM. Decisão do Fábio (25/09/2026): a
    # definição de vaga aberta e de antecipação é sobre as colunas M/Y/B da
    # RAMPA GERAL, e só dela. A aba continua sendo LIDA e o número que ela traria
    # é impresso no relatório e guardado em `meta` — some da conta, não da vista.
    # Se um dia o DRH voltar a alimentar só esta aba, o número aparece ali e
    # denuncia que a contagem passou a ignorar vaga de verdade.
    ant_aba_criterio = sum(
        1 for ls in gant
        if quant(ls[0]) == 1
        and s(col(ls[0], "Status Processo Seletivo")).upper() != "IN")

    ger_vagas = [v for v in vagas if not v["ante"]]
    ant_vagas = [v for v in vagas if v["ante"]]
    # a antecipação mora em dois lugares; saber quanto vem de cada um é o que
    # denuncia dupla contagem se o DRH passar a escrever nos dois no mesmo mês
    ant_na_geral = sum(1 for g in grupos if eh_ante(g))
    ant_na_aba = 0   # a aba separada deixou de entrar (ver acima)

    nomes = {s(col(l, "Candidato")) for l in ger}
    nomes.discard("")

    fechadas = [v for v in ger_vagas if v["sit"] == "Fechada"]
    ins = [c for v in ger_vagas for c in v["cands"] if c["desfecho"] == "IN"]

    datas = []
    for v in ger_vagas:
        for k in ("receb", "dataGupy", "fechouEm"):
            if v[k]:
                datas.append(v[k])
        for c in v["cands"]:
            if c["data"]:
                datas.append(c["data"])

    meta = {
        "arquivo": os.path.basename(caminho),
        "abas": "%s · %s" % (ABA_GERAL, ABA_ANTE),
        "dataBase": data_arquivo(caminho),
        "horaBase": hora_arquivo(caminho),
        "datasImplausiveis": sum(1 for d in datas if d < DATA_MIN or d > DATA_MAX),
        "linhas": len(ger),
        "vagas": len(ger_vagas),
        "posicoes": sum(v["pos"] for v in ger_vagas),
        "candidatos": len(nomes),
        # ⚠️ sobre TODAS as vagas, não só as com requisição: as três situações
        # somam o total e o total é o número de linhas com Quant.=1 na planilha
        # (308 em 24/09/2026). Contado só sobre `ger_vagas`, faltaria a
        # antecipação que já foi preenchida — ela é Fechada, e some das duas
        # contas se cada uma olhar só o seu lado.
        "situacoes": {k: sum(1 for v in vagas if v["sit"] == k)
                      for k in ("Fechada", "Em andamento", "Antecipada", "Encerrada")},
        # o critério, escrito, para o painel poder dizer de onde vem o número
        "criterio": "Quant.=1 · coluna Rampa em branco · Requisição com número",
        # ⚠️ o rótulo que a coluna de previsão tem HOJE, e as colunas que não
        # foram achadas. O painel imprime o rótulo em vez de repeti-lo à mão, e
        # uma coluna faltando vira aviso no relatório — nunca coluna de nulos.
        "rotulos": dict(ROTULOS_ACHADOS),
        "colunasFaltando": list(COLUNAS_FALTANDO),
        "brancaComIn": dict(BRANCA_COM_IN),
        "funilContratadoSemIn": dict(FUNIL_CONTRATADO_SEM_IN),
        # só o que importa: linhas DE VAGA (Quant.=1) sem preenchimento na Rampa
        "semPreenchimento": sum(1 for g in grupos
                                if g[0].get("__rampa__") == "sem preenchimento"),
        # a conta que explica a diferença para quem lembra do número por Status Gupy
        "foraDoRecrutamento": dict(STATUS_DESCONHECIDO),
        "reqForaDoPadrao": req_fora,
        "antAbaIgnorada": ant_aba_criterio,
        "desfechos": dict(Counter(c["desfecho"] for v in ger_vagas for c in v["cands"])),
        "divergCor": sum(DIVERG_COR.values()),
        # antecipação é quem ATENDE aos três critérios — a que já foi preenchida
        # deixou de ser antecipação e conta como fechada (regra de 25/09/2026)
        "antVagas": sum(1 for v in ant_vagas if v["sit"] == "Antecipada"),
        "antPos": sum(v["pos"] for v in ant_vagas if v["sit"] == "Antecipada"),
        "antPreenchidas": sum(1 for v in ant_vagas if v["sit"] != "Antecipada"),
        "antLinhas": len(dados_ant),
        "antNaGeral": ant_na_geral,
        "antNaAba": ant_na_aba,
        "orfas": orfas,
        "semData": sum(1 for v in fechadas if v["dias"] is None),
        "semFonte": sum(1 for c in ins if not c["fonte"] or c["fonte"] == "N/A"),
        # quantas vagas o orçamento planejou (coluna A preenchida) e em que
        # meses. Vai para o rodapé do bloco "Planejado por projeto": sem este
        # número o painel mostraria um plano parcial com cara de plano inteiro.
        "comPlano": sum(1 for v in vagas if v.get("plan")),
        "mesesPlano": sorted({v["plan"][:7] for v in vagas if v.get("plan")}),
        "comOut": sum(1 for v in vagas if v.get("mesOut")),
        # o que a coluna Funil traz, contado. Vai para o relatório: valor novo
        # que o DRH inventar aparece aqui antes de alguém reparar na tela.
        "funil": dict(Counter(v.get("funil") or "(vazio)" for v in vagas)),
        # o mesmo para a criticidade (Q) e a principal tecnologia (T). ⚠️ Eles
        # existem no relatório pelo motivo de sempre: valor novo que o DRH
        # invente aparece aqui ANTES de alguém reparar na tela.
        "crit": dict(Counter(v.get("crit") or "(vazio)" for v in vagas)),
        "tec": dict(Counter(v.get("tec") or "(vazio)" for v in vagas)),
        # quantas mudaram de mês entre o planejado (A) e o outlook (B): é o
        # remanejamento, e o painel conta com ele
        "remanejadas": sum(1 for v in vagas if v.get("plan") and v.get("mesOut")
                           and v["plan"][:7] != v["mesOut"][:7]),
        "etapas": ETAPAS,
    }
    return {"meta": meta, "vagas": vagas}


# ------------------------------------------------------- bloco desligamentos


# ⚠️ DEPOIMENTOS QUE SÃO DADO SENSÍVEL E A PLANILHA NÃO MARCOU (14/10/2026).
#
# Quem classifica é o DRH, pela coluna `DADOS SENSIVEIS` — e é assim que tem de
# continuar sendo. Mas estes três **nomeiam pessoas e descrevem a conduta
# delas**, e o painel é servido numa rede interna sem autenticação: enquanto a
# planilha não for corrigida, eles estariam abertos na tela de quem passasse.
# Marcar aqui é a diferença entre um texto atrás do botão de "mostrar os
# depoimentos sensíveis" e um texto na tela de quem abriu a subaba.
#
# ⚠️ ENTRADA AQUI TEM PRAZO DE VALIDADE, como todo mapa de correção deste
# projeto (regra 3): ela existe enquanto a origem está errada **e vai ser
# consertada**. O gerador imprime as que precisou aplicar, justamente para a
# lista encolher — no dia em que o DRH marcar `SIM`, a entrada sai daqui.
#
# A chave é o PREFIXO normalizado do comentário (minúsculo, sem acento, só
# letras e dígitos). Prefixo, e não o texto inteiro, porque uma vírgula ou um
# ajuste de redação na planilha não pode fazer a proteção deixar de valer em
# silêncio — e é curto o bastante para caber aqui sem reproduzir o depoimento.
SIGILO_PREFIXO = 60
SIGILO_CORRIGIDO = set()  # (as entradas da versao interna nao fazem parte desta copia)


def bloco_desl(caminho, temas_por_coment):
    wb = openpyxl.load_workbook(caminho, read_only=True, data_only=True)
    _, linhas = ler_aba(wb, ABA_DESL)
    wb.close()
    linhas = [l for l in linhas
              if any(v not in (None, "") for k, v in l.items() if not k.startswith("__"))]

    regs = []
    sem_tema = []
    sigilo_local = []
    for i, l in enumerate(linhas):
        adm = col(l, "DATA ADMISSAO")
        dem = col(l, "DATA DEMISSAO")
        meses = None
        if isinstance(adm, dt.datetime) and isinstance(dem, dt.datetime):
            d = (dem - adm).days
            meses = round(d / 30.44, 1) if d >= 0 else None

        notas = [s(col(l, c)).upper() for c in COLS_DIMS]
        aplicado = any(n for n in notas)
        nt = "".join(COD_NOTA.get(n, "-") for n in notas)

        tipo = mapear(col(l, "TIPO DE DESLIGAMENTO"), MAPA_TIPO)
        bruto_coment = s(col(l, "COMENTARIOS RELEVANTES"))
        tem_coment = bool(bruto_coment) and not coment_vazio(bruto_coment)

        r = {
            "id": i,
            "ano": s(col(l, "ANO")),
            "mes": ALIAS_MES.get(chave(col(l, "MES")), titulo(s(col(l, "MES")))),
            "dem": data_iso(dem),
            "meses": meses,
            "funcao": funcao_titulo(s(col(l, "FUNCAO"))),
            "skill": skill_tecnica(col(l, "SKILL TECNICA")),
            "contrato": mapear(col(l, "TIPO DE CONTRATO"), MAPA_CONTRATO,
                               fallback=lambda v: v),
            "dep": s(col(l, "DEPARTAMENTO")).upper(),
            "entrev": mapear(col(l, "ENTREVISTADOR (A)"), MAPA_ENTREV),
            "tipo": tipo,
            "motivo": mapear(col(l, "MOTIVO DO DESLIGAMENTO"), MAPA_MOTIVO),
            "risk": mapear(col(l, "RISK"), MAPA_SIMNAO, fallback=None),
            "retorno": mapear(col(l, "POSSIBILIDADE DE RETORNO"), MAPA_RETORNO,
                              fallback=None),
            "readm": mapear(col(l, "READMISSIVEL"), MAPA_SIMNAO, fallback=None),
            # ── novos em 28/09/2026 ───────────────────────────────────────────
            # GESTOR DIRETO é o PL da pessoa: é dele a "Avaliação da Liderança".
            # Sai como a planilha escreve (caixa alta); quem exibe decide o
            # capitalize — reescrever nome de pessoa aqui é decidir pela origem.
            "gestor": s(col(l, "GESTOR DIRETO")),
            # empresa/destino de quem saiu; vazio quando a célula traz motivo
            # ou "não se aplica" (ver DESTINO_NAO_EMPRESA)
            # ⚠️ A ORIGEM CORRIGIU O PRÓPRIO ERRO DE DIGITAÇÃO, e o rótulo exato
        # quebrou (06/10/2026): o cabeçalho era "PROPOSTA EXTERNA: EMPRESTA DE
        # DESTINO" e virou "...EMPRESA DE DESTINO". Conserto de origem também
        # muda rótulo — por isso aqui é casamento por termos contidos, que
        # sobrevive aos dois jeitos de escrever (regra 1).
        "destino": destino_de(col_contem(l, "destino", "proposta", "destino")),
            # o valor que NÃO é empresa, guardado por linha: sem ele o painel
            # teria de contar pela base inteira e a nota do gráfico falaria de
            # 393 linhas embaixo de um gráfico que mostra 112
            "destinoObs": destino_obs(col_contem(l, "destino", "proposta", "destino")),
            # STATUS diz se a entrevista foi FEITA: "OK" é realizada, o resto
            # (EM AGENDAMENTO, PENDENTE) é pendente. Não confundir com
            # `aplicado`/`respondeu`, que falam do QUESTIONÁRIO.
            "status": s(col(l, "STATUS")).upper(),
            "respondeu": aplicado and set(nt) != {"-"},
            "aplicado": aplicado,
            "voluntario": tipo == "Pedido de demissão",
        }
        if aplicado:
            r["nt"] = nt
        if tem_coment:
            r["coment"] = bruto_coment
            t = temas_por_coment.get(chave(bruto_coment))
            if t:
                r["temas"] = list(t)
            else:
                r["temas"] = []
                sem_tema.append((i, bruto_coment[:70]))
        if s(col(l, "DADOS SENSIVEIS")).upper() == "SIM":
            r["sigiloso"] = True
        elif tem_coment and chave(bruto_coment)[:SIGILO_PREFIXO] in SIGILO_CORRIGIDO:
            r["sigiloso"] = True
            sigilo_local.append((i, bruto_coment[:70],
                                 chave(bruto_coment)[:SIGILO_PREFIXO]))
        regs.append(r)

    por_ano = Counter(r["ano"] for r in regs)
    meta = {
        "arquivo": os.path.basename(caminho),
        "aba": ABA_DESL,
        "dataBase": data_arquivo(caminho),
        "horaBase": hora_arquivo(caminho),
        "total": len(regs),
        "porAno": {k: por_ano[k] for k in sorted(por_ano)},
        "aplicados": sum(1 for r in regs if r["aplicado"]),
        "respondentes": sum(1 for r in regs if r["respondeu"]),
        "comComentario": sum(1 for r in regs if "coment" in r),
        "sigilosos": sum(1 for r in regs if r.get("sigiloso")),
        "semAno": sum(1 for r in regs if not r["ano"]),
        # o valor de STATUS que significa "entrevista realizada" mora aqui, para
        # o painel não ter a string "OK" escrita no meio do código
        "statusFeita": STATUS_FEITA,
        # o que a coluna de destino trouxe que NÃO é empresa — o painel imprime
        # isso embaixo do gráfico para a mistura da origem ficar à vista
        "destinoNaoEmpresa": {k: v for k, v in sorted(DESTINO_BRUTO.items())
                              if k in DESTINO_NAO_EMPRESA},
        "dims": DIMS,
        "temas": TEMAS,
    }
    meta["sigiloPorCorrecao"] = len(sigilo_local)
    return {"meta": meta, "regs": regs}, sem_tema, sigilo_local


def funcao_titulo(txt):
    """FUNCAO vem em caixa alta e sem acento; o painel guarda em Title Case.
    Quando a função já existia no JSON anterior, reaproveita a grafia de lá."""
    k = chave(txt)
    if k in ACENTOS_FUNCAO:
        return ACENTOS_FUNCAO[k]
    return titulo(txt)


# ------------------------------------------------------------------- preservar


def carregar_editorial(caminho):
    """Do JSON anterior: classificação de temas por depoimento e a grafia
    já revisada dos cargos. Nada disso é derivável das planilhas."""
    temas, funcoes = {}, {}
    if not os.path.exists(caminho):
        return temas, funcoes
    with open(caminho, encoding="utf-8") as f:
        d = json.load(f)
    for r in d.get("desl", {}).get("regs", []):
        if r.get("coment") and r.get("temas"):
            temas[chave(r["coment"])] = r["temas"]
        if r.get("funcao"):
            funcoes[chave(r["funcao"])] = r["funcao"]
    return temas, funcoes


# ------------------------------------------------------------------------ main


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fonte", required=True, help="pasta da semana")
    ap.add_argument("--saida", default=JSON_ANTERIOR)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    if not os.path.isdir(a.fonte):
        print("fonte ausente: %s" % a.fonte, file=sys.stderr)
        sys.exit(3)

    # a classificação editorial vem do JSON da semana passada — o próprio arquivo
    # que este run vai reescrever
    temas, funcoes = carregar_editorial(a.saida)
    ACENTOS_FUNCAO.update(funcoes)

    pr = os.path.join(a.fonte, _acha(a.fonte, PREF_RAMPA))
    pd_ = os.path.join(a.fonte, _acha(a.fonte, PREF_DESL))

    vagas = bloco_vagas(pr)
    desl, sem_tema, sigilo_local = bloco_desl(pd_, temas)
    saida = {"vagas": vagas, "desl": desl}

    m, dm = vagas["meta"], desl["meta"]
    for aba, bruto in CAB_REPARADO:
        print("  ⚠️ CABEÇALHO CONSERTADO na aba %r: a primeira coluna vinha como %r"
              " (um mês) e foi lida como \"Mês\". Peça ao DRH para devolver o"
              " rótulo — o reparo é rede de segurança, não solução." % (aba, bruto))
    print("VAGAS   arquivo=%s dataBase=%s" % (m["arquivo"], m["dataBase"]))
    print("  linhas=%d vagas=%d posicoes=%d candidatos=%d" %
          (m["linhas"], m["vagas"], m["posicoes"], m["candidatos"]))
    print("  situacoes=%s" % m["situacoes"])
    print("  desfechos=%s" % m["desfechos"])
    if DIVERG_COR:
        print("  cor x texto divergentes (vale a cor): %s"
              % {"%s/%s" % k: v for k, v in DIVERG_COR.most_common()})
    print("  criterio de vaga aberta: %s" % m["criterio"])
    print("  sendo trabalhadas (Rampa em branco PURO, sem tint): %d = %d abertas"
          " + %d antecipações"
          % (m["situacoes"]["Em andamento"] + m["situacoes"]["Antecipada"],
             m["situacoes"]["Em andamento"], m["situacoes"]["Antecipada"]))
    if m["semPreenchimento"]:
        print("  ⚠️ %d célula(s) da coluna Rampa SEM preenchimento — contadas como"
              " branco; no filtro do Excel elas são a amostra 'Sem preenchimento',"
              " que é outra" % m["semPreenchimento"])
    if m["brancaComIn"]:
        print("  ⚠️ %d vaga(s) com a Rampa em BRANCO mas Status IN — contadas como"
              " sendo trabalhadas, porque a cor é a definição: %s"
              % (sum(m["brancaComIn"].values()), m["brancaComIn"]))
    if m["funilContratadoSemIn"]:
        print("  ⚠️ %d vaga(s) com Funil=Contratado mas sem candidato \"IN\" lançado"
              " ainda — contadas como Fechada (o Funil decide, não o IN que vem"
              " depois): %s" % (len(m["funilContratadoSemIn"]), m["funilContratadoSemIn"]))
    if m["foraDoRecrutamento"]:
        fr = m["foraDoRecrutamento"]
        print("  ℹ️ das sendo trabalhadas, %d estão fora do recrutamento na Gupy e"
              " entram assim mesmo (a cor manda, não o status): %s"
              % (sum(fr.values()), fr))
    if m["reqForaDoPadrao"]:
        print("  ℹ️ requisição fora do gabarito 5-8, contada como vaga aberta: %s"
              % ", ".join(m["reqForaDoPadrao"][:8]))
    if m["antAbaIgnorada"]:
        print("  ⚠️ a aba ANTECIPAÇÃO DE RAMPA tem %d linha(s) nos critérios e NÃO"
              " entra na contagem (decisão de 25/09/2026)" % m["antAbaIgnorada"])
    print("  antVagas=%d antPos=%d antLinhas=%d  (todas da RAMPA GERAL, sem"
          " número de requisição)" % (m["antVagas"], m["antPos"], m["antLinhas"]))
    if m["orfas"]:
        print("  ⚠️ %d linha(s) sem uma vaga (Quant.=1) acima — contadas como vaga"
              " própria para não sumirem" % m["orfas"])
    print("  semData=%d semFonte=%d datasImplausiveis=%d" %
          (m["semData"], m["semFonte"], m["datasImplausiveis"]))
    # ⚠️ o rótulo da coluna de previsão muda (já mudou em 04/10/2026): imprimi-lo
    # é o que faz uma renomeação aparecer antes de virar uma coluna de nulos
    for k, rot in sorted(m.get("rotulos", {}).items()):
        print("  coluna '%s' lida de: %s" % (k, rot))
    if m.get("colunasFaltando"):
        print("  ⚠️ COLUNA NÃO ENCONTRADA na planilha: %s — o campo sai vazio em"
              " TODAS as linhas. Confira se o DRH renomeou o cabeçalho."
              % ", ".join(m["colunasFaltando"]))
    # ⚠️ A TRAVA QUE FALTAVA EM 08/10/2026. O `plan` e o `mesOut` casam por
    # termos contidos, e os dois cabeçalhos começam igual: quando a coluna A
    # virou "Mês de Fechamento Planejado", o pedido da B passou a ser atendido
    # pela A e o outlook saiu idêntico ao planejado — sem erro, sem aviso, e com
    # o remanejamento zerado. Dois campos lógicos apontando para o MESMO rótulo
    # é sempre defeito de leitura, nunca dado.
    _rot = m.get("rotulos") or {}
    if _rot.get("plan") and _rot.get("plan") == _rot.get("mesOut"):
        sys.exit("ERRO: 'plan' e 'mesOut' casaram com a MESMA coluna (%r). "
                 "A planilha renomeou um dos cabeçalhos e o casamento por termos "
                 "deixou de separá-los — o outlook sairia igual ao planejado."
                 % _rot["plan"])
    _ab = [v for v in vagas["vagas"] if v["sit"] in ("Em andamento", "Antecipada")]
    print("  mês planejado preenchido em %d de %d vagas abertas"
          % (sum(1 for v in _ab if v.get("plan")), len(_ab)))
    print("  planejado (coluna A) em %d de %d vagas · meses: %s"
          % (m["comPlano"], len(vagas["vagas"]),
             ", ".join(m["mesesPlano"]) or "nenhum"))
    print("  outlook (coluna B) em %d vagas · %d remanejada(s) entre os dois meses"
          % (m["comOut"], m["remanejadas"]))
    print("  funil (coluna C): %s" % ", ".join(
        "%s=%d" % (k, v) for k, v in sorted(m["funil"].items(), key=lambda x: -x[1])))
    if FUNIL_CARA_GOL not in m["funil"]:
        print("  ⚠️ NENHUMA vaga com Funil = %r — o cartão \"na cara do gol\" sai"
              " zerado. Confira se o DRH renomeou o valor na coluna C."
              % FUNIL_CARA_GOL)
    if not m["comPlano"]:
        print("  ⚠️ NENHUMA vaga com mês planejado — o bloco 'Planejado por"
              " projeto' sai vazio. Confira a coluna A da RAMPA GERAL.")
    print("  criticidade (coluna Q): %s" % ", ".join(
        "%s=%d" % (k, v) for k, v in sorted(m["crit"].items(), key=lambda x: -x[1])))
    if not any(chave(k) == chave(CRIT_ALTA) for k in m["crit"]):
        print("  ⚠️ NENHUMA vaga com Criticidade = %r — a tabela \"Vagas"
              " críticas\" sai vazia. Confira se o DRH renomeou o valor na"
              " coluna Q." % CRIT_ALTA)
    print("  principal tecnologia (coluna T): %d valores distintos · %s"
          % (len(m["tec"]), ", ".join(
              "%s=%d" % (k, v) for k, v in
              sorted(m["tec"].items(), key=lambda x: -x[1]))))
    # ⚠️ GRAFIAS QUE DIFEREM SÓ PELO PLURAL — "Teste" (15) e "Testes" (18) em
    # 21/10/2026. A nuvem as mostra SEPARADAS, como a planilha escreve: juntar
    # singular com plural é decidir classificação no lugar do DRH (regra 3), e
    # a chave da casa (sem acento, sem caixa, sem espaço) não as junta de
    # propósito. O relatório as nomeia para a decisão ser tomada, não adivinhada.
    _plural = {}
    for _k in m["tec"]:
        _plural.setdefault(chave(_k).rstrip("s"), []).append(_k)
    _pares = [sorted(v) for v in _plural.values() if len(v) > 1]
    if _pares:
        print("  ⚠️ tecnologias que diferem só pelo plural, e que saem como"
              " valores separados na nuvem: %s"
              % " · ".join(" / ".join(p) for p in _pares))
        print("     juntá-las é decisão do DRH — ou a planilha padroniza, ou"
              " entra uma linha em TEC_CORRIGIDO.")
    print("DESL    arquivo=%s dataBase=%s" % (dm["arquivo"], dm["dataBase"]))
    print("  total=%d porAno=%s" % (dm["total"], dm["porAno"]))
    if DESTINO_BRUTO:
        emp = {k: v for k, v in DESTINO_BRUTO.items() if k not in DESTINO_NAO_EMPRESA}
        print("  destino: %d valores de empresa · %s" % (len(emp), dict(sorted(emp.items()))))
        nao = {k: v for k, v in DESTINO_BRUTO.items() if k in DESTINO_NAO_EMPRESA}
        if nao:
            print("  ℹ️ na mesma coluna, valores que NÃO são empresa (ficam fora do"
                  " gráfico): %s" % dict(sorted(nao.items())))
    print("  aplicados=%d respondentes=%d comComentario=%d sigilosos=%d semAno=%d" %
          (dm["aplicados"], dm["respondentes"], dm["comComentario"],
           dm["sigilosos"], dm["semAno"]))
    if sem_tema:
        print("  AVISO: %d depoimento(s) sem classificação de tema herdada:" % len(sem_tema))
        for i, t in sem_tema:
            print("    id=%d %s" % (i, t))
    # ⚠️ A lista existe para ENCOLHER: cada linha aqui é um depoimento que o
    # painel está protegendo por conta própria porque a planilha não marcou.
    if sigilo_local:
        print("  ⚠️ %d depoimento(s) marcados como SENSÍVEIS por correção local —"
              " a coluna DADOS SENSIVEIS da planilha não os marca:" % len(sigilo_local))
        for i, t, _k in sigilo_local:
            print("    id=%d %s" % (i, t))
        print("    Peça ao DRH para marcar SIM nessas linhas; feito isso, a entrada"
              " sai do SIGILO_CORRIGIDO.")
    # ⚠️ entrada que não casa com ninguém é tão importante quanto a que casa:
    # ou o DRH já marcou (e ela deve sair daqui), ou o texto mudou e a proteção
    # deixou de valer EM SILÊNCIO — que é o pior dos dois.
    _aplicadas = {k for _, _, k in sigilo_local}
    _sobrando = [k for k in SIGILO_CORRIGIDO if k not in _aplicadas]
    if _sobrando:
        print("  ℹ️ %d entrada(s) do SIGILO_CORRIGIDO não casaram com nenhum"
              " depoimento (a planilha pode já ter marcado, ou o texto mudou):"
              % len(_sobrando))
        for k in sorted(_sobrando):
            print("    %s…" % k[:50])

    if a.dry_run:
        return
    with open(a.saida, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))
    print("gravado: %s (%d bytes)" % (a.saida, os.path.getsize(a.saida)))


if __name__ == "__main__":
    main()
