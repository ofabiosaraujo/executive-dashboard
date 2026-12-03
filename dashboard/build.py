#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build.py — monta o Dashboard_Executivo_Demo.html.

Só concatena: não lê planilha nenhuma e não calcula nada. Tudo que é dado vem
pronto de `dados/`, gravado pelos geradores; tudo que é código vem de `modelo/`.
Se um número está errado no dashboard, o erro está no gerador ou na fonte —
nunca aqui.

Caminhos são todos relativos a esta pasta, de propósito: o repositório roda no
servidor, na máquina do Fábio ou num container sem precisar de ajuste.

Uso:
    python3 build.py                       # grava ao lado, em saida/
    python3 build.py --saida "C:/.../Dashboard_Executivo_Demo.html"
"""

import argparse
import base64
import datetime as dt
import json
import pathlib
import re
import sys

RAIZ = pathlib.Path(__file__).resolve().parent
MODELO = RAIZ / "modelo"
DADOS = RAIZ / "dados"

# Blocos de dados: cada um mora em dados/, sozinho num arquivo que o gerador
# reescreve inteiro, e entra no lugar da sua marca dentro do modelo.
BLOCOS = [
    ("__FAT__", "fat.js", "faturamento e conversões"),
    ("__ALOC__", "aloc.js", "alocação por pessoa"),
    ("__PROJ__", "proj.js", "projetos do DOM"),
    ("__PROJ_NOTAS__", "proj_notas.js", "notas dos líderes e outlook do DOM"),
    ("__DRH__", "drh.js", "quadro de pessoal e destaques do DRH"),
    ("__DGR__", "dgr.js", "contratos do DGR"),
    ("__AIP__", "aip.js", "infraestrutura (AIP)"),
    ("__DTI__", "dti.js", "DTI"),
    ("__APC__", "apc.js", "APC"),
    ("__ACM__", "acm.js", "comunicação e marketing (ACM)"),
    ("__INFRA__", "infra.js", "contratos de infraestrutura (AIP/APC)"),
    ("__INFRA_OCUPACAO__", "infra_ocupacao.js", "ocupação de espaços (planilha direta)"),
    ("__INFRA_GSC__", "infra_gsc.js", "energia/manutenção (GSC — relatório mensal)"),
]

# ⚠️ O PLANEJAMENTO ESTRATÉGICO É DOIS JSON, e eles têm cadências diferentes:
# `pe.json` sai do `gen_pe.py`, que roda À MÃO porque a fonte é estática e mora
# fora da pasta da semana (o Fábio: "esse arquivo não sofrerá mais alterações");
# `pe_hist.json` sai do `gen_pe_hist.py`, que a rotina roda todo dia porque ele
# rederiva a série das pastas de semana. Separá-los é o que permite a execução
# andar sem ninguém tocar no plano.

# ═══ Painéis recortados ══════════════════════════════════════════════════════
# O `--so-aba drh` monta um HTML com UMA aba só, para o time do DRH (pedido do
# Fábio, 04/10/2026). O que o recorte precisa garantir é que os DADOS das outras
# abas NÃO entrem no arquivo — esconder a aba não serviria de nada, o dado
# continuaria a um "ver código-fonte" de distância.
#
# ⚠️ Isto é SEGMENTAÇÃO, NÃO CONTROLE DE ACESSO. O painel não tem autenticação:
# quem está na rede e souber o endereço do executivo continua vendo tudo. O
# recorte evita a exposição acidental, não a deliberada.
#
# ═══ De que DADO cada aba vive ══════════════════════════════════════════════
# ⚠️ ESTA TABELA É A ÚNICA COISA A MANTER quando nascer um bloco novo: o perfil
# lista ABAS, e as marcas saem daqui. Antes o perfil listava marcas direto, e
# com um perfil só isso passava; com cinco, a mesma marca estaria escrita em
# quatro lugares e bastaria esquecer um para um painel publicar a aba sem o
# dado dela — tela em branco, sem erro nenhum.
# `home` não tem dado próprio: ela é o sumário das outras.
TAB_DADOS = {
    "home":  set(),
    "fat":   {"__FAT__"},
    "nn":    {"__NN_DATA__"},
    # ⚠️ O DOM LÊ O `__RH_ALOC__` TAMBÉM, e não é engano: o bloco "Alocações
    # DOM" é a matriz do DRH recortada em `Departamento = DOM` — ele lê o `RHA`,
    # não o `ALOC` da própria aba (as duas extrações têm janelas diferentes).
    # Sem esta linha o perfil que tem DOM e não tem DRH publicaria a aba com a
    # matriz vazia, e sem erro nenhum.
    "dom":   {"__ALOC__", "__PROJ__", "__PROJ_NOTAS__", "__RH_ALOC__"},
    "drh":   {"__DRH__", "__RAMPA_DADOS__", "__RH_DEP__", "__RH_ALOC__"},
    "sga":   {"__SGA_DATA__"},
    # ⚠️ "proja" SAIU DA BARRA EM 04/11/2026 (pedido do Fábio) e a entrada fica:
    # nenhum perfil a declara hoje, então ela não faz nada — e é exatamente o
    # que a aba precisaria no dia em que voltar. Tirá-la obrigaria a redescobrir
    # a nota abaixo.
    # ⚠️ A aba "Projetos Incentivados" NÃO lê o `__PROJ__` do DOM, e os dois não
    # se substituem: aquele é o recorte editorializado de 7 projetos (gantt,
    # cliente, notas do líder) e este é a PEA inteira do grupo ATIVOS. Saem de
    # ARQUIVOS DIFERENTES do Prophix, de propósito — ver o fontes.json.
    "proja": {"__PROJ_ATIVOS__"},
    "apoio": {"__DGR__", "__AIP__", "__DTI__", "__APC__", "__ACM__"},
    "infra": {"__INFRA__", "__INFRA_OCUPACAO__", "__INFRA_GSC__"},
    "pe":    {"__PE__", "__PE_HIST__", "__PE_SLIDES__"},
}

# ═══ Perfis de acesso ════════════════════════════════════════════════════════
# A lista é a do Fábio (20/10/2026), e ela é por PESSOA; aqui ficam os recortes
# distintos que aquelas pessoas formam. Quem é de cada grupo não mora no
# painel — mora no Entra, e é o proxy que escolhe qual arquivo entregar.
#
# ⚠️ ISTO CONTINUA SENDO SEGMENTAÇÃO, E SÓ VIRA CONTROLE DE ACESSO COM O PROXY.
# O que o recorte garante é que o DADO das outras abas não entre no arquivo —
# e é justamente por isso que ele é a metade que importa: com um arquivo único
# e as abas escondidas por JavaScript, as entrevistas de desligamento do DRH
# estariam no navegador de toda a área comercial, a um "ver código-fonte" de
# distância. Esconder aba não restringe nada; não entregar o dado, sim.
#
# ⚠️ E O PAINEL NÃO TEM COMO SABER QUEM ESTÁ LOGADO. Ele é HTML estático: não há
# servidor de aplicação, não há sessão, e JavaScript de página não enxerga a
# identidade do Windows nem a do Entra. Quem sabe quem é a pessoa é o proxy que
# autentica, e é ele que escolhe o arquivo — um `map` do grupo para o nome do
# HTML. Sem essa peça, estes arquivos são recortes por endereço, não por pessoa.
#
# O perfil `total` não existe aqui de propósito: ele É o executivo inteiro, que
# o build monta sem `--so-aba`.
PERFIS = {
    "drh":           ["home", "drh"],
    "comercial":     ["home", "fat", "nn", "pe"],
    "comercial-dom": ["home", "fat", "nn", "dom", "pe"],
    "comercial-drh": ["home", "fat", "nn", "drh", "pe"],
    # ⚠️ ESTE É O ÚNICO PERFIL DE UMA ABA SÓ, E SEM `home` (05/11/2026, pedido
    # do Fábio: "gera um html só para a aba planejamento estratégico"). Com uma
    # aba a navegação some sozinha (`TABS.length < 2`) e o `show(TABS[0].id)`
    # acende o painel que ficou — o `on` do `pane-home` é removido junto com os
    # outros. Pôr `home` aqui daria uma barra de duas abas e um sumário que
    # oferece um cartão só: ruído para dizer o que a tela já é.
    "pe":            ["pe"],
}

# O que cada painel LEVA, derivado das abas. Tudo que não estiver aqui é
# esvaziado — e `entra()` continua sendo a única pergunta que o build faz.
ABA_LEVA = {k: set().union(*(TAB_DADOS[t] for t in v))
            for k, v in PERFIS.items()}


# ═══ Quem recebe qual painel ════════════════════════════════════════════════
# Cada role do serviço de identidade aponta para um perfil. A ORDEM É A
# PRECEDÊNCIA: uma pessoa pode ter duas roles, e vale a primeira que casar — a
# mais abrangente. `None` quer dizer "o painel inteiro", que é o build sem
# recorte. O `gravar_manifesto()` escreve esta tabela em `saida/paineis.json`,
# e é esse arquivo que o servidor lê para decidir o que entregar: não existe
# uma segunda tabela de perfis do lado do servidor para divergir desta.
#
# (Na versão interna havia aqui também a lista de membros de cada grupo; ela
# não faz parte desta versão pública.)
GRUPOS = [
    ("DASH-Total",         None),
    ("DASH-Comercial-DOM", "comercial-dom"),
    ("DASH-Comercial-DRH", "comercial-drh"),
    ("DASH-Comercial",     "comercial"),
    ("DASH-DRH",           "drh"),
    ("DASH-PE",            "pe"),
]

ROLES_ASL = [
    ("Total",        None),
    ("ComercialDOM", "comercial-dom"),
    ("ComercialDRH", "comercial-drh"),
    ("Comercial",    "comercial"),
    ("DRH",          "drh"),
    ("PE",           "pe"),
]

# A role que diz só "pode usar a aplicação". Ela NÃO dá painel nenhum: é a
# role padrão do serviço, a mais fácil de alguém ganhar por engano, e por isso
# não pode ser a que entrega dado.
ROLE_ACESSO = "Default"

# A role de cada perfil, derivada do ROLES_ASL. Uma segunda tabela
# perfil→role divergiria no dia do primeiro perfil novo.
ROLE_DO_PERFIL = {pf: r for r, pf in ROLES_ASL}

_sem_perfil = [r for r, pf in ROLES_ASL if pf is not None and pf not in PERFIS]
assert not _sem_perfil, "role apontando para perfil inexistente: %s" % _sem_perfil

assert ROLE_ACESSO not in dict(ROLE_DO_PERFIL.items()).values(), (
    "a role de acesso (%s) nao pode valer painel." % ROLE_ACESSO)

# Duas roles não podem dividir o mesmo perfil: o `ROLE_DO_PERFIL` é um
# dicionário, e a segunda engoliria a primeira em silêncio.
_perfis = [pf for _, pf in ROLES_ASL]
assert len(_perfis) == len(set(_perfis)), (
    "duas roles para o mesmo perfil em ROLES_ASL: %s" % _perfis)


# ⚠️ A CHAVE QUE LIGA O CÓDIGO AO SERVIDOR. Enquanto for `False`, nada muda: o
# painel não desenha o "Sair" (que apontaria para um endereço que ainda não
# existe) e a rotina confere a publicação pelo endereço público de sempre.
# Vira `True` no dia em que o proxy subir — é UMA linha, e é de propósito que
# ela esteja aqui e não espalhada: um botão de logout que dá 404 ensina que o
# painel está quebrado.
SSO_ATIVO = False
# O caminho que o oauth2-proxy publica para encerrar a sessão. Sai daqui para o
# painel e para a configuração gerada, nos dois do mesmo lugar.
SSO_SAIR = "/oauth2/sign_out"

# As marcas de JSON que não são bloco de `dados/*.js`. O valor é o esqueleto
# mínimo que o código de topo precisa: `SGA.ccs.forEach(...)` roda no
# carregamento e estoura com `{}`.
# ⚠️ O ESQUELETO DO PE NÃO PODE SER `{}`: o `pe/aba.js` roda `PE.anos.indexOf`
# e `PE.slides.find` no carregamento, e `{}` derrubaria o painel recortado do
# DRH inteiro — que é exatamente o acidente que esta tabela existe para evitar.
JSON_VAZIO = {"__SGA_DATA__": '{"ccs":[]}', "__NN_DATA__": "{}",
              # o `renderProjA` lê `PROJA.projs` e `PROJA.total` já na primeira
              # pintura; `{}` derrubaria o painel recortado inteiro
              "__PROJ_ATIVOS__": '{"projs":[],"total":{"plan":0,"out":0,"realYtd":0,'
                                 '"planYtd":0,"desvio":0,"desvioPct":0,"planM":[],'
                                 '"outM":[],"realM":[]},"categorias":{},"meses":[],'
                                 '"fechamentosDiferentes":[],"semDados":[],"semTotal":[]}',
              "__PE__": '{"meta":{},"slides":[],"anos":[],"natureza":{},'
                        '"series":{},"clientes":[],"fomentos":{},"metas":[],'
                        '"premissas":[],"quebradas":[],"avisos":[]}',
              "__PE_HIST__": '{"meta":{},"pontos":[],"mensal":[]}',
              "__PE_SLIDES__": '{"meta":{},"itens":[]}',
              # ⚠️ OS TRÊS ABAIXO SÓ PASSARAM A SER NECESSÁRIOS EM 22/10/2026,
              # com os perfis de acesso — e a falta deles derrubou dois painéis
              # inteiros no primeiro build: `drh/rampa.js` faz
              # `const DADOS = RAMPA_DADOS.vagas` no CARREGAMENTO e, com `{}`,
              # morre em "Cannot read properties of undefined". Até aqui o caso
              # nunca existia porque o único recortado era o do DRH, que LEVA a
              # rampa. É a mesma lição do esqueleto do PE, de 19/10: `{}` não
              # serve a nenhum bloco cujo código corra no carregamento.
              "__RAMPA_DADOS__": '{"vagas":{"meta":{"etapas":[]},"vagas":[]},'
                                 '"desl":{"meta":{},"regs":[]}}',
              "__RH_DEP__": '{"meta":{},"dep":[],"form":[],"sen":[],"pessoas":[]}',
              "__RH_ALOC__": '{"meta":{},"meses":[],"rotulos":[],"projetos":[],'
                             '"tipos":[],"pessoas":[]}'}

DECL = re.compile(r"(?m)^(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(.)")


def esvaziar(js, arquivo):
    """Devolve o bloco com as MESMAS declarações e nenhum dado dentro.

    ⚠️ Esvaziar é melhor do que remover, e não é preciosismo: há código que roda
    no carregamento e toca esses nomes — `PROJ.slice()`, `DOM_SALDO_2026 =
    DOM_OUT_VIGENTES - ...`. Removendo a declaração, o arquivo inteiro morre num
    ReferenceError antes de desenhar a aba que interessa.

    O valor vazio sai do PRIMEIRO caractere do valor real, nunca do seu
    conteúdo: `[` vira `[]`, `{` vira `{}`, aspas viram `''`, dígito vira `0`, e
    expressão (`PROJ.reduce(...)`) vira `0`, que é o que as somas do DOM
    esperam. Assim um gerador pode criar uma constante nova amanhã e este
    recorte continua montando sozinho — sem lista para manter.
    """
    linhas = ["/* bloco omitido neste painel recortado: %s */" % arquivo]
    for kw, nome, primeiro in DECL.findall(js):
        vazio = {"[": "[]", "{": "{}", "'": "''", '"': "''"}.get(primeiro)
        if vazio is None:
            vazio = "0" if primeiro.isdigit() or primeiro == "-" else "0"
        linhas.append("%s %s = %s;" % (kw, nome, vazio))
    return "\n".join(linhas)


def ler(caminho, obrigatorio=True):
    p = pathlib.Path(caminho)
    if not p.exists():
        if obrigatorio:
            sys.exit("faltando: %s" % p)
        return None
    return p.read_text(encoding="utf-8")


# ═══ Fase 2: o estado do alvo `spa` ═════════════════════════════════════════
# ⚠️ ELE MORA AQUI, e não numa sombra local do `main()`: atribuir a `troca`
# dentro da função torna o nome local para ela inteira, e as chamadas de cima
# morrem em `UnboundLocalError` — foi a primeira coisa que eu errei aqui.
_SPA = {"ligado": False, "dados": {}, "vazias": set()}


def troca(texto, marca, conteudo, rotulo):
    if marca not in texto:
        sys.exit("marca %s não existe no modelo (%s)" % (marca, rotulo))
    # ⚠️ O DESVIO DA FASE 2 FICA NO ÚNICO FUNIL POR ONDE TODA MARCA PASSA, em vez
    # de reestruturar o `main()`. A ordem de substituição de lá é contrato (o
    # `__PE_JS__` antes do `__PE__`, os três arquivos do `pe/` na mesma marca, o
    # `proj.js` antes do `proj_notas.js`), e um segundo caminho de montagem
    # publicaria um painel PARECIDO em vez do mesmo painel — aí o diff de pixel
    # passaria a medir a diferença entre dois builds.
    if (_SPA["ligado"] and marca in marcas_dado()
            and marca not in _SPA["vazias"]):
        _SPA["dados"][marca] = conteudo
        # ⚠️ BLOCO QUE O PERFIL NÃO LEVA NÃO CHEGA AQUI — ele está em `vazias` e
        # segue indo INLINE, esvaziado. O esqueleto do `JSON_VAZIO`/`esvaziar()`
        # é obrigatório: `const DADOS = RAMPA_DADOS.vagas` e `PE.anos.indexOf`
        # rodam NO CARREGAMENTO, então `undefined` derruba o painel inteiro (foi
        # o acidente de 22/10/2026 com os dois painéis comerciais). Esvaziado
        # não é dado, então não precisa de endpoint nem de autorização.
        # ⚠️ A REFERÊNCIA NÃO PODE CONTER A PRÓPRIA MARCA. A primeira versão punha
        # `window.__D['__NN_DATA__']`, e a trava de marca que sobrou — um
        # `re.findall(r"__[A-Z0-9_]+__")` sobre o arquivo montado — as achou
        # todas de novo e matou o build. A chave é o nome do bloco, que é o
        # mesmo que a URL do endpoint usa.
        if marca in MARCAS_EM_ASPAS:
            # a marca mora DENTRO de aspas: a referência substitui `'MARCA'`
            # inteiro, aspas inclusive, senão ela vira uma string literal.
            com_aspas = "'%s'" % marca
            if com_aspas not in texto:
                sys.exit("--alvo spa: esperava %s entre aspas no modelo" % marca)
            return texto.replace(com_aspas, "window.__D.%s" % nome_do_bloco(marca))
        conteudo = ("window.__D.%s" % nome_do_bloco(marca)) if marca in MARCAS_VALOR else ""
    return texto.replace(marca, conteudo)


def arquivo_do_perfil(so):
    """O nome do HTML de um perfil. `None` é o executivo inteiro.

    ⚠️ ELA EXISTE PARA NÃO HAVER DUAS CÓPIAS DESTA REGRA. O build grava o
    arquivo e o manifesto declara qual é — se cada um montasse o nome por
    conta, o dia da primeira mudança publicaria um manifesto apontando para um
    arquivo que não existe, e a API devolveria 404 num perfil que foi montado
    corretamente.

    ⚠️ O HÍFEN DO PERFIL VIRA UNDERSCORE: `comercial-dom` sai como
    `Dashboard_COMERCIAL_DOM.html`. O deploy acha os dois jeitos
    (`Dashboard_*.html`), mas hífen em nome de volume do docker-compose é pedir
    confusão na linha que alguém vai escrever à mão lá.
    """
    if so == "drh":
        return "Dashboard_DRH.html"
    if so:
        return "Dashboard_%s.html" % so.upper().replace("-", "_")
    return "Dashboard_Executivo_Demo.html"


def gravar_manifesto():
    """Escreve `saida/paineis.json`: qual role recebe qual arquivo.

    ⚠️ ELE É O CONTRATO ENTRE O PYTHON E O C#, e existe para a API não ter uma
    segunda cópia da tabela de perfis. A API lê este arquivo; quem o escreve é
    quem monta os painéis. Uma lista escrita à mão no C# divergiria no dia do
    primeiro perfil novo, e o sintoma seria a pessoa certa recebendo o painel
    errado — que é pior do que não receber nada.
    """
    itens = []
    for role, perfil in ROLES_ASL:
        abas = list(TAB_DADOS) if perfil is None else list(PERFIS[perfil])
        # ⚠️ A LISTA DE BLOCOS SAI DAS MESMAS TRÊS TABELAS que o recorte do HTML
        # usa — `ROLES_ASL` + `PERFIS` + `TAB_DADOS` — e por isso o endpoint de
        # dado e o painel recortado NÃO TÊM COMO DISCORDAR. Uma segunda tabela no
        # C# divergiria no primeiro perfil novo, e o sintoma seria a pessoa certa
        # recebendo 403 num bloco que o painel dela mostra.
        leva = set()
        for aba in abas:
            leva |= TAB_DADOS.get(aba, set())
        itens.append({
            "role": role,
            "perfil": perfil or "total",
            "arquivo": arquivo_do_perfil(perfil),
            # ⚠️ O NOME DO SCRIPT SAI DAQUI, como o do HTML. O SPA não o monta por
            # conta: ele pergunta ao `/api/painel/meu` e carrega o que vier.
            # Montar o nome no cliente seria a segunda cópia da regra do sufixo.
            "script": "legado%s.js" % ("" if perfil is None else "_" + perfil.replace("-", "_")),
            "abas": abas,
            # ⚠️ A ORDEM DA LISTA É A ORDEM DE CARGA, e isso é contrato: o
            # `proj_notas.js` reduz o `PROJ` que o `proj.js` declara
            # (`DOM_OUT_VIGENTES`), então carregar fora de ordem dá
            # `ReferenceError` no carregamento. `marcas_dado()` devolve os dez
            # blocos de declaração na ordem do `BLOCOS` e depois os de valor.
            "blocos": ([nome_do_bloco(m) for m in marcas_dado() if m in leva]
                       + ([nome_do_bloco("__PPTX_B64__")] if leva_deck(perfil) else [])
                       + ([nome_do_bloco("__PPTX_RS_B64__")] if leva_deck_rs(perfil) else [])),
        })
    # ⚠️ O ESCOPO NÃO ENTRA AQUI. A API já o conhece pelo próprio
    # `appsettings.json`, e repetir a chave do claim num segundo arquivo é
    # criar a divergência que o teste de coerência existe para impedir.
    doc = {
        "gerado": dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "paineis": itens,
    }
    destino = RAIZ / "saida" / "paineis.json"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n",
                       encoding="utf-8")
    return destino


# ═══ Fase 2: as marcas que carregam DADO ════════════════════════════════════
# ⚠️ ELAS SÃO DE DUAS NATUREZAS, e é isso que decide como cada uma viaja.
#
#   DECLARAÇÃO  a marca recebe o arquivo INTEIRO, com os `const` dentro
#               (`__FAT__` vira `const FAT = {...}; const CONVERSOES = [...]`).
#               Sete das dez são texto editorial escrito à mão, com comentários
#               que são a documentação do bloco — virar JSON os apagaria.
#   VALOR       a marca recebe só o conteúdo, e o `const` está no modelo
#               (`const NN = __NN_DATA__;`). Já são dado puro, e é aqui que mora
#               quase todo o peso: X MB de slides do PE, X MB de base64 dos
#               decks, 634 KB da rampa.
#
# ⚠️ POR ISSO AS DERIVADAS NÃO PRECISARAM MUDAR DE LUGAR. `DOM_HC_TOTAL`,
# `CONV_CLI`, `CONV_SOMA/DENTRO/TOTAL`, `ALOC_BASE` e `DOM_OUT_VIGENTES` são
# expressão, não literal — e `DOM_OUT_VIGENTES` ainda CRUZA dois arquivos (ele
# reduz o `PROJ` do `proj.js` e é declarado no `proj_notas.js`, que é à mão).
# Enquanto os blocos de declaração continuarem sendo carregados NA ORDEM e antes
# do código, tudo isso segue funcionando sem uma linha alterada. Movê-las para
# os geradores continua sendo higiene — "contagem é dado" —, mas deixou de ser
# pré-requisito, e fazer as duas coisas de uma vez misturaria duas mudanças numa
# verificação só.
#
# ⚠️ O QUE **NÃO** ENTRA AQUI, e cada ausência tem motivo:
#   `__DATAS__`/`__TODAY__`  são a data e o selo da semana — não são por perfil
#                            e o código os lê no topo. Ficam no bundle.
#   `__SO_ABA__`/`__PERFIL__` são substituídas DENTRO DE ASPAS no modelo
#                            (`const PERFIL = '__PERFIL__';`), então uma
#                            referência a objeto ali viraria a string literal
#                            "window.__D[...]". São o que torna o
#                            `legado_<perfil>.js` por perfil — e elas não
#                            vazam nada: a lista de abas é o que a barra de
#                            navegação já mostra.
#   `__NN_ABA__`/`__RAMPA_JS__`/`__PE_JS__`  são CÓDIGO, não dado.
MARCAS_VALOR = (
    "__SGA_DATA__", "__PROJ_ATIVOS__", "__NN_DATA__", "__RH_DEP__", "__RH_ALOC__",
    "__RAMPA_DADOS__", "__PE__", "__PE_HIST__", "__PE_SLIDES__",
    # ⚠️ OS DOIS DECKS NÃO ESTÃO NO `TAB_DADOS`, e não é esquecimento: eles não
    # são de uma aba, são do PAINEL. Quem decide cada um é o `leva_deck` e o
    # `leva_deck_rs`, e o manifesto os acrescenta à lista por ali.
    "__PPTX_B64__", "__PPTX_RS_B64__",
)


# ⚠️ AS DUAS QUE MORAM DENTRO DE ASPAS NO MODELO, e isto custou uma rodada de 210
# fotografias. O `tpl_script2.js` escreve
#
#     const PPTX_B64 = '__PPTX_B64__';
#
# ou seja: a marca recebe o base64 CRU e quem põe as aspas é o modelo. Trocá-la
# por `window.__D.pptx_b64` produzia `const PPTX_B64 = 'window.__D.pptx_b64';` —
# a STRING, não a referência —, e o bloco saía sem aspas nenhuma
# (`window.__D.pptx_b64 = UEsDBAoA...;`), que o navegador lê como identificador.
#
# ⚠️ E O ESTRAGO FOI MAIOR DO QUE PARECE: a linha 2828 estourando mata TUDO o que
# vem depois dela no script — o `onclick` do botão de download, o `RS_TEM_PPTX` e
# o delegado de clique da 2879. O primeiro `show('home')` é anterior, então a
# tela até aparecia: 142 das 210 fotografias passaram, e as 68 que falharam
# falharam nas larguras estreitas, por um motivo que não parecia ter relação.
#
# A substituição aqui consome as ASPAS junto, e o bloco sai com `json.dumps`.
MARCAS_EM_ASPAS = ("__PPTX_B64__", "__PPTX_RS_B64__")


def marcas_dado():
    """As 21 marcas de dado: as dez de declaração mais as onze de valor."""
    return tuple(m for m, _, _ in BLOCOS) + MARCAS_VALOR


def leva_deck(perfil):
    """O Weekly Report vai SÓ no executivo.

    ⚠️ O painel recortado não leva o deck: ele é o Weekly Report inteiro, com
    Faturamento, DOM e tudo o mais — justamente o que o recorte tira da tela.
    Embutir o `.pptx` devolveria pela porta dos fundos o que a porta da frente
    não mostra.
    """
    return perfil is None


def leva_deck_rs(perfil):
    """O relatório de vagas do DRH vai onde a aba DRH vai, e em mais lugar nenhum.

    ⚠️ Ao contrário do Weekly, este vai TAMBÉM no painel recortado do DRH: ele é
    só a rampa, que é exatamente o que aquele painel já tem na tela. E ele
    carrega nome de vaga, requisição e etapa de candidato — por isso não pode
    viajar para um perfil sem a aba.
    """
    return perfil is None or "drh" in PERFIS[perfil]


def nome_do_bloco(marca):
    """`__RAMPA_DADOS__` → `rampa_dados`. O nome que a URL do endpoint usa.

    ⚠️ ELA EXISTE PARA NÃO HAVER DUAS CÓPIAS DESTA REGRA, como a
    `arquivo_do_perfil`. O build grava o arquivo com este nome e o manifesto
    declara a lista — se cada um o montasse por conta, o dia da primeira
    mudança publicaria um manifesto pedindo um bloco que não existe, e a API
    devolveria 404 num bloco que foi gravado corretamente.
    """
    return marca.strip("_").lower()


def gravar_spa(head, body, script, so, fala, dados=None):
    """O painel em arquivos separados, para o invólucro em Vue carregar.

    ⚠️ A SAÍDA FICA EM `saida/spa/`, E NÃO DENTRO DE `frontend/`. Os blocos de
    dado carregam o `rampa_dados.json` inteiro — os depoimentos das entrevistas
    de desligamento, inclusive os que o `SIGILO_CORRIGIDO` protege — e o
    `rh_dep.json`, com os 571 colaboradores e a matrícula de cada um. Dentro da
    árvore do frontend eles ficariam a um `git add -A` de serem versionados, e a
    defesa seria uma linha de `.gitignore` que alguém reescreve sem reparar. Em
    `saida/` estão fora do git por construção (a entrada `saida/` do
    `.gitignore` não tem barra interna, então casa em qualquer profundidade) —
    é a mesma razão de a baseline do arnês de pixel não entrar no repositório.

    ⚠️ E O `<body>` NÃO SAI DAQUI. Quem o desenha no SPA é o componente Vue, com
    os mesmos ids e classes — é deles que o CSS vive. O `corpo.html` é a
    REFERÊNCIA CONFERÍVEL: o diff de pixel cobre quase tudo da casca, mas não
    cobre o que não é pixel (o `href` do `#btnSair`, que nasce com
    `display:none`), e é o `PainelView.test.ts` que compara os dois.
    """
    # o CSS é o conteúdo do único <style> do tpl_head.html, sem as tags
    i, j = head.find("<style>"), head.rfind("</style>")
    if i < 0 or j < 0:
        sys.exit("--alvo spa: nao achei o <style> do tpl_head.html")
    css = head[i + len("<style>"):j].strip("\n")

    dir_spa = RAIZ / "saida" / "spa"
    dir_spa.mkdir(parents=True, exist_ok=True)
    sufixo = "" if not so else "_" + so.replace("-", "_")
    arqs = []

    # ─── o código, por perfil ────────────────────────────────────────────────
    # ⚠️ ELE É POR PERFIL, e só por causa de duas marcas: `__SO_ABA__` e
    # `__PERFIL__`, que o modelo substitui DENTRO DE ASPAS
    # (`const PERFIL = '__PERFIL__';`). Nenhuma das duas é dado — a lista de
    # abas é o que a barra de navegação já mostra —, então este arquivo pode ser
    # servido como estático público e cacheado pelo navegador.
    alvo = dir_spa / ("legado%s.js" % sufixo)
    alvo.write_text(script + "\n", encoding="utf-8")
    arqs.append(alvo)

    # ─── o que não varia por perfil ──────────────────────────────────────────
    # ⚠️ O CSS É IDÊNTICO EM TODO PERFIL — conferido por `cmp`: o recorte vive no
    # script (`SO_ABAS` filtrando `TABS`) e nas marcas de dado, nunca no
    # `tpl_head.html`. O corpo também. Gravá-los por perfil criaria seis cópias
    # iguais e sugeriria, a quem as encontrasse, que elas diferem.
    if so is None:
        for nome, texto in (("legado.css", css), ("corpo.html", body)):
            alvo = dir_spa / nome
            alvo.write_text(texto + "\n", encoding="utf-8")
            arqs.append(alvo)

        # ⚠️ O LOGO VIRA ARQUIVO DE VERDADE, e isso não muda um pixel: o base64 é
        # o mesmo PNG, byte a byte. Ele estava embutido porque o arquivo tinha de
        # abrir sozinho (a regra 6, que a decisão do SPA revogou); fora do base64
        # ele fica 25% menor e o navegador o cacheia.
        b64 = ler(MODELO / "logo_small.txt").strip()
        if not b64.startswith("data:image/png;base64,"):
            sys.exit("--alvo spa: o logo_small.txt deixou de ser um data: URI de PNG")
        alvo = dir_spa / "logo.png"
        alvo.write_bytes(base64.b64decode(b64.split(",", 1)[1]))
        arqs.append(alvo)

    # ─── os blocos de dado ───────────────────────────────────────────────────
    # ⚠️ ELES SAEM UMA VEZ SÓ, no build do executivo, porque O CONTEÚDO DE UM
    # BLOCO NÃO DEPENDE DO PERFIL — o que depende é SE a pessoa o recebe, e isso
    # o manifesto declara. Gravá-los em cada `--so-aba` escreveria X MB seis
    # vezes, e a sexta sobrescreveria a primeira com o mesmo conteúdo.
    if dados:
        dir_dados = dir_spa / "dados"
        dir_dados.mkdir(parents=True, exist_ok=True)
        decl = [m for m, _, _ in BLOCOS]
        total = 0
        for marca, conteudo in dados.items():
            # ⚠️ AS DUAS NATUREZAS SAEM DIFERENTES, e tem de ser assim: a marca
            # de DECLARAÇÃO recebe o arquivo com os próprios `const` dentro
            # (`const FAT = {...}; const CONVERSOES = [...]`), então o bloco é
            # esse texto e ele se declara sozinho quando o navegador o executa.
            # A de VALOR recebe só o conteúdo, e quem declara é o modelo
            # (`const NN = __NN_DATA__;`) — no SPA o modelo virou
            # `window.__D['__NN_DATA__']`, então o bloco precisa ATRIBUIR.
            if marca in decl:
                texto = conteudo
            elif marca in MARCAS_EM_ASPAS:
                # ⚠️ `json.dumps` E NÃO `"'%s'"`: o base64 do pptxgenjs pode
                # conter `/` e `+`, e um dia pode conter `\` — escapar à mão é
                # exatamente o tipo de coisa que funciona até não funcionar.
                texto = ("window.__D.%s = %s;"
                         % (nome_do_bloco(marca), json.dumps(conteudo)))
            else:
                texto = "window.__D.%s = %s;" % (nome_do_bloco(marca), conteudo)
            alvo = dir_dados / (nome_do_bloco(marca) + ".js")
            alvo.write_text(texto + "\n", encoding="utf-8")
            total += alvo.stat().st_size
        fala("  spa/dados/  %d blocos, %.0f KB" % (len(dados), total / 1024))

    for x in arqs:
        fala("  spa/%s  %.0f KB" % (x.name, x.stat().st_size / 1024))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", help="caminho do HTML final")
    ap.add_argument("--so-aba", choices=sorted(PERFIS), metavar="PERFIL",
                    help="monta o painel de um perfil de acesso (%s)"
                         % ", ".join(sorted(PERFIS)))
    ap.add_argument("--quieto", action="store_true")
    # ⚠️ `spa` NÃO É OUTRA MONTAGEM — é a MESMA, servida em três arquivos em vez de
    # um. O CSS e o script saem byte a byte iguais aos que iriam para o HTML; o
    # que não sai é o `<body>`, que no SPA quem desenha é o invólucro em Vue.
    # Um segundo caminho de montagem publicaria um painel parecido em vez do
    # mesmo painel, e aí o diff de pixel mediria a diferença entre dois builds.
    ap.add_argument("--alvo", choices=("html", "spa"), default="html",
                    help="html (o arquivo único de sempre) ou spa "
                         "(legado.css + legado.js + logo.png para o Vue)")
    a = ap.parse_args()
    fala = (lambda *x: None) if a.quieto else print
    _SPA["ligado"] = (a.alvo == "spa")
    _SPA["dados"].clear()
    _SPA["vazias"].clear()

    so = a.so_aba
    leva = ABA_LEVA.get(so, None)       # None = leva tudo
    def entra(marca):
        return leva is None or marca in leva

    head = ler(MODELO / "tpl_head.html")
    body = ler(MODELO / "tpl_body.html")
    script = (ler(MODELO / "tpl_script1.js") + "\n" + ler(MODELO / "tpl_script2.js"))

    head = troca(head, "__FONTS__", ler(MODELO / "poppins_faces.css").strip(), "fontes")
    head = troca(head, "__DESIGN_TOKENS__", ler(MODELO / "marca" / "tokens.json").strip(), "tokens de design")
    body = troca(body, "__LOGO__", ler(MODELO / "logo_small.txt").strip(), "logo")

    # ⚠️ O QUE VAI PARA A MARCA É A LISTA DE ABAS, não o nome do perfil. Até
    # 20/10 os dois eram a mesma palavra ("drh"), porque havia um perfil só e
    # ele tinha uma aba só; com `comercial` valendo quatro abas, o painel
    # precisa da lista — e o nome do perfil não serve para filtrar `TABS`.
    script = troca(script, "__SO_ABA__", ",".join(PERFIS[so]) if so else "",
                   "recorte de aba")
    # quem este arquivo é, e se ele está atrás do login do Demo
    script = troca(script, "__PERFIL__", so or "total", "perfil de acesso")
    script = troca(script, "__SSO__", "true" if SSO_ATIVO else "false", "SSO")
    body = troca(body, "__SSO_SAIR__", SSO_SAIR, "sair do SSO")

    omitidos = []
    # ⚠️ O conjunto tem de estar completo ANTES do primeiro `troca` de dado,
    # por isso ele sai do `ABA_LEVA` e não de quem já foi substituído.
    # ⚠️ OS DOIS DECKS NÃO SEGUEM O `entra()`, E ISSO ERA UM VAZAMENTO. Eles não
    # estão no `TAB_DADOS` (não são de uma aba, são do painel), então o `entra()`
    # respondia "não leva" para TODO perfil recortado — e "não leva" aqui quer
    # dizer "vai inline, esvaziado". Só que o `main()` logo abaixo os substitui
    # pelo base64 DE VERDADE quando o `leva_deck_rs` autoriza: o resultado era o
    # `legado_comercial_drh.js` saindo com os 288 KB do relatório de vagas — nome
    # de vaga, requisição e etapa de candidato — EMBUTIDOS num arquivo servido
    # como estático público. Quem pegou foi o `OCodigoDoSpaNaoLevaDadoDentro`.
    _SPA["vazias"].update(
        m for m in marcas_dado()
        if m not in ("__PPTX_B64__", "__PPTX_RS_B64__") and not entra(m))
    if not leva_deck(so):
        _SPA["vazias"].add("__PPTX_B64__")
    if not leva_deck_rs(so):
        _SPA["vazias"].add("__PPTX_RS_B64__")
    for marca, arquivo, rotulo in BLOCOS:
        bruto = ler(DADOS / arquivo).rstrip("\n")
        if not entra(marca):
            bruto = esvaziar(bruto, arquivo)
            omitidos.append(arquivo)
        # a quebra de linha final fica no modelo, ao lado da marca
        script = troca(script, marca, bruto, rotulo)

    # As datas-base moram num arquivo só, mas entram em dois pontos do modelo:
    # DATA_FAT/DATA_ALOC junto das outras constantes, TODAY junto do Gantt.
    # A linha /*@TODAY*/ separa os dois pedaços e não chega ao HTML.
    datas, hoje = ler(DADOS / "datas.js").split("/*@TODAY*/\n", 1)
    script = troca(script, "__DATAS__", datas.rstrip("\n"), "datas das fontes")
    script = troca(script, "__TODAY__", hoje.rstrip("\n"), "fechamento da semana")

    def json_bloco(marca, arquivo, rotulo):
        if entra(marca):
            return ler(DADOS / arquivo).strip()
        omitidos.append(arquivo)
        return JSON_VAZIO.get(marca, "{}")

    script = troca(script, "__SGA_DATA__",
                   json_bloco("__SGA_DATA__", "sga_data.json", "SG&A"), "SG&A")
    script = troca(script, "__PROJ_ATIVOS__",
                   json_bloco("__PROJ_ATIVOS__", "proj_ativos.json", "projetos ativos"),
                   "projetos incentivados ativos")
    script = troca(script, "__NN_DATA__",
                   json_bloco("__NN_DATA__", "nn_data.json", "NN"), "Novos Negócios")
    rh = json_bloco("__RH_DEP__", "rh_dep.json", "RH")
    script = troca(script, "__RH_DEP__", rh, "colaboradores por departamento")
    rha = json_bloco("__RH_ALOC__", "rh_aloc.json", "RH aloc")
    script = troca(script, "__RH_ALOC__", rha, "alocação de RHs no tempo")
    fala("  RH: %.0f KB de cadastro + %.0f KB de alocação"
         % (len(rh) / 1024, len(rha) / 1024))

    # a aba de Novos Negócios vive em nn/aba.js — mesma fonte que o slide do deck lê
    script = troca(script, "__NN_ABA__", ler(RAIZ / "nn" / "aba.js"), "aba NN")

    # a aba INFRA (contratos de infraestrutura) vive em infra/aba.js
    script = troca(script, "__INFRA_ABA__", ler(RAIZ / "infra" / "aba.js"), "aba INFRA")

    # painel de rampa do DRH: CSS escopado no head, dados e módulo no script
    head = troca(head, "__DRH_CSS__", ler(RAIZ / "drh" / "rampa_estilo.css"), "CSS da rampa")
    dados_rampa = json_bloco("__RAMPA_DADOS__", "rampa_dados.json", "rampa")
    script = troca(script, "__RAMPA_DADOS__", dados_rampa, "dados da rampa")
    script = troca(script, "__RAMPA_JS__", ler(RAIZ / "drh" / "rampa.js"), "painel da rampa")
    fala("  painel de rampa: %.0f KB de dados" % (len(dados_rampa) / 1024))

    # ═══ Planejamento Estratégico ════════════════════════════════════════════
    # ⚠️ OS TRÊS ARQUIVOS DE `pe/` ENTRAM NA MESMA MARCA, nesta ordem: `aba.js`
    # declara os dados e as regras, `render.js` desenha a Apresentação e
    # `kpis.js` desenha os KPIs e registra os eventos. A ordem importa porque o
    # terceiro chama funções do primeiro no carregamento.
    # ⚠️ O JS ENTRA ANTES DOS DOIS JSON, e a ordem não é estética: `__PE__` e
    # `__PE_HIST__` moram DENTRO do `pe/aba.js`. Trocá-los antes de o módulo
    # estar no script procuraria uma marca que ainda não existe — e o build
    # morreria dizendo que a marca sobrou, apontando para o lugar errado.
    head = troca(head, "__PE_CSS__", ler(RAIZ / "pe" / "estilo.css"), "CSS do PE")
    head = troca(head, "__INFRA_CSS__", ler(RAIZ / "infra" / "estilo.css"), "CSS do INFRA")
    script = troca(script, "__PE_JS__",
                   "\n".join(ler(RAIZ / "pe" / n)
                             for n in ("aba.js", "render.js", "kpis.js")),
                   "aba do PE")
    pe = json_bloco("__PE__", "pe.json", "PE")
    script = troca(script, "__PE__", pe, "plano estratégico")
    peh = json_bloco("__PE_HIST__", "pe_hist.json", "PE hist")
    script = troca(script, "__PE_HIST__", peh, "série histórica do PE")
    # ⚠️ OS SLIDES SÃO O MAIOR BLOCO DO ARQUIVO (~X MB em base64), e é o preço
    # de a apresentação ser o print do deck e não um desenho nosso. Eles ficam
    # FORA do painel do DRH, como todo bloco que não é da aba dele.
    pes = json_bloco("__PE_SLIDES__", "pe_slides.json", "PE slides")
    script = troca(script, "__PE_SLIDES__", pes, "slides do PE")
    fala("  planejamento estratégico: %.0f KB de plano + %.0f KB de série"
         % (len(pe) / 1024, len(peh) / 1024))
    fala("  slides do PE: %.1f MB de base64" % (len(pes) / 1048576))

    # o .pptx gerado em ppt/ entra embutido em base64 para o botão de download.
    # Sem ele o botão some, mas o dashboard continua válido — é opcional de propósito,
    # para o build não depender do Node.
    # nome do .pptx para o botão de download: quem manda é o ppt/deck.js, que o
    # grava ao gerar. Sem o arquivo (deck ainda não gerado nesta máquina), cai no
    # nome do .pptx mais recente em ppt/ — melhor que um nome escrito à mão que
    # pode apontar para outra semana.
    nome_pptx = RAIZ / "ppt" / "pptx_nome.txt"
    if nome_pptx.exists():
        alvo = nome_pptx.read_text(encoding="utf-8").strip()
    else:
        achados = sorted((RAIZ / "ppt").glob("Weekly_Report_*.pptx"))
        alvo = achados[-1].name if achados else "Weekly_Report_Demo.pptx"
        fala("  AVISO: ppt/pptx_nome.txt não existe — usando %s" % alvo)
    script = troca(script, "__PPTX_NOME__", alvo, "nome do pptx")

    # ⚠️ O painel recortado NÃO leva o deck: ele é o Weekly Report inteiro, com
    # Faturamento, DOM e tudo o mais — justamente o que o recorte tira da tela.
    # Embutir o .pptx devolveria pela porta dos fundos o que a porta da frente
    # não mostra. Sem base64, o botão se esconde sozinho (ver tpl_script2.js).
    b64 = RAIZ / "ppt" / "pptx_b64.txt"
    if not leva_deck(so):
        script = script.replace("__PPTX_B64__", "")
        fala("  deck NÃO embutido (painel recortado: o Weekly Report é do executivo)")
    elif b64.exists():
        script = troca(script, "__PPTX_B64__", b64.read_text().strip(), "pptx")
        fala("  pptx embutido: %.1f MB de base64" % (b64.stat().st_size / 1e6))
    else:
        script = script.replace("__PPTX_B64__", "")
        fala("  AVISO: ppt/pptx_b64.txt não existe — botão de download some")

    # ⚠️ O RELATÓRIO DE VAGAS DO DRH ENTRA ONDE A ABA DRH ENTRA, e em mais lugar
    # nenhum. A regra do deck é "ele é o executivo inteiro, então não vai para o
    # recortado"; a deste é mais fina, porque ele é SÓ a rampa: onde a aba do
    # DRH está na tela, esconder o .pptx do próprio assunto não protegeria nada.
    #
    # ⚠️ MAS ONDE ELA NÃO ESTÁ, O ARGUMENTO SE INVERTE — e isso era um furo até
    # 05/11/2026. A nota aqui dizia "entra nos DOIS painéis", escrita quando
    # havia dois; com cinco perfis, três deles sem DRH, o build vinha embutindo
    # X MB de base64 com nomes de vaga, requisição e etapa de candidato em
    # `comercial`, `comercial-dom` e no painel novo do PE. O botão não era
    # desenhado (o `RS_TEM_PPTX` depende da aba), então nada aparecia na tela —
    # e é exatamente esse o acidente que o recorte existe para impedir: o que
    # protege não é esconder o botão, é não pôr o dado no arquivo.
    leva_rs = leva_deck_rs(so)
    rs_nome = RAIZ / "drh" / "rs_nome.txt"
    if rs_nome.exists():
        rs_alvo = rs_nome.read_text(encoding="utf-8").strip()
    else:
        achados = sorted((RAIZ / "drh").glob("Relatorio_Vagas_RS_MAN_*.pptx"))
        rs_alvo = achados[-1].name if achados else "Relatorio_Vagas_RS_MAN.pptx"
    script = troca(script, "__PPTX_RS_NOME__", rs_alvo, "nome do relatório R&S")
    rs_b64 = RAIZ / "drh" / "rs_b64.txt"
    if not leva_rs:
        script = script.replace("__PPTX_RS_B64__", "")
        fala("  relatório R&S FORA: este painel não tem a aba DRH")
    elif rs_b64.exists():
        script = troca(script, "__PPTX_RS_B64__", rs_b64.read_text().strip(), "relatório R&S")
        fala("  relatório R&S embutido: %.1f MB de base64"
             % (rs_b64.stat().st_size / 1e6))
    else:
        # sem base64 o botão se esconde sozinho (ver tpl_script2.js) — e some de
        # verdade, não baixando um .pptx de zero byte
        script = script.replace("__PPTX_RS_B64__", "")
        fala("  AVISO: drh/rs_b64.txt não existe — botão do relatório R&S some")

    sobrou = sorted(set(re.findall(r"__[A-Z0-9_]+__", head + body + script)))
    if sobrou:
        sys.exit("sobrou marca não substituída: %s" % ", ".join(sobrou))

    if a.alvo == "spa":
        return gravar_spa(head, body, script, so, fala, _SPA["dados"])

    full = ('<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
            + head + '</head>\n<body>\n' + body
            + '\n<script>\n' + script + '\n</script>\n</body>\n</html>\n')

    # ⚠️ O nome do arquivo começa com `Dashboard_` porque é assim que o
    # deploy_dashboard.ps1 o encontra (`Dashboard_*.html`): o painel recortado
    # sobe junto, sem nenhuma mudança no deploy.
    # ⚠️ O HÍFEN DO PERFIL VIRA UNDERSCORE no nome do arquivo: `comercial-dom`
    # sai como `Dashboard_COMERCIAL_DOM.html`. O deploy acha os dois jeitos
    # (`Dashboard_*.html`), mas o hífen num nome de volume do docker-compose é
    # pedir confusão na linha que alguém vai escrever à mão lá.
    saida = pathlib.Path(a.saida) if a.saida else (RAIZ / "saida" / arquivo_do_perfil(so))
    saida.parent.mkdir(parents=True, exist_ok=True)
    saida.write_text(full, encoding="utf-8")
    # cópia só do script, para os testes de console rodarem sem o HTML inteiro.
    # O recortado grava a sua, para não sobrescrever a do executivo — é dela que
    # o ppt/deck.js lê os dados do Weekly Report.
    (RAIZ / "saida" / ("check_%s.js" % so if so else "check.js")
     ).write_text(script, encoding="utf-8")
    # ⚠️ O MANIFESTO SAI UMA VEZ, no build do executivo. Ele descreve TODOS os
    # perfis, não o que acabou de ser montado — gravá-lo em cada `--so-aba`
    # seria reescrever seis vezes o mesmo arquivo, e o `atualizar.py` monta o
    # executivo em toda execução.
    if not so:
        gravar_manifesto()

    if omitidos:
        fala("  blocos de fora deste painel: %s" % ", ".join(sorted(set(omitidos))))
    fala("%s  %.0f KB" % (saida.name, saida.stat().st_size / 1024))
    return 0


if __name__ == "__main__":
    sys.exit(main())
