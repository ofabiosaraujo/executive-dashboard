# -*- coding: utf-8 -*-
"""
medida.py — quantas linhas um texto ocupa numa caixa do .pptx.

⚠️ ISTO EXISTE PORQUE O .pptx NAO RECLAMA. Texto que passa do fim da caixa ele
desenha FORA, sem erro nenhum — e o estouro so aparece quando alguem abre o
slide. A mesma armadilha ja esta registrada no CLAUDE.md para o pptxgenjs do
Weekly Report ("tabela que passa do pe do slide ele desenha fora").

⚠️ E A MEDIDA SAIU DE MEDIR O RENDER, nao de uma conta no papel. A largura
util da Poppins medida pelo FreeType e mais estreita do que a que o PowerPoint
usa (ele aplica kerning, `kern="1200"`): com o fator em X a previsao dava
29 linhas para a coluna STATUS que o render mostra com 26. Varrendo o fator
contra o render do slide publicado, X reproduz as oito quebras exatamente.

⚠️ O FATOR USADO E X, E DE PROPOSITO. Ele fica ABAIXO do aferido, ou seja,
preve mais linhas do que o PowerPoint vai desenhar. Errar para mais custa uma
linha de folga; errar para menos publica um slide com texto cortado, que e o
que isto existe para impedir.
"""
import os

FATOR_AFERIDO = 1.08   # reproduz o render exatamente
FATOR = 1.04           # o que se usa: pessimista de proposito
DPI = 96.0

_DIRS = [
    os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "Windows", "Fonts"),
    os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts"),
]

_cache = {}


def _fonte(pt, bold=False, italic=False):
    chave = (round(pt, 2), bold, italic)
    if chave in _cache:
        return _cache[chave]
    from PIL import ImageFont
    nome = "Poppins-" + ("BoldItalic" if bold and italic else
                         "Bold" if bold else
                         "Italic" if italic else "Regular") + ".ttf"
    px = max(1, int(round(pt * DPI / 72.0)))
    for d in _DIRS:
        caminho = os.path.join(d, nome)
        if os.path.exists(caminho):
            f = ImageFont.truetype(caminho, px)
            _cache[chave] = f
            return f
    raise SystemExit("Poppins nao encontrada (%s). Sem ela nao da para medir o "
                     "slide, e medir e o que impede o texto de sair cortado." % nome)


def linhas_do_paragrafo(runs, pt, larg_in, fator=FATOR):
    """runs: [(texto, negrito), ...]. Devolve o numero de linhas renderizadas."""
    larg_px = larg_in * DPI * fator
    palavras = []
    for txt, bold in runs:
        partes = txt.split(" ")
        for i, p in enumerate(partes):
            if p == "" and i > 0:
                continue
            palavras.append((p, bold))
    if not palavras:
        return 1
    esp = _fonte(pt).getlength(" ")
    linhas, atual, primeiro = 1, 0.0, True
    for p, bold in palavras:
        w = _fonte(pt, bold).getlength(p)
        add = w if primeiro else esp + w
        if not primeiro and atual + add > larg_px:
            linhas += 1
            atual = w
        else:
            atual += add
        primeiro = False
    return linhas


def medir_paragrafos(paragrafos, pt, larg_in, espaco_pt=0.0, fator=FATOR):
    """Devolve (linhas, altura_em_polegadas).

       `espaco_pt` e o space_before de cada paragrafo menos o primeiro. Aceita
       um numero (o mesmo para todos) ou uma lista do tamanho de `paragrafos` —
       a linha de fecho leva mais ar que os clientes, e a conta da altura tem
       de saber disso ou a trava mede uma coisa e o slide desenha outra."""
    if not isinstance(espaco_pt, (list, tuple)):
        espaco_pt = [espaco_pt] * len(paragrafos)
    alt_linha = pt * 1.2 / 72.0
    linhas = 0
    altura = 0.0
    for k, runs in enumerate(paragrafos):
        n = linhas_do_paragrafo(runs, pt, larg_in, fator)
        linhas += n
        altura += n * alt_linha
        if k:
            altura += espaco_pt[k] / 72.0
    return linhas, altura
