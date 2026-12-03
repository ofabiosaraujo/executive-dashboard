/* A pizza de concentração por cliente, como PNG.

   ⚠️ ELA É A ÚNICA IMAGEM DO E-MAIL, e entra sob uma condição: nenhum número
   depende dela. Cliente, percentual e valor saem numa tabela de texto ao lado,
   com a linha de total — quem bloquear imagens perde o círculo colorido e não
   perde um número sequer. Imagem em e-mail corporativo costuma vir bloqueada
   por padrão, e um e-mail que fica vazio sem ela é o problema de hoje em outra
   forma.

   ⚠️ E O PNG É ESCRITO À MÃO, sem dependência nenhuma. Não há matplotlib nesta
   máquina e instalar um pacote para desenhar um círculo seria trocar um
   problema pequeno por uma dependência que a rotina passa a precisar todo dia.
   O zlib já vem no Node; o resto é um buffer RGBA e quatro blocos de PNG.

   ⚠️ AS CORES SÃO AS DO PAINEL (corCli), nunca uma paleta nova: a pizza do
   e-mail tem de ter a mesma cor da pizza do painel, senão o leitor que abre os
   dois conclui que são recortes diferentes.

   Uso:
     node report/pizza.js                 grava report/saida/pizza_sNN.png
     node report/pizza.js --saida X.png   grava em outro caminho */

const fs = require('fs');
const path = require('path');

/* ⚠️ O CODIFICADOR MORA NO `report/png.js`, num lugar só. Ele nasceu aqui e foi
   copiado para o módulo da curva em 26/10/2026; duas cópias do mesmo encoder
   divergiriam no dia do primeiro ajuste, e a figura que sairia errada seria
   justamente a que ninguém reabriu. `codificar` é o antigo `png()` com largura
   e altura separadas — a pizza passa o mesmo valor nos dois. */
const PNG = require('./png.js');
const codificar = PNG.codificar;
const hex = PNG.hex;

const LADO = 336;      // 168 na tela, 2x para não serrilhar em tela retina
const SS = 3;          // supersampling: 3x3 amostras por pixel, para a borda

/* ── o desenho ───────────────────────────────────────────────────────────── */
/* fatias: [{v, cor}], em ordem. Começa no topo e gira no sentido horário,
   como a pizza do painel. */
function desenhar(fatias, lado) {
  const total = fatias.reduce((s, f) => s + f.v, 0) || 1;
  /* limites angulares de cada fatia, em radianos, medidos a partir do topo
     e crescendo no sentido horário */
  const lim = []; let ac = 0;
  fatias.forEach(f => { ac += f.v / total; lim.push(ac * Math.PI * 2); });
  const cores = fatias.map(f => hex(f.cor));

  const cx = lado / 2, cy = lado / 2;
  const raio = lado / 2 - 2;
  const buf = Buffer.alloc(lado * lado * 4);   // tudo transparente

  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS - cx;
          const py = y + (sy + 0.5) / SS - cy;
          if (px * px + py * py > raio * raio) continue;
          /* ângulo a partir do topo, horário: atan2(dx, -dy) */
          let ang = Math.atan2(px, -py);
          if (ang < 0) ang += Math.PI * 2;
          let i = 0; while (i < lim.length - 1 && ang > lim[i]) i++;
          r += cores[i][0]; g += cores[i][1]; b += cores[i][2]; a += 255;
        }
      }
      const n = SS * SS, o = (y * lado + x) * 4;
      if (a > 0) {
        /* a cor é a média das amostras que caíram dentro; o alfa é a fração
           delas, o que dá a borda suave sem desenhar antialias à mão */
        const dentro = a / 255;
        buf[o] = Math.round(r / dentro);
        buf[o + 1] = Math.round(g / dentro);
        buf[o + 2] = Math.round(b / dentro);
        buf[o + 3] = Math.round(a / n);
      }
    }
  }
  return buf;
}

/* ── as fatias, dos mesmos dados do painel ───────────────────────────────── */
/* ⚠️ 5 MAIORES + "Demais N", a mesma regra da tabela de texto ao lado. Se a
   pizza e a legenda cortassem em pontos diferentes, a figura mostraria seis
   fatias e a tabela sete linhas, e quem conferisse acharia erro (regra 4). */
function fatiasDe(D, corte) {
  const C = (D.FAT.clientes || []).slice();
  const topo = C.slice(0, corte);
  const resto = C.slice(corte);
  const somaR = resto.reduce((s, c) => s + c.o, 0);
  const f = topo.map(c => ({ n: c.n, v: c.o, pct: c.c, cor: D.corCli(c.n) }));
  if (resto.length) {
    f.push({ n: 'Demais ' + resto.length, v: somaR,
             pct: somaR / (D.FAT.outlook || 1), cor: D.COR_OUTROS, resto: resto.length });
  }
  return f;
}

function gerar(D, saida, corte) {
  const f = fatiasDe(D, corte == null ? 5 : corte);
  const buf = codificar(desenhar(f, LADO), LADO, LADO);
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, buf);
  return { arquivo: saida, fatias: f, bytes: buf.length };
}

module.exports = { gerar, fatiasDe, LADO };

/* rodado direto, grava a pizza da semana */
if (require.main === module) {
  const W = path.join(__dirname, '..') + path.sep;
  const D = require(path.join(W, 'ppt', 'data.js'));
  const i = process.argv.indexOf('--saida');
  const alvo = i > 0 ? process.argv[i + 1] : path.join(__dirname, 'saida', 'pizza.png');
  const r = gerar(D, alvo);
  console.log('gravado: ' + r.arquivo + '  (' + Math.round(r.bytes / 1024) + ' KB, ' +
    LADO + 'x' + LADO + ')');
  r.fatias.forEach(x => console.log('  ' + x.cor + '  ' +
    (x.pct * 100).toFixed(1).padStart(5) + '%  ' + x.n));
}
