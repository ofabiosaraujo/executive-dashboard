# -*- coding: utf-8 -*-
"""Lê o PREENCHIMENTO de algumas colunas de uma aba, direto do XML do .xlsx.

⚠️ EXISTE PARA O TEMPO, E O TEMPO AQUI ERA ABSURDO. O `gen_rampa.py` precisa da
cor da célula (regra 7: cor é dado), e cor só existe no modo normal do openpyxl
— `read_only=True` não carrega estilo. Só que o modo normal materializa TODA
célula da planilha como objeto Python, com estilo junto: em 08/10/2026 a leitura
da rampa passava de **uma hora**, e era quase todo o tempo da atualização
diária.

Mas o gerador não precisa do estilo de toda célula: precisa de DUAS colunas.
Este módulo devolve exatamente isso, lendo o XML que já está dentro do arquivo:

    xl/styles.xml      <cellXfs> → fillId de cada índice de estilo
                       <fills>   → patternType e fgColor de cada fill
    xl/worksheets/N.xml  o atributo `s=` de cada célula das colunas pedidas

Com isso o gerador abre a planilha em `read_only=True` para os VALORES (rápido)
e pega as cores daqui. O resultado é idêntico — há um `--conferir` no fim deste
arquivo que compara as duas leituras célula a célula.

Não tenta ser um leitor de estilos completo: só `patternType`, `fgColor/@rgb`,
`@theme` e `@tint`, que é o que `familia_cor()` e `cor_rampa()` olham.
"""

import re
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
NSR = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
NSPR = "{http://schemas.openxmlformats.org/package/2006/relationships}"


class Cor(object):
    """O que `familia_cor()` e `cor_rampa()` leem de uma célula pintada.

    Os mesmos nomes do openpyxl de propósito: assim as duas funções servem para
    esta leitura e para a antiga sem um `if` no meio."""
    __slots__ = ("fill_type", "rgb", "theme", "tint")

    def __init__(self, fill_type=None, rgb=None, theme=None, tint=0.0):
        self.fill_type = fill_type
        self.rgb = rgb
        self.theme = theme
        self.tint = tint


SEM_COR = Cor()


def _col_idx(ref):
    """'BC12' → 54 (0-based). O índice da coluna, da referência da célula."""
    n = 0
    for ch in ref:
        if ch.isdigit():
            break
        n = n * 26 + (ord(ch.upper()) - 64)
    return n - 1


def _fills(z):
    """índice de estilo → Cor, lendo styles.xml."""
    try:
        raiz = ET.fromstring(z.read("xl/styles.xml"))
    except KeyError:
        return []
    fills = []
    bloco = raiz.find(NS + "fills")
    for f in (bloco if bloco is not None else []):
        pf = f.find(NS + "patternFill")
        if pf is None:
            fills.append(Cor())
            continue
        fg = pf.find(NS + "fgColor")
        tint = 0.0
        rgb = tema = None
        if fg is not None:
            rgb = fg.get("rgb")
            tema = fg.get("theme")
            tema = int(tema) if tema is not None else None
            try:
                tint = float(fg.get("tint") or 0)
            except ValueError:
                tint = 0.0
        fills.append(Cor(pf.get("patternType"), rgb, tema, tint))

    # cellXfs: o índice que a célula carrega em `s=` aponta para aqui
    xfs = raiz.find(NS + "cellXfs")
    por_estilo = []
    for xf in (xfs if xfs is not None else []):
        try:
            fid = int(xf.get("fillId") or 0)
        except ValueError:
            fid = 0
        por_estilo.append(fills[fid] if fid < len(fills) else SEM_COR)
    return por_estilo


def _caminho_aba(z, aba):
    """o xl/worksheets/*.xml da aba, pelo NOME — nunca pela ordem dos arquivos.

    sheet1.xml não é a primeira aba: a ordem dos arquivos no zip não tem relação
    com a ordem nem com o nome das abas. O caminho sai do workbook.xml mais o
    .rels, que é o que o próprio Excel usa."""
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rid = None
    for sh in wb.iter(NS + "sheet"):
        if sh.get("name") == aba:
            rid = sh.get(NSR + "id")
            break
    if rid is None:
        raise KeyError("aba %r não existe no .xlsx" % aba)
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    for rel in rels:
        if rel.get("Id") == rid:
            alvo = rel.get("Target")
            return alvo[1:] if alvo.startswith("/") else (
                alvo if alvo.startswith("xl/") else "xl/" + alvo)
    raise KeyError("relacionamento %r não encontrado" % rid)


def fills_de(caminho, aba, colunas):
    """{linha(1-based): {índice da coluna: Cor}} para as colunas pedidas.

    `colunas` é um conjunto de índices 0-based. Linha sem nenhuma das colunas
    pintadas simplesmente não aparece no resultado — quem chama trata a falta
    como "sem preenchimento", que é o mesmo que o openpyxl devolveria."""
    colunas = set(colunas)
    if not colunas:
        return {}
    with zipfile.ZipFile(caminho) as z:
        por_estilo = _fills(z)
        alvo = _caminho_aba(z, aba)
        fora = {}
        with z.open(alvo) as fh:
            linha = 0
            for ev, el in ET.iterparse(fh, events=("start", "end")):
                if ev == "start" and el.tag == NS + "row":
                    try:
                        linha = int(el.get("r") or (linha + 1))
                    except ValueError:
                        linha += 1
                elif ev == "end" and el.tag == NS + "c":
                    ref = el.get("r")
                    ci = _col_idx(ref) if ref else None
                    if ci in colunas:
                        try:
                            si = int(el.get("s") or 0)
                        except ValueError:
                            si = 0
                        c = por_estilo[si] if si < len(por_estilo) else SEM_COR
                        fora.setdefault(linha, {})[ci] = c
                    el.clear()
                elif ev == "end" and el.tag == NS + "row":
                    el.clear()
    return fora


# --------------------------------------------------------------- conferência
def _conferir(caminho, aba, colunas):
    """Compara esta leitura com a do openpyxl, célula a célula.

    É o teste que autoriza a troca: se um dia o formato mudar, isto acusa antes
    de o painel publicar uma contagem de cor errada."""
    import time
    import openpyxl

    t0 = time.time()
    rapido = fills_de(caminho, aba, colunas)
    t_rapido = time.time() - t0

    t0 = time.time()
    wb = openpyxl.load_workbook(caminho, data_only=True)
    ws = wb[aba]
    t_lento = time.time() - t0

    difs = 0
    n = 0
    for row in ws.iter_rows():
        for c in row:
            ci = c.column - 1
            if ci not in colunas:
                continue
            n += 1
            meu = rapido.get(c.row, {}).get(ci, SEM_COR)
            fl = c.fill
            tipo = fl.fill_type if fl is not None else None
            sc = fl.start_color if fl is not None else None
            rgb = sc.rgb if sc is not None and isinstance(sc.rgb, str) else None
            tema = getattr(sc, "theme", None) if sc is not None else None
            tema = tema if isinstance(tema, int) else None
            try:
                tint = float(getattr(sc, "tint", 0) or 0) if sc is not None else 0.0
            except (TypeError, ValueError):
                tint = 0.0
            if (meu.fill_type != tipo or meu.rgb != rgb or meu.theme != tema
                    or abs((meu.tint or 0) - tint) > 1e-9):
                difs += 1
                if difs <= 8:
                    print("  dif linha %d col %d: xml=(%s,%s,%s,%s) openpyxl=(%s,%s,%s,%s)"
                          % (c.row, ci, meu.fill_type, meu.rgb, meu.theme, meu.tint,
                             tipo, rgb, tema, tint))
    wb.close()
    print("células conferidas: %d · divergentes: %d" % (n, difs))
    print("xml: %.1fs · openpyxl (modo normal): %.1fs · %.0fx mais rápido"
          % (t_rapido, t_lento, (t_lento / t_rapido) if t_rapido else 0))
    return difs


if __name__ == "__main__":
    import sys
    if len(sys.argv) < 4:
        raise SystemExit("uso: cores_xlsx.py <arquivo.xlsx> <aba> <col0,col1,...>")
    cols = [int(x) for x in sys.argv[3].split(",")]
    raise SystemExit(1 if _conferir(sys.argv[1], sys.argv[2], cols) else 0)
