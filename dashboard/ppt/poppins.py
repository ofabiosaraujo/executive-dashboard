# -*- coding: utf-8 -*-
"""Troca a fonte padrão dos gráficos de um .pptx para Poppins.

O pptxgenjs escreve `<a:latin typeface="Arial"/>` no `<c:txPr>` de todo gráfico
e não expõe opção para mudar isso — `fontFace` nas options do addChart não chega
lá. Sem esta passada, a pizza do slide 2 sai inteira em Arial e as barras dos
slides 3 e 7 ficam com Arial como fonte padrão do gráfico.

Uso: python3 ppt/poppins.py <arquivo.pptx> [fonte]
"""
import re, shutil, sys, zipfile, pathlib

ALVO = sys.argv[1] if len(sys.argv) > 1 else None
FONTE = sys.argv[2] if len(sys.argv) > 2 else 'Poppins'
if not ALVO:
    sys.exit('uso: poppins.py <arquivo.pptx> [fonte]')

p = pathlib.Path(ALVO)
tmp = p.with_suffix('.tmp.pptx')
padrao = re.compile(r'(<a:latin\s+typeface=")([^"]*)(")')
trocas = 0

antes = p.stat().st_size
with zipfile.ZipFile(p) as zin, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        dados = zin.read(item.filename)
        if item.filename.startswith('ppt/charts/') and item.filename.endswith('.xml'):
            txt = dados.decode('utf-8')
            txt, n = padrao.subn(lambda m: m.group(1) + FONTE + m.group(3), txt)
            trocas += n
            dados = txt.encode('utf-8')
        # ⚠️ O `ZIP_DEFLATED` DO CONSTRUTOR NÃO VALIA NADA AQUI (08/10/2026).
        # `writestr` recebendo um ZipInfo usa o `compress_type` DELE, e o item
        # vinha do arquivo do pptxgenjs, que grava tudo STORED. Resultado: os
        # .pptx saíam sem compressão nenhuma — o relatório do DRH, que é só
        # texto e tabela, pesava X MB, e cada um deles entra no HTML em
        # base64 (+33%). Com deflate ele cai para ~160 KB.
        item.compress_type = zipfile.ZIP_DEFLATED
        zout.writestr(item, dados)

shutil.move(str(tmp), str(p))
depois = p.stat().st_size

# confere que não sobrou nenhuma outra fonte nos gráficos e nos slides
resto = {}
with zipfile.ZipFile(p) as z:
    for n in z.namelist():
        if n.endswith('.xml') and (n.startswith('ppt/charts/chart') or n.startswith('ppt/slides/slide')):
            for f in re.findall(r'typeface="([^"]*)"', z.read(n).decode('utf-8')):
                if f != FONTE:
                    resto[f] = resto.get(f, 0) + 1
print('  %s: %d referências de fonte trocadas nos gráficos' % (p.name, trocas))
print('  compactado: %.0f KB → %.0f KB' % (antes / 1024, depois / 1024))
print('  fontes fora de %s em slides e gráficos: %s' % (FONTE, resto or 'nenhuma'))
if resto:
    sys.exit(1)
