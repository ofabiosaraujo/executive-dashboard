/* O marcador de tópico do briefing: o triângulo arredondado laranja que o Fábio
   mandou como referência (26/10/2026, "o bullet deve ser a figura na imagem 1").

   ⚠️ É IMAGEM PORQUE NÃO EXISTE CARACTERE QUE SEJA ESSA FORMA. O mais perto é o
   "▶", que é um triângulo de bico reto — e o motor do Word desenha glifo de
   símbolo com a fonte que ele achar, então nem o tamanho nem a cor ficariam
   estáveis entre clientes. `border-radius` numa div também não serve: o Word o
   ignora, e `clip-path` não existe em e-mail.

   ⚠️ E ELE NÃO CARREGA NÚMERO NENHUM — é só o marcador. Quem bloquear imagens
   perde a bolinha e continua lendo o texto do tópico, que é HTML. É a mesma
   condição que deixou a pizza e a curva entrarem.

   ⚠️ O PNG É OPACO, COMPOSTO SOBRE O FUNDO. Alfa parcial em PNG funciona na
   maioria dos clientes, mas não em todos os renderizadores antigos do Word, e
   uma borda serrilhada preta num marcador repetido oito vezes é pior do que
   não ter marcador. O fundo é parâmetro: quem desenha sabe sobre o que ele vai.

   A forma é um triângulo apontando para a direita com os três cantos
   arredondados pelo MESMO raio. O desenho usa a soma de Minkowski: recua o
   triângulo para dentro em `r` e pinta tudo o que está a menos de `r` dele —
   que é exatamente um triângulo de cantos redondos, sem precisar de Bézier.
   Para um triângulo, recuar `r` dá um triângulo homotético no incentro, com
   razão (r_in − r) / r_in; por isso o raio máximo é o raio da circunferência
   inscrita.

   ⚠️ E COMENTÁRIO AQUI NÃO LEVA CRASE: o HTML é montado em template literal nos
   consumidores, e uma crase solta encerra a string no meio. */

const PNG = require('./png.js');

const LARANJA = '#FD9A20';   // medido na figura que ele mandou

/* vértices em coordenadas normalizadas [X] — a ponta à direita, no meio */
const TRI = [[0.00, 0.00], [0.00, 1.00], [1.00, 0.50]];

const dist2 = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

/* distância de um ponto ao segmento AB */
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  if (L === 0) return dist2(px, py, ax, ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / L;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return dist2(px, py, ax + dx * t, ay + dy * t);
}

/* 0 se o ponto está dentro do triângulo; a menor distância às arestas se fora */
function distTri(px, py, T) {
  let dentro = true, sinal = 0;
  for (let i = 0; i < 3; i++) {
    const a = T[i], b = T[(i + 1) % 3];
    const c = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
    if (c !== 0) {
      const s = c > 0 ? 1 : -1;
      if (sinal === 0) sinal = s; else if (s !== sinal) { dentro = false; break; }
    }
  }
  if (dentro) return 0;
  let d = Infinity;
  for (let i = 0; i < 3; i++) {
    const a = T[i], b = T[(i + 1) % 3];
    d = Math.min(d, distSeg(px, py, a[0], a[1], b[0], b[1]));
  }
  return d;
}

/* o triângulo recuado em `d`, homotético no incentro */
function recuar(T, d) {
  const L = [dist2(T[1][0], T[1][1], T[2][0], T[2][1]),    // oposto a T[0]
             dist2(T[2][0], T[2][1], T[0][0], T[0][1]),
             dist2(T[0][0], T[0][1], T[1][0], T[1][1])];
  const per = L[0] + L[1] + L[2];
  const inc = [(L[0] * T[0][0] + L[1] * T[1][0] + L[2] * T[2][0]) / per,
               (L[0] * T[0][1] + L[1] * T[1][1] + L[2] * T[2][1]) / per];
  const area = Math.abs((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) -
                        (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])) / 2;
  const rIn = area / (per / 2);
  const k = Math.max(0, (rIn - d) / rIn);
  return { tri: T.map(p => [inc[0] + (p[0] - inc[0]) * k, inc[1] + (p[1] - inc[1]) * k]),
           rIn: rIn };
}

/* ⚠️ O LADO DE DESENHO É MÚLTIPLO DO DE EXIBIÇÃO, e o cliente faz o downscale.
   Em 9px nativos a forma vira três pixels tortos; em 27px reduzidos a 9 ela
   chega limpa, e o arquivo continua custando menos de 1 KB. */
function montar(opts) {
  const o = opts || {};
  const lado = o.lado || 9;
  const S = o.escala || 3;
  const L = lado * S;
  const rgb = PNG.hex(o.cor || LARANJA);
  const tela = new PNG.Tela(L, L, o.fundo || '#FFFFFF');

  /* o arredondamento é relativo ao raio inscrito: X dele deixa a forma
     quase toda em curva, como a referência */
  const T = TRI.map(p => [p[0] * (L - 1), p[1] * (L - 1)]);
  const medida = recuar(T, 0);
  const r = medida.rIn * (o.arredondar == null ? 0.82 : o.arredondar);
  const T2 = recuar(T, r).tri;

  const SS = 3;                       // 3x3 amostras por pixel, para a borda
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      let dentro = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          if (distTri(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS, T2) <= r) dentro++;
        }
      }
      if (dentro) tela.px(x, y, rgb, dentro / (SS * SS));
    }
  }
  return { png: tela.png(), lado: lado };
}

module.exports = { montar, LARANJA };

/* rodado direto, grava um exemplar para conferir o desenho */
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const i = process.argv.indexOf('--saida');
  const alvo = i > 0 ? process.argv[i + 1] : path.join(__dirname, 'saida', 'bullet.png');
  const j = process.argv.indexOf('--lado');
  const r = montar({ lado: j > 0 ? Number(process.argv[j + 1]) : 9 });
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, r.png);
  console.log('gravado: ' + alvo + '  (' + r.png.length + ' bytes, exibe em ' + r.lado + 'px)');
}
