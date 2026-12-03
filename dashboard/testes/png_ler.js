/* ---------------------------------------------------------------------------
   png_ler.js — decodifica o PNG que o `page.screenshot()` devolve.

   Existe porque o diff de pixel da migração para Vue precisa COMPARAR imagens, e
   o `report/png.js` deste projeto só CODIFICA (ele tem `codificar()`, `crc32()` e
   a classe `Tela`, e nenhum caminho de leitura).

   ⚠️ SEM DEPENDÊNCIA NOVA, de propósito: o `zlib` do Node faz o `inflate`, e o
   desfiltro por scanline é o que está escrito aqui. Instalar `pngjs` resolveria
   em uma linha e passaria a ser mais uma coisa que a rotina precisa todo dia —
   e o Chromium do Playwright já não baixa nesta rede.

   ⚠️ O DESFILTRO É A PARTE QUE SAI ERRADA EM SILÊNCIO, e há uma armadilha
   específica neste repositório: o `report/png.js` grava **só filtro 0**, então um
   teste de ida e volta contra ele PASSA com um decodificador que esqueceu o
   desfiltro — e esse decodificador devolve lixo em cima de qualquer PNG do
   Chromium, que usa os filtros 1–4 linha a linha. Por isso o autoteste que vale
   é o segundo (ver `--autoteste`): fotografar uma cor conhecida e conferir o
   pixel.
--------------------------------------------------------------------------- */
'use strict';

const zlib = require('zlib');

const ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/* canais por pixel, por color type do PNG */
const CANAIS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/**
 * Lê um PNG e devolve `{w, h, canais, rgba}`.
 *
 * `rgba` é sempre 4 bytes por pixel, mesmo quando o arquivo é RGB — assim quem
 * compara não precisa saber de color type.
 *
 * ⚠️ FALHA ALTO no que não suporta, em vez de devolver imagem torta. Entrelaçado
 * (Adam7) e bit depth diferente de 8 não aparecem no `page.screenshot()`, mas se
 * um dia aparecerem é melhor um erro com nome do que um diff de milhares de
 * pixels que ninguém consegue explicar.
 */
function ler(buf) {
  if (!Buffer.isBuffer(buf)) throw new TypeError('png_ler: esperava um Buffer');
  if (buf.length < 8 || !buf.subarray(0, 8).equals(ASSINATURA)) {
    throw new Error('png_ler: nao e um PNG (assinatura)');
  }

  let w = 0, h = 0, prof = 0, tipo = -1, entrelacado = 0;
  let paleta = null;
  // ⚠️ OS `IDAT` PODEM SER VÁRIOS, e o `inflate` tem de rodar sobre a
  // CONCATENAÇÃO deles, nunca bloco a bloco: o fluxo deflate atravessa a
  // fronteira entre chunks. O Chromium parte em pedaços de 64 KB, então uma
  // tela cheia sempre cai neste caso.
  const pedacos = [];

  let i = 8;
  while (i + 8 <= buf.length) {
    const tam = buf.readUInt32BE(i);
    const nome = buf.toString('ascii', i + 4, i + 8);
    const dados = buf.subarray(i + 8, i + 8 + tam);

    if (nome === 'IHDR') {
      w = dados.readUInt32BE(0);
      h = dados.readUInt32BE(4);
      prof = dados[8];
      tipo = dados[9];
      entrelacado = dados[12];
    } else if (nome === 'PLTE') {
      paleta = Buffer.from(dados);
    } else if (nome === 'IDAT') {
      pedacos.push(dados);
    } else if (nome === 'IEND') {
      break;
    }

    i += 12 + tam;          // 4 tamanho + 4 nome + dados + 4 CRC
  }

  if (!w || !h) throw new Error('png_ler: IHDR ausente ou vazio');
  if (prof !== 8) throw new Error('png_ler: bit depth ' + prof + ' nao suportado (so 8)');
  if (entrelacado) throw new Error('png_ler: PNG entrelacado (Adam7) nao suportado');
  if (!(tipo in CANAIS)) throw new Error('png_ler: color type ' + tipo + ' desconhecido');
  if (tipo === 3 && !paleta) throw new Error('png_ler: color type 3 sem PLTE');
  if (!pedacos.length) throw new Error('png_ler: nenhum IDAT');

  const canais = CANAIS[tipo];
  const cru = zlib.inflateSync(Buffer.concat(pedacos));

  const passo = w * canais;                 // bytes de uma linha, sem o filtro
  const esperado = (passo + 1) * h;         // +1 do byte de filtro por linha
  if (cru.length < esperado) {
    throw new Error('png_ler: dados de menos (' + cru.length + ' < ' + esperado + ')');
  }

  // --- desfiltro -----------------------------------------------------------
  // Cada linha começa com um byte dizendo o filtro dela, e os filtros 2..4
  // dependem da linha ANTERIOR já desfiltrada — por isso o desfiltro é
  // sequencial e não dá para paralelizar por linha.
  const linhas = Buffer.alloc(passo * h);
  const bpp = canais;                       // bytes por pixel (depth 8)

  for (let y = 0; y < h; y++) {
    const filtro = cru[y * (passo + 1)];
    const ent = cru.subarray(y * (passo + 1) + 1, y * (passo + 1) + 1 + passo);
    const saiY = y * passo;
    const acimaY = saiY - passo;

    for (let x = 0; x < passo; x++) {
      const bruto = ent[x];
      const a = x >= bpp ? linhas[saiY + x - bpp] : 0;        // à esquerda
      const b = y > 0 ? linhas[acimaY + x] : 0;               // acima
      const c = (x >= bpp && y > 0) ? linhas[acimaY + x - bpp] : 0;  // diagonal

      let v;
      switch (filtro) {
        case 0: v = bruto; break;                       // None
        case 1: v = bruto + a; break;                   // Sub
        case 2: v = bruto + b; break;                   // Up
        case 3: v = bruto + ((a + b) >> 1); break;      // Average
        case 4: {                                       // Paeth
          const p = a + b - c;
          const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v = bruto + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c));
          break;
        }
        default:
          throw new Error('png_ler: filtro ' + filtro + ' invalido na linha ' + y);
      }
      linhas[saiY + x] = v & 0xff;
    }
  }

  // --- normaliza para RGBA -------------------------------------------------
  const rgba = Buffer.alloc(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    const s = p * canais, d = p * 4;
    if (tipo === 6) {                                   // RGBA
      rgba[d] = linhas[s]; rgba[d + 1] = linhas[s + 1];
      rgba[d + 2] = linhas[s + 2]; rgba[d + 3] = linhas[s + 3];
    } else if (tipo === 2) {                            // RGB
      rgba[d] = linhas[s]; rgba[d + 1] = linhas[s + 1];
      rgba[d + 2] = linhas[s + 2]; rgba[d + 3] = 255;
    } else if (tipo === 0) {                            // cinza
      rgba[d] = rgba[d + 1] = rgba[d + 2] = linhas[s]; rgba[d + 3] = 255;
    } else if (tipo === 4) {                            // cinza + alfa
      rgba[d] = rgba[d + 1] = rgba[d + 2] = linhas[s]; rgba[d + 3] = linhas[s + 1];
    } else {                                            // 3 — paleta
      const k = linhas[s] * 3;
      rgba[d] = paleta[k]; rgba[d + 1] = paleta[k + 1];
      rgba[d + 2] = paleta[k + 2]; rgba[d + 3] = 255;
    }
  }

  return { w, h, canais, rgba };
}

/** O pixel (x,y) como `[r,g,b,a]`. Para afirmar cor em teste. */
function pixel(img, x, y) {
  const d = (y * img.w + x) * 4;
  return [img.rgba[d], img.rgba[d + 1], img.rgba[d + 2], img.rgba[d + 3]];
}

module.exports = { ler, pixel };

/* ═══ autoteste ════════════════════════════════════════════════════════════
   node testes/png_ler.js --autoteste

   São DOIS, e o segundo é o que importa — ver o aviso do cabeçalho.
   ═══════════════════════════════════════════════════════════════════════ */
if (require.main === module && process.argv.includes('--autoteste')) {
  (async () => {
    const path = require('path');
    let falhas = 0;
    const diz = (ok, o) => { console.log((ok ? '  ok  ' : '  !!  ') + o); if (!ok) falhas++; };

    // --- 1. ida e volta contra o codificador da casa -----------------------
    // ⚠️ ESTE TESTE SOZINHO NÃO BASTA: o `report/png.js` grava só filtro 0.
    // a API é `new Tela(larg, alt, fundo)` + `.ret()`, com cor em hex, e
    // `codificar(rgba, larg, alt)` — conferido em `report/png.js`
    const { Tela, codificar } = require(path.join(__dirname, '..', 'report', 'png.js'));
    const t = new Tela(7, 5, '#F7941D');
    t.ret(2, 1, 3, 2, '#1E3C5A');
    const img1 = ler(codificar(t.buf, t.w, t.h));
    diz(img1.w === 7 && img1.h === 5, 'ida e volta: dimensoes 7x5 -> ' + img1.w + 'x' + img1.h);
    diz(String(pixel(img1, 0, 0)) === '247,148,29,255',
      'ida e volta: fundo laranja -> ' + pixel(img1, 0, 0));
    diz(String(pixel(img1, 3, 2)) === '30,60,90,255',
      'ida e volta: retangulo -> ' + pixel(img1, 3, 2));

    // --- 2. contra um PNG DE VERDADE, do navegador -------------------------
    // É este que pega o desfiltro esquecido.
    const abrir = require(path.join(__dirname, 'navegador.js'));
    const nav = await abrir({ headless: true });
    try {
      const p = await nav.newPage({ viewport: { width: 120, height: 80 } });
      await p.setContent('<body style="margin:0;background:#F7941D">'
        + '<div style="width:40px;height:40px;background:#1E88E5"></div></body>');
      const img2 = ler(await p.screenshot());
      diz(img2.w === 120 && img2.h === 80,
        'navegador: dimensoes 120x80 -> ' + img2.w + 'x' + img2.h);
      diz(String(pixel(img2, 100, 70)) === '247,148,29,255',
        'navegador: fundo #F7941D -> ' + pixel(img2, 100, 70));
      diz(String(pixel(img2, 20, 20)) === '30,136,229,255',
        'navegador: bloco #1E88E5 -> ' + pixel(img2, 20, 20));
      // dois PNGs da mesma tela têm de sair byte a byte iguais — se não saírem,
      // o diff de pixel inteiro não tem base
      const a = await p.screenshot(), b = await p.screenshot();
      diz(a.equals(b), 'navegador: duas capturas identicas (' + a.length + ' bytes)');
    } finally {
      await nav.close();
    }

    console.log('');
    console.log(falhas ? falhas + ' falha(s)' : 'autoteste ok');
    process.exit(falhas ? 1 : 0);
  })().catch((e) => {
    console.log('tropeco: ' + String(e.message).split('\n')[0]);
    process.exit(1);
  });
}
