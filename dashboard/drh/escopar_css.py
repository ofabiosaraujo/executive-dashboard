#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Escopa o CSS do Painel de Rampa DRH sob #pane-drh, para conviver com o CSS
de outro dashboard.

  python3 escopar_css.py [origem.html] [destino.css]

Regras (na ordem em que sao aplicadas a cada regra de nivel superior):

  @font-face          -> removido (o dashboard de destino ja embute Poppins)
  @keyframes          -> preservado intocado
  @media / @supports  -> bloco preservado, seletores de dentro escopados
  :root{...}          -> #pane-drh{...}  (as variaveis seguem por heranca)
  html / body         -> declaracoes de pagina (fundo, margin, padding...)
                         descartadas; o que sobra (font-family, etc.) vai
                         para #pane-drh
  a, b {...}          -> #pane-drh a, #pane-drh b {...}

Nada e minificado; nenhuma propriedade e reescrita. So o seletor muda.
"""
import re
import sys

ESCOPO = '#pane-drh'

# Regras cujo seletor e exatamente um destes sao tratadas como "regra de pagina".
SELETORES_PAGINA = {'html', 'body', ':root', '*|html', '*|body'}

# Declaracoes que uma regra de pagina NAO pode levar para dentro da aba:
# elas pintam/posicionam a pagina inteira.
PROPS_PAGINA_DESCARTE = re.compile(
    r'^(background|margin|padding|min-height|height|width|min-width|max-width'
    r'|overflow|position|inset|top|right|bottom|left|display)\b')

AT_INTOCADOS = ('keyframes',)          # copiados byte a byte
AT_REMOVIDOS = ('font-face',)          # apagados
AT_ANINHADOS = ('media', 'supports', 'container', 'layer', 'scope')


# --------------------------------------------------------------- tokenizacao
def fatiar(css):
    """Quebra um bloco CSS na lista de regras de nivel superior.

    Devolve tuplas ('at', nome, prelude, corpo, bruto) para at-rules com bloco,
    ('at-simples', bruto) para at-rules sem bloco (@import, @charset),
    ('regra', seletores, corpo) para regras normais e
    ('bruto', texto) para comentarios / espaco em branco entre elas.
    """
    saida, i, n, buffer_ = [], 0, len(css), []

    def despeja():
        if buffer_:
            texto = ''.join(buffer_)
            if texto.strip():
                saida.append(('bruto', texto))
            elif texto:
                saida.append(('espaco', texto))
            buffer_.clear()

    while i < n:
        c = css[i]
        if c == '/' and css.startswith('/*', i):
            fim = css.find('*/', i + 2)
            fim = n if fim == -1 else fim + 2
            buffer_.append(css[i:fim])
            i = fim
            continue
        if c in ' \t\r\n':
            buffer_.append(c)
            i += 1
            continue
        # inicio de uma regra: le o prelude ate '{' ou ';'
        despeja()
        j, prelude = i, []
        while j < n and css[j] not in '{;':
            if css[j] == '/' and css.startswith('/*', j):
                fim = css.find('*/', j + 2)
                fim = n if fim == -1 else fim + 2
                prelude.append(css[j:fim])
                j = fim
                continue
            if css[j] in '"\'':
                fim = fim_string(css, j)
                prelude.append(css[j:fim])
                j = fim
                continue
            prelude.append(css[j])
            j += 1
        texto_prelude = ''.join(prelude)
        if j >= n:
            saida.append(('bruto', texto_prelude))
            break
        if css[j] == ';':                                  # @import, @charset
            saida.append(('at-simples', texto_prelude + ';'))
            i = j + 1
            continue
        fim_corpo = fim_bloco(css, j)                      # css[j] == '{'
        corpo = css[j + 1:fim_corpo - 1]
        bruto = css[i:fim_corpo]
        p = texto_prelude.strip()
        if p.startswith('@'):
            nome = re.match(r'@([-\w]+)', p)
            saida.append(('at', (nome.group(1).lower() if nome else ''),
                          p, corpo, bruto))
        else:
            saida.append(('regra', p, corpo))
        i = fim_corpo
    despeja()
    return saida


def fim_string(css, i):
    aspas, j = css[i], i + 1
    while j < len(css):
        if css[j] == '\\':
            j += 2
            continue
        if css[j] == aspas:
            return j + 1
        j += 1
    return len(css)


def fim_bloco(css, i):
    """i aponta para '{'; devolve o indice logo apos o '}' correspondente."""
    nivel, j = 0, i
    while j < len(css):
        c = css[j]
        if c == '/' and css.startswith('/*', j):
            fim = css.find('*/', j + 2)
            j = len(css) if fim == -1 else fim + 2
            continue
        if c in '"\'':
            j = fim_string(css, j)
            continue
        if c == '{':
            nivel += 1
        elif c == '}':
            nivel -= 1
            if nivel == 0:
                return j + 1
        j += 1
    return len(css)


def dividir_virgulas(seletores):
    """Divide uma lista de seletores nas virgulas de nivel superior."""
    partes, atual, nivel, i = [], [], 0, 0
    while i < len(seletores):
        c = seletores[i]
        if c == '/' and seletores.startswith('/*', i):
            fim = seletores.find('*/', i + 2)
            fim = len(seletores) if fim == -1 else fim + 2
            atual.append(seletores[i:fim])
            i = fim
            continue
        if c in '"\'':
            fim = fim_string(seletores, i)
            atual.append(seletores[i:fim])
            i = fim
            continue
        if c in '([':
            nivel += 1
        elif c in ')]':
            nivel -= 1
        if c == ',' and nivel == 0:
            partes.append(''.join(atual))
            atual = []
        else:
            atual.append(c)
        i += 1
    partes.append(''.join(atual))
    return [p.strip() for p in partes if p.strip()]


# ---------------------------------------------------------------- transforma
def escopar_um(sel):
    """Escopa um unico seletor (sem virgulas)."""
    if sel in (':root', 'html', 'body'):
        return ESCOPO
    # :root.tema / html.dark / body.x  -> as classes viram do proprio painel
    m = re.match(r'^(:root|html|body)(?=[.:#\[])(.*)$', sel, re.S)
    if m:
        return ESCOPO + m.group(2)
    if sel.startswith(ESCOPO):
        return sel
    return ESCOPO + ' ' + sel


def escopar_seletores(seletores):
    return ', '.join(escopar_um(s) for s in dividir_virgulas(seletores))


def dividir_declaracoes(corpo):
    """Quebra o corpo de uma regra nas declaracoes de nivel superior."""
    decls, atual, nivel, i = [], [], 0, 0
    while i < len(corpo):
        c = corpo[i]
        if c == '/' and corpo.startswith('/*', i):
            fim = corpo.find('*/', i + 2)
            fim = len(corpo) if fim == -1 else fim + 2
            atual.append(corpo[i:fim])
            i = fim
            continue
        if c in '"\'':
            fim = fim_string(corpo, i)
            atual.append(corpo[i:fim])
            i = fim
            continue
        if c == '(':
            nivel += 1
        elif c == ')':
            nivel -= 1
        if c == ';' and nivel == 0:
            decls.append(''.join(atual))
            atual = []
        else:
            atual.append(c)
        i += 1
    if ''.join(atual).strip():
        decls.append(''.join(atual))
    return decls


def limpar_pagina(corpo):
    """Tira de uma regra html/body o que so faz sentido na pagina inteira."""
    mantidas, descartadas = [], []
    for d in dividir_declaracoes(corpo):
        nome = d.strip().lstrip('*_')
        nome = re.sub(r'^/\*.*?\*/\s*', '', nome, flags=re.S)
        if PROPS_PAGINA_DESCARTE.match(nome):
            descartadas.append(d.strip())
        else:
            mantidas.append(d)
    return mantidas, descartadas


def transformar(css, dentro_de_media=False):
    saida, relato = [], []
    for item in fatiar(css):
        tipo = item[0]
        if tipo in ('bruto', 'espaco'):
            saida.append(item[1])
        elif tipo == 'at-simples':
            saida.append(item[1])
        elif tipo == 'at':
            _, nome, prelude, corpo, bruto = item
            if nome in AT_REMOVIDOS:
                relato.append('removido @%s' % nome)
                continue
            if nome in AT_INTOCADOS or nome.endswith('keyframes'):
                saida.append(bruto)
            elif nome in AT_ANINHADOS:
                interno, sub = transformar(corpo, True)
                relato.extend(sub)
                saida.append(prelude + '{' + interno + '}')
            else:
                saida.append(bruto)
        else:
            _, seletores, corpo = item
            partes = dividir_virgulas(seletores)
            eh_pagina = partes and all(
                p in SELETORES_PAGINA for p in partes)
            if eh_pagina and set(partes) - {':root'}:
                mantidas, fora = limpar_pagina(corpo)
                if fora:
                    relato.append('%s: descartado %s'
                                  % (seletores, '; '.join(fora)))
                if not mantidas:
                    relato.append('%s: regra inteira removida' % seletores)
                    continue
                saida.append(ESCOPO + '{' + ';'.join(mantidas) + '}')
            else:
                saida.append(escopar_seletores(seletores) + '{' + corpo + '}')
    return ''.join(saida), relato


def extrair_css(texto):
    """Pega o conteudo de todos os <style> de um HTML; se nao houver, o texto."""
    blocos = re.findall(r'<style[^>]*>(.*?)</style>', texto, re.S | re.I)
    return '\n'.join(blocos) if blocos else texto


def main():
    origem = sys.argv[1] if len(sys.argv) > 1 else (
        '/root/.claude/uploads/00000000-0000-0000-0000-000000000000/'
        '6ad4c226-Painel_Rampa_DRH.html')
    destino = sys.argv[2] if len(sys.argv) > 2 else 'rampa_estilo.css'
    bruto = extrair_css(open(origem, encoding='utf-8').read())
    css, relato = transformar(bruto)
    cabecalho = ('/* Painel de Rampa DRH - CSS escopado sob %s.\n'
                 '   Gerado por escopar_css.py; nao editar a mao. */\n'
                 % ESCOPO)
    open(destino, 'w', encoding='utf-8').write(cabecalho + css.strip() + '\n')
    for linha in relato:
        print('  .. ' + linha)
    print('escrito %s (%d bytes)' % (destino, len(cabecalho) + len(css.strip()) + 1))


if __name__ == '__main__':
    main()
