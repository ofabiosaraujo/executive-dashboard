/* Um codificador de PNG mínimo e uma tela de desenho em memória.

   ⚠️ ESCRITO À MÃO, com o zlib que já vem no Node. Não há matplotlib nesta
   máquina, e instalar um pacote de gráficos para desenhar uma linha e um
   círculo seria trocar um problema pequeno por uma dependência que a rotina
   passa a precisar todo dia.

   ⚠️ E NENHUMA DESTAS FUNÇÕES ESCREVE TEXTO, de propósito. Os rótulos de eixo,
   os valores e a legenda saem em HTML ao redor da imagem — é o que mantém a
   regra do formato: a imagem ILUSTRA, nunca INFORMA. Quem bloquear imagens
   perde o desenho e não perde um número. Desenhar texto aqui exigiria embutir
   uma fonte bitmap, e os números passariam a morar dentro do PNG.

   ⚠️ TUDO É DESENHADO EM 2x E EXIBIDO EM 1x. O downscale do cliente de e-mail
   faz o antialiasing de graça, então não há mistura de cor para fazer à mão —
   e a linha não serrilha em tela de alta densidade. */

const zlib = require('zlib');

/* ── codificação ─────────────────────────────────────────────────────────── */
function crc32(buf) {
  let c, tabela = crc32.t;
  if (!tabela) {
    tabela = crc32.t = [];
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      tabela[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = tabela[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function bloco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii');
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length, 0);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, dados])), 0);
  return Buffer.concat([tam, t, dados, crc]);
}

/* rgba: Buffer de larg*alt*4 */
function codificar(rgba, larg, alt) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(larg, 0);
  ihdr.writeUInt32BE(alt, 4);
  ihdr[8] = 8;    // 8 bits por canal
  ihdr[9] = 6;    // RGBA
  /* X,12 ficam em 0: deflate, filtro padrão, sem entrelaçamento */
  const linha = larg * 4 + 1;
  const bruto = Buffer.alloc(alt * linha);
  for (let y = 0; y < alt; y++) {
    bruto[y * linha] = 0;      // filtro 0: nenhum
    rgba.copy(bruto, y * linha + 1, y * larg * 4, (y + 1) * larg * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    bloco('IHDR', ihdr),
    bloco('IDAT', zlib.deflateSync(bruto, { level: 9 })),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16),
                  parseInt(c.slice(5, 7), 16)];

/* ── a tela ──────────────────────────────────────────────────────────────── */
function Tela(larg, alt, fundo) {
  this.w = larg; this.h = alt;
  this.buf = Buffer.alloc(larg * alt * 4);
  if (fundo) this.fundo(fundo);
}

Tela.prototype.fundo = function (cor) {
  const [r, g, b] = hex(cor);
  for (let i = 0; i < this.w * this.h; i++) {
    this.buf[i * 4] = r; this.buf[i * 4 + 1] = g;
    this.buf[i * 4 + 2] = b; this.buf[i * 4 + 3] = 255;
  }
};

Tela.prototype.px = function (x, y, rgb, a) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
  const o = (y * this.w + x) * 4;
  const al = a == null ? 1 : a;
  if (al >= 1) {
    this.buf[o] = rgb[0]; this.buf[o + 1] = rgb[1];
    this.buf[o + 2] = rgb[2]; this.buf[o + 3] = 255;
  } else {
    /* mistura sobre o que já está lá — usado só pelas áreas translúcidas */
    this.buf[o] = Math.round(this.buf[o] * (1 - al) + rgb[0] * al);
    this.buf[o + 1] = Math.round(this.buf[o + 1] * (1 - al) + rgb[1] * al);
    this.buf[o + 2] = Math.round(this.buf[o + 2] * (1 - al) + rgb[2] * al);
    this.buf[o + 3] = 255;
  }
};

/* retângulo cheio, em coordenadas de tela */
Tela.prototype.ret = function (x, y, w, h, cor, a) {
  const rgb = hex(cor);
  for (let yy = Math.round(y); yy < Math.round(y + h); yy++) {
    for (let xx = Math.round(x); xx < Math.round(x + w); xx++) this.px(xx, yy, rgb, a);
  }
};

/* segmento de reta com espessura; `dash` = [traço, vão] em px, ou null */
Tela.prototype.linha = function (x0, y0, x1, y1, cor, esp, dash, fase) {
  const rgb = hex(cor);
  const dx = x1 - x0, dy = y1 - y0;
  const comp = Math.sqrt(dx * dx + dy * dy);
  if (comp === 0) return fase || 0;
  const passos = Math.ceil(comp);
  const meia = (esp || 1) / 2;
  let f = fase || 0;
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const x = x0 + dx * t, y = y0 + dy * t;
    if (dash) {
      const ciclo = dash[0] + dash[1];
      if (((f + comp * t) % ciclo) >= dash[0]) continue;
    }
    /* disco de raio `meia` — com a linha quase horizontal isso basta e sai
       mais limpo que empilhar pixels na vertical */
    for (let oy = -Math.ceil(meia); oy <= Math.ceil(meia); oy++) {
      for (let ox = -Math.ceil(meia); ox <= Math.ceil(meia); ox++) {
        if (ox * ox + oy * oy <= meia * meia + 0.25) this.px(x + ox, y + oy, rgb);
      }
    }
  }
  return (f + comp) % ((dash ? dash[0] + dash[1] : 1) || 1);
};

/* polilinha: devolve a fase para o tracejado continuar entre segmentos */
Tela.prototype.poli = function (pts, cor, esp, dash) {
  let fase = 0;
  for (let i = 1; i < pts.length; i++) {
    if (!pts[i - 1] || !pts[i]) { fase = 0; continue; }   // buraco: não liga
    fase = this.linha(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1],
                      cor, esp, dash, fase);
  }
};

Tela.prototype.circulo = function (cx, cy, r, cor, corBorda, espBorda) {
  const rgb = hex(cor), rb = corBorda ? hex(corBorda) : null;
  const rr = r + (espBorda || 0);
  for (let y = Math.floor(cy - rr); y <= Math.ceil(cy + rr); y++) {
    for (let x = Math.floor(cx - rr); x <= Math.ceil(cx + rr); x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (d <= r) this.px(x, y, rgb);
      else if (rb && d <= rr) this.px(x, y, rb);
    }
  }
};

/* área entre duas polilinhas (usada para a faixa do gap) */
Tela.prototype.area = function (cima, baixo, cor, a) {
  const rgb = hex(cor);
  for (let i = 0; i < cima.length; i++) {
    if (!cima[i] || !baixo[i]) continue;
    const x = Math.round(cima[i][0]);
    const y0 = Math.min(cima[i][1], baixo[i][1]);
    const y1 = Math.max(cima[i][1], baixo[i][1]);
    for (let y = Math.round(y0); y <= Math.round(y1); y++) this.px(x, y, rgb, a);
  }
};

Tela.prototype.png = function () { return codificar(this.buf, this.w, this.h); };

module.exports = { Tela, codificar, crc32, hex };
