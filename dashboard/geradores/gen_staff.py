# -*- coding: utf-8 -*-
"""Áreas de apoio a partir do Staff_Template_Sxx.pptx da semana.

Uso: python gen_staff.py --fonte "<pasta da semana ou .pptx>"
Códigos de saída: 0 gravou · 3 fonte ausente · 1 a fonte chegou quebrada.

Um slide por área, todos no mesmo molde: o título traz a sigla, e três caixas de
texto trazem STATUS, PRÓXIMOS PASSOS e RISCOS. O gerador escreve um arquivo por
área em dados/.

POR QUE TRÊS LISTAS, E NÃO TÓPICOS AGRUPADOS
--------------------------------------------
O painel já agrupou AIP e APC por assunto (cada frente com o seu status, próximo
passo e risco juntos). Isso só era possível porque essas duas áreas escreviam num
padrão reconhecível — e as cinco áreas escrevem de jeitos diferentes:

  APC   alterna uma linha de assunto e uma de texto
  AIP   põe "Assunto: texto" na mesma linha
  DRH   lista corrida, sem assunto
  DTI   lista corrida
  ACM   lista corrida

Casar status com próximo passo nas três últimas seria adivinhação, e adivinhar
errado aqui atribui a uma frente o risco de outra. O Fábio decidiu (18/09/2026)
que todas saem como três listas — o que o slide de fato entrega. Sem inferência,
sem pareamento, e igual para todo mundo.

O QUE NÃO É CONTEÚDO
--------------------
O template vem com "Clique para editar..." nas caixas que a área não preencheu.
Isso não é texto: é a caixa vazia. Entra como lista vazia, e o relatório diz
quais áreas deixaram bloco em branco — melhor que publicar o placeholder como se
fosse informação (foi o caso do DTI na Semana 38, que entregou só o STATUS).
"""
import argparse
import glob
import os
import pathlib
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

PREFIXO = "Staff_Template"
RAIZ = pathlib.Path(__file__).resolve().parent.parent
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

ap = argparse.ArgumentParser()
ap.add_argument("--fonte", required=True, help="pasta da semana, ou o próprio .pptx")
ap.add_argument("--dados", default=str(RAIZ / "dados"))
args = ap.parse_args()


def ausente(msg):
    print("fonte ausente: %s" % msg, file=sys.stderr)
    sys.exit(3)


B = pathlib.Path(args.fonte)
if B.is_dir():
    achados = sorted(glob.glob(str(B / (PREFIXO + "*.pptx"))))
    if not achados:
        ausente('nenhum "%s*.pptx" em %s' % (PREFIXO, B))
    ARQ = pathlib.Path(achados[-1])
elif B.exists():
    ARQ = B
else:
    ausente(str(B))


def chave(s):
    return unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore") \
        .decode().upper().strip()


# A área é reconhecida pela SIGLA no fim do título ("... - DRH"), não pela ordem
# dos slides: reordenar o deck não pode trocar o conteúdo de lugar (regra 1).
AREAS = {
    "DRH": {"arquivo": "drh.js",  "const": "DRH_STAFF"},
    "APC": {"arquivo": "apc.js",  "const": "APC"},
    "ACM": {"arquivo": "acm.js",  "const": "ACM"},
    "AIP": {"arquivo": "aip.js",  "const": "INFRA"},
    "DTI": {"arquivo": "dti.js",  "const": "DTI"},
}
NOMES = {
    "DRH": "DRH — Recursos Humanos",
    "APC": "APC — Assessoria de Procura e Compra",
    "ACM": "ACM — Comunicação e Marketing",
    "AIP": "AIP — Infraestrutura predial",
    "DTI": "DTI — Tecnologia da Informação",
}
# os três blocos, na ordem em que aparecem no slide
BLOCOS = [("Status", "STATUS"),
          ("Próximos passos", "PROXIMOS PASSOS"),
          ("Riscos", "RISCOS")]
# texto que o template traz nas caixas não preenchidas
PLACEHOLDER = re.compile(r"^clique para editar", re.I)


def paragrafos(sp):
    out = []
    for par in sp.iter(A + "p"):
        txt = "".join(t.text or "" for t in par.iter(A + "t"))
        txt = re.sub(r"\s+", " ", txt).strip()
        if txt and not PLACEHOLDER.match(txt):
            out.append(txt)
    return out


# ⚠️ A TARJA QUE DIZ "esta area ainda NAO atualizou" (Fábio, 09/11/2026).
# O molde nasce com ela em todo slide e **cada área a apaga** quando preenche o
# seu; o que sobra com tarja é o conteúdo da semana anterior.
#
# ⚠️ CONFERIDO NO PRÓPRIO ARQUIVO antes de virar regra, porque ler isto ao
# contrário publicaria dado velho em silêncio. No `Staff_Template_S45.pptx` há
# **dois** slides `- DRH`: o 5, sem tarja, diz "VemSerEld: 388 inscritos"; o 10,
# com tarja, diz "148 candidaturas" e "Onboarding em 13/10/26". O sem tarja é o
# novo — os próprios números provam a leitura.
#
# ⚠️ E ELA É ACHADA PELO TEXTO, NUNCA PELA POSIÇÃO (regra 1). Hoje ela está
# em x=X" y=X" nos sete slides que a têm, mas posição não identifica nada
# nesta casa — o cabeçalho da rampa já andou de coluna duas vezes.
# ⚠️ MAIÚSCULA: o  desta casa normaliza para cima (),
# e comparar com minúscula aqui não casa NUNCA — foi o que fez a primeira
# versão ler ACM, APC e DRH com tarja como se estivessem atualizados.
TARJA = "ATUALIZAR"


def le_slide(xml):
    """devolve (sigla, titulo, [bloco1..3], tem_tarja) de um slide"""
    raiz = ET.fromstring(xml)
    shapes = []
    for sp in raiz.iter():
        if sp.tag.endswith("}sp"):
            p = paragrafos(sp)
            if p:
                shapes.append(p)
    if not shapes:
        return None

    titulo = shapes[0][0]
    m = re.search(r"[-–]\s*([A-Z]{3})\s*$", titulo.strip())
    sigla = m.group(1) if m else None

    # os rótulos STATUS / PRÓXIMOS PASSOS / RISCOS são caixas próprias; o
    # conteúdo são as outras caixas, na mesma ordem. Descarta-se o título, os
    # rótulos e o rodapé da semana.
    rotulos = {chave(r) for _, r in BLOCOS}

    # ⚠️ A TARJA TINHA DE SAIR DAQUI DE QUALQUER JEITO, e isto é um defeito
    # anterior à regra nova: ela não é rótulo nem rodapé, então caía dentro do
    # `corpo` como se fosse conteúdo — virava um item "ATUALIZAR" na lista da
    # área e, pior, podia **deslocar qual caixa é STATUS**, porque os três
    # blocos saem da ORDEM das caixas restantes.
    tem_tarja = any(chave(p[0]) == TARJA and len(p) == 1 for p in shapes[1:])

    corpo = [p for p in shapes[1:]
             if chave(p[0]) not in rotulos
             and not (chave(p[0]) == TARJA and len(p) == 1)
             and not re.match(r"^Semana\s+\d+", p[0], re.I)]
    return sigla, titulo, corpo, tem_tarja


def js(valor):
    if isinstance(valor, str):
        return "'" + valor.replace("\\", "\\\\").replace("'", "\\'") + "'"
    return str(valor)


def escreve(caminho, texto):
    p = pathlib.Path(caminho)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(texto, encoding="utf-8", newline="\n")


zf = zipfile.ZipFile(ARQ)
nomes = sorted([n for n in zf.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)],
               key=lambda n: int(re.search(r"(\d+)", n.split("/")[-1]).group(1)))
assert nomes, "o .pptx não tem slides"

lidos, vazios, sem_sigla, com_tarja, duplicados = {}, [], [], [], []
siglas_tarja = set()
for n in nomes:
    r = le_slide(zf.read(n))
    if not r:
        continue
    sigla, titulo, corpo, tem_tarja = r
    if sigla not in AREAS:
        sem_sigla.append(titulo[:60])
        continue

    # ⚠️ SLIDE COM TARJA É PULADO, E NOMEADO. O bloco da área PERSISTE entre
    # execuções (é o desenho: `apc.js`, `acm.js`, `dti.js` não são regravados
    # quando o slide não vem), então pular mantém a semana anterior — que é
    # exatamente o que a tarja diz que aquele slide ainda é. Pular **calado**
    # faria a área sumir do relatório sem ninguém saber por quê.
    if tem_tarja:
        com_tarja.append("%s (slide %s)" % (sigla, re.search(r"(\d+)", n).group(1)))
        siglas_tarja.add(sigla)
        continue

    # ⚠️ A MESMA SIGLA PODE APARECER DUAS VEZES, e até 09/11/2026 a última
    # vencia em silêncio — `lidos[sigla] = ...` sobrescreve, e os slides são
    # lidos em ordem numérica. No S45 isso faria o painel publicar o slide 10
    # (tarja, conteúdo da semana anterior) por cima do 5. Com a tarja fora, o
    # caso normal já se resolve; se ainda assim vierem dois SEM tarja, fica o
    # primeiro e o segundo é nomeado, porque escolher calado é o que a regra 4
    # proíbe.
    if sigla in lidos:
        duplicados.append("%s (slide %s, ignorado)" % (sigla, re.search(r"(\d+)", n).group(1)))
        continue

    blocos = []
    for i, (rot, _) in enumerate(BLOCOS):
        itens = corpo[i] if i < len(corpo) else []
        blocos.append((rot, itens))
        if not itens:
            vazios.append("%s/%s" % (sigla, rot))
    lidos[sigla] = {"titulo": titulo, "blocos": blocos}

# ⚠️ COM A TARJA, "nenhum slide lido" deixou de querer dizer uma coisa só: ou
# o arquivo não tem área conhecida (defeito), ou **todas** ainda estão por
# atualizar (normal, e o painel mantém a semana anterior). Morrer no segundo
# caso faria a rotina de sexta falhar num arquivo perfeitamente válido.
if not lidos and com_tarja:
    print("nenhuma área atualizada neste arquivo — todas com a tarja ATUALIZAR:")
    print("  %s" % " · ".join(com_tarja))
    print("os blocos da semana anterior ficam, que é o que a tarja diz que eles são.")
    sys.exit(0)

assert lidos, "nenhum slide com sigla conhecida (%s)" % ", ".join(AREAS)

CAB = ("/* Gerado por geradores/gen_staff.py a partir de %s.\n"
       "   Três listas — Status, Próximos passos e Riscos —, que é o que o slide\n"
       "   entrega. Bloco que a área não preencheu vem vazio de propósito. */\n"
       % ARQ.name)

# ⚠️ ÁREA SEM SLIDE FICA EM BRANCO — decisão do Fábio, 25/09/2026, e é o oposto
# do que se fazia antes. Até aqui o bloco anterior era mantido, e a aba passava a
# misturar semanas: em 25/09 o Staff_Template_S39 trouxe só AIP, DRH e DTI, e
# APC e ACM seguiam com o conteúdo da S38 sem nada acusar. Agora elas são
# REGRAVADAS vazias, com `semSlide:true` — o painel mostra a seção vazia (para
# se ver que a área existe e não entregou) e o deck a remove do slide.
# ⚠️ TRÊS ESTADOS, E O DO MEIO É NOVO (09/11/2026). Até aqui havia dois: ou a
# área estava no arquivo, ou não estava e o bloco era **regravado em branco**.
# Com a tarja apareceu um terceiro, e tratar ele como o segundo seria o oposto
# do que a tarja quer dizer:
#
#   no arquivo, sem tarja   → grava o conteúdo novo
#   no arquivo, COM tarja   → **NÃO GRAVA NADA** — o bloco anterior fica intacto
#   fora do arquivo         → grava em branco, com `semSlide`, e avisa
#
# A diferença entre os dois últimos é de significado: "com tarja" é a área
# dizendo *ainda não atualizei*, e o certo é manter o que ela publicou antes;
# "fora do arquivo" é o molde ter deixado a área de fora, e aí esvaziar é o que
# denuncia o buraco. Zerar o primeiro caso teria **apagado ACM e APC do painel**
# na primeira execução com o S45 — conferido antes de mexer.
#
# ⚠️ E a sigla só é pulada se ela NÃO veio por outro slide: no S45 o DRH tem o
# slide 5 (sem tarja) e o 10 (com), e o conteúdo do 5 é que vale.
pular = siglas_tarja - set(lidos)

for sigla in AREAS:
    if sigla not in lidos and sigla not in pular:
        lidos[sigla] = {"titulo": "", "blocos": [(rot, []) for rot, _ in BLOCOS],
                        "semSlide": True}

for sigla, d in lidos.items():
    info = AREAS[sigla]
    # ⚠️ A ORIGEM VAI NO DADO, não só no comentário do topo. Área sem slide na
    # semana mantém o bloco anterior (é o desenho), e então DUAS semanas convivem
    # nesta aba. Sem este campo isso fica invisível, que é o que a regra 5
    # proíbe: em 25/09/2026 o Staff_Template_S39 trouxe só AIP, DRH e DTI, e
    # APC e ACM seguiram na S38 sem nada na tela dizendo.
    linhas = [CAB, "const %s = {" % info["const"],
              "  nome: %s," % js(NOMES[sigla]),
              "  fonte: %s," % js(ARQ.name),
              "  semSlide: %s," % ("true" if d.get("semSlide") else "false"),
              "  topicos: ["]
    # os três blocos saem SEMPRE, mesmo vazios: no painel eles são três colunas
    # lado a lado, e a que some desalinha a linha e esconde que a área não
    # preencheu — que é justamente o que se quer enxergar
    for rot, itens in d["blocos"]:
        linhas.append("    { t:%s, itens:[" % js(rot))
        for it in itens:
            # o risco é o único que ganha marca: é o que o painel destaca
            if rot == "Riscos":
                linhas.append("      { v:%s, risco:true }," % js(it))
            else:
                linhas.append("      %s," % js(it))
        linhas.append("    ] },")
    linhas += ["  ]", "};"]

    if sigla == "DRH":
        # ⚠️ O drh.js NÃO é só do slide: ele carrega o quadro de pessoal (total,
        # diretos, indiretos, CLTs, estagiários...), que vem de outra fonte e é
        # escrito à mão. Regravar o arquivo inteiro apagaria esses números. Por
        # isso o slide entra como uma constante SEPARADA, anexada ao arquivo, e o
        # bloco original fica intacto.
        alvo = pathlib.Path(args.dados) / info["arquivo"]
        atual = alvo.read_text(encoding="utf-8") if alvo.exists() else ""
        marca = "/* ─── destaques do Staff_Template (gerado) ───"
        base = atual.split(marca)[0].rstrip() if marca in atual else atual.rstrip()
        escreve(alvo, base + "\n\n" + marca + " */\n" + "\n".join(linhas[1:]) + "\n")
    else:
        escreve(pathlib.Path(args.dados) / info["arquivo"], "\n".join(linhas) + "\n")

entregues = sorted(s for s, d in lidos.items() if not d.get("semSlide"))
faltam = sorted(s for s, d in lidos.items() if d.get("semSlide"))
print("arquivo:", ARQ.name)
print("slides lidos: %d · áreas: %s" % (len(nomes), ", ".join(entregues)))
for sigla in entregues:
    print("  %-4s %-34s %s" % (sigla, AREAS[sigla]["arquivo"],
          " · ".join("%s %d" % (rot, len(it)) for rot, it in lidos[sigla]["blocos"])))
if faltam:
    print("  ⚠️ sem slide nesta semana: %s — bloco REGRAVADO EM BRANCO (sai do deck"
          " e fica vazio no painel)" % ", ".join(faltam))
if vazios:
    print("  ⚠️ bloco em branco no slide (a área não preencheu): %s" % ", ".join(vazios))
if com_tarja:
    print("  ℹ️  com a tarja ATUALIZAR, ainda por atualizar: %s" % " · ".join(com_tarja))
if pular:
    print("  ℹ️  NÃO REGRAVADAS (o bloco da semana anterior fica intacto): %s"
          % ", ".join(sorted(pular)))
if duplicados:
    print("  ⚠️  sigla repetida sem tarja nos dois slides: %s" % " · ".join(duplicados))
if sem_sigla:
    print("  ⚠️ slide sem sigla conhecida no título: %s" % " | ".join(sem_sigla))
