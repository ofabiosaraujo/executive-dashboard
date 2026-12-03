"""Junta vários exports parciais da PEA num arquivo só, igual ao que o Prophix
teria entregado de uma vez.

    python geradores/pea_juntar.py --saida "PEA Projetos Ativos 20261104.xlsx" \
                                   parte1.xlsx parte2.xlsx parte3.xlsx

⚠️ POR QUE ISTO EXISTE. O export do Prophix é um pedido só, e ele falha por
inteiro: em 04/11/2026 a PEA dos ativos passou de 19 para **46 projetos** e
parou de ser entregue — três tentativas, sete minutos cada, nenhum arquivo —
enquanto a do DOM, de 7 abas, chegava no mesmo dia e na mesma sessão. Pedir 46
abas de uma vez é uma aposta de tudo ou nada numa plataforma que o Fábio já
descrevia em setembro como *"às vezes simplesmente não acontece"*.

Em lotes, só o lote que falhou se repete — e um projeto que quebre a geração
aparece, porque ele fica sozinho no lote que nunca vem.

⚠️ O QUE O ARQUIVO JUNTADO PRECISA TER é exatamente o que o `gen_proj_ativos.py`
lê: uma aba `Table of Contents` com, a partir da linha 7, `(aba, projeto,
extensão)`, e uma aba de dados por linha dessas. Nada de estilo entra na conta —
este arquivo guarda **valores**, que é o que os geradores de PEA leem.

⚠️ E OS NOMES DE ABA COLIDEM ENTRE AS PARTES: toda parte começa em `Sheet2`.
Por isso a junção renumera as abas e **reescreve a coluna 1 do índice** junto;
copiar as abas sem mexer no índice deixaria o índice apontando para a aba de
outro projeto, calado.

Códigos de saída: 0 juntou · 3 nenhuma parte · 1 as partes se contradizem.
"""
import argparse
import io
import pathlib
import sys

import openpyxl

LINHA_ITENS = 7          # o índice começa aqui, nas três colunas (aba, nome, ext)
COL_ABA, COL_NOME, COL_EXT = 1, 2, 3


def lim(v):
    return str(v).strip() if v is not None else ''


def itens_do_indice(wb, origem):
    """As (aba, projeto, extensão) de uma parte, por rótulo e nunca por posição."""
    if 'Table of Contents' not in wb.sheetnames:
        raise SystemExit('%s não tem "Table of Contents"' % origem)
    toc = wb['Table of Contents']
    out = []
    for r in range(LINHA_ITENS, toc.max_row + 1):
        aba = lim(toc.cell(r, COL_ABA).value)
        nome = lim(toc.cell(r, COL_NOME).value)
        ext = lim(toc.cell(r, COL_EXT).value)
        if not (aba and nome):
            continue
        if aba not in wb.sheetnames:
            # o índice citando aba que não veio é defeito da parte, não nosso
            print('  ⚠ %s: "%s" está no índice e não tem aba' % (origem, nome))
            continue
        out.append((aba, nome, ext))
    return out


def copiar_aba(origem, destino):
    for linha in origem.iter_rows():
        for c in linha:
            if c.value is not None:
                destino.cell(c.row, c.column).value = c.value


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('partes', nargs='*', help='os .xlsx parciais, na ordem')
    ap.add_argument('--saida', required=True)
    a = ap.parse_args()

    partes = [pathlib.Path(x) for x in a.partes]
    faltando = [p for p in partes if not p.is_file()]
    if faltando:
        print('parte ausente: %s' % ', '.join(p.name for p in faltando), file=sys.stderr)
        return 3
    if not partes:
        print('nenhuma parte para juntar', file=sys.stderr)
        return 3

    saida = openpyxl.Workbook()
    toc = saida.active
    toc.title = 'Table of Contents'

    vistos = {}      # projeto|extensão → de que parte veio
    linha = LINHA_ITENS
    n_abas = 0

    for parte in partes:
        # ⚠️ ABERTO COMO BYTES, NUNCA PELO CAMINHO: as partes chegam como
        # `<nome>.xlsx.loteN.parcial` (o sufixo as esconde dos geradores, regra 2)
        # e o openpyxl recusa pelo caminho tudo o que não termina em .xlsx. Foi
        # assim que a primeira junção de verdade morreu, em 01/12/2026, com as
        # dez partes já baixadas.
        wb = openpyxl.load_workbook(io.BytesIO(parte.read_bytes()), data_only=True)
        itens = itens_do_indice(wb, parte.name)
        print('  %-44s %d aba(s)' % (parte.name[:44], len(itens)))
        for aba, nome, ext in itens:
            chave = '%s|%s' % (nome, ext)
            # ⚠️ REPETIDO NÃO É ESCOLHIDO EM SILÊNCIO (regra 4): duas partes com
            # a mesma combinação querem dizer lotes mal divididos, e ficar com
            # uma das duas esconderia isso.
            if chave in vistos:
                print('a combinação "%s" veio em %s e em %s'
                      % (chave, vistos[chave], parte.name), file=sys.stderr)
                return 1
            vistos[chave] = parte.name

            n_abas += 1
            nova = saida.create_sheet('Sheet%d' % (n_abas + 1))
            copiar_aba(wb[aba], nova)
            toc.cell(linha, COL_ABA).value = nova.title
            toc.cell(linha, COL_NOME).value = nome
            toc.cell(linha, COL_EXT).value = ext
            linha += 1
        wb.close()

    if not n_abas:
        print('as partes não trouxeram aba nenhuma', file=sys.stderr)
        return 1

    # o cabeçalho que o gerador não lê, mas que faz o arquivo se explicar sozinho
    toc.cell(1, COL_ABA).value = 'Owner:'
    toc.cell(1, COL_EXT).value = 'juntado de %d parte(s) por pea_juntar.py' % len(partes)
    toc.cell(6, COL_NOME).value = 'Projeto PEA'
    toc.cell(6, COL_EXT).value = 'Extensão PEA'

    pathlib.Path(a.saida).parent.mkdir(parents=True, exist_ok=True)
    saida.save(a.saida)
    print('juntado: %s (%d abas de %d partes)' % (a.saida, n_abas, len(partes)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
