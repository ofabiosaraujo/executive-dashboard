/* A curva de meta × faturamento × gap do briefing, NO DESENHO DO GRÁFICO DO
   SG&A (pedido do Fábio, 26/10/2026: "o gráfico que eu quero para mostrar a
   meta, o faturamento e o gap tem que ser a mesma estrutura do gráfico que há
   na aba SG&A").

   A estrutura do `lineChartSga` (modelo/tpl_script1.js) é esta, e é ela que se
   reproduz aqui elemento por elemento:

     · eixo Y com grade horizontal e um rótulo em cada linha, mais a unidade
     · o período no eixo X, abaixo da área de grade
     · PLANEJADO  tracejado azul    #1565C0  X px
     · OUTLOOK    contínuo laranja  #F7941D  X px
     · REALIZADO  contínuo verde    #2E7D32  X px, com bolinha de raio X
       contornada de branco

   A tradução para este bloco é direta, e é ela que dá as três séries:

     | SG&A       | aqui                              |
     |------------|-----------------------------------|
     | Planejado  | META do exercício (constante)     |
     | Outlook    | faturamento PREMISSADO            |
     | Realizado  | faturamento CONTRATADO (YtD)      |

   ⚠️ O GAP NÃO É UMA QUARTA LINHA, E NÃO PODE SER. Ele é `meta − premissado`:
   numa escala em que a meta vale 172 e o premissado 170, o gap vale 2 e sairia
   como uma reta colada no chão, sem movimento visível — e, pior, uma reta que é
   só o espelho da linha laranja, dizendo duas vezes a mesma coisa. Aqui ele
   aparece do jeito que o próprio SG&A mostra o "vs. planejado": como a
   DISTÂNCIA entre a linha do plano e a do outlook, com a faixa clara
   preenchendo esse espaço — e o número de cada semana impresso, em texto, logo
   abaixo do eixo X. Isso substitui o painel de gap com escala própria que havia
   até 25/10, e que só existia porque o desenho anterior não tinha eixo.

   ⚠️ O PNG NÃO TEM TEXTO NENHUM, e isso é a condição de ele existir. Rótulo de
   eixo, valor e legenda saem em HTML em volta da imagem: quem bloquear imagens
   perde o desenho e não perde um número — a mesma regra que deixou a pizza
   entrar. Desenhar texto aqui exigiria embutir uma fonte bitmap, e os números
   passariam a morar dentro da figura.

   ⚠️ E O ALINHAMENTO DOS RÓTULOS É CALCULADO, nunca chutado. A coluna do eixo Y
   é uma pilha de <div> de altura exata, com cada rótulo centrado na linha de
   grade a que pertence; as células do eixo X têm largura inteira distribuída
   para somar exatamente a largura da imagem, e os pontos da série são
   desenhados no CENTRO dessas mesmas células. Arredondar duas vezes, em lugares
   separados, faria o rótulo descolar do ponto — sem erro nenhum.

   ⚠️ E COMENTÁRIO AQUI NÃO LEVA CRASE: o HTML é montado em template literal nos
   consumidores, e uma crase solta encerra a string no meio. */

const PNG = require('./png.js');

/* ⚠️ A PILHA DE FONTE É A MESMA do gerar_briefing.js e do grafico.js, e tem de
   ser repetida em toda tabela que carrega texto: o motor do Word não herda
   `font-family` para dentro de tabela aninhada, e o padrão dele é Times New
   Roman. Rótulo de eixo em Times ao lado de um corpo em Poppins é exatamente o
   "não ficou bom" de 26/10. */
const FONTE = "'Poppins','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/* ── medidas, em px de EXIBIÇÃO ───────────────────────────────────────────── */
const LAB = 46;              // a coluna dos rótulos do eixo Y, em HTML
const W = 498;               // a imagem; LAB + W = 544 = a largura útil do corpo
const MT = 22;               // respiro acima da primeira linha de grade — é nele
                             // que cabe o "R$ mi", como no SG&A
const MB = 12;               // respiro abaixo da última
const IH = 194;              // a altura da área de grade
const H = MT + IH + MB;
const S = 2;                 // desenha em 2x e exibe em 1x: o downscale do
                             // cliente de e-mail faz o antialiasing de graça

const COR = {
  meta: '#1565C0',           // o tracejado azul do "Planejado" do SG&A
  premissado: '#F7941D',     // o laranja contínuo do "Outlook"
  contratado: '#2E7D32',     // o verde com pontos do "Realizado"
  gap: '#FDF2E7',            // a faixa entre a meta e o premissado
  gapBorda: '#F3DCC5',
  /* ⚠️ A GRADE É MAIS ESCURA QUE A DO PAINEL (#f0f0f0 lá, #E2E2E2 aqui) porque
     aqui ela atravessa a faixa do gap: num cinza mais claro a linha de grade
     some dentro da faixa, e a figura perde a régua justamente na parte em que
     se quer medir a distância. */
  grade: '#E2E2E2',
  base: '#D6D6D6',
  fundo: '#FFFFFF',
  ink3: '#6a6a6a',
  fraco: '#a8a8a8',
  gapInk: '#BF360C',
};

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = v => (v == null || isNaN(v)) ? '—' : v.toFixed(1).replace('.', ',');
const n2 = v => (v == null || isNaN(v)) ? '—' : v.toFixed(2).replace('.', ',');

/* ── a escala ─────────────────────────────────────────────────────────────────
   ⚠️ ELA NÃO COMEÇA EM ZERO, ao contrário da do SG&A, e o motivo é a natureza
   do número: lá as séries vão de zero a alguns milhões e a distância até o zero
   significa alguma coisa; aqui as três vivem entre 170 e X, e um eixo a
   partir de zero colaria as três numa linha só.

   ⚠️ E O PASSO É FIXO (X mi, com múltiplos maiores só se a faixa crescer).
   Adaptada ao mínimo exato de cada semana, a MESMA queda pareceria maior ou
   menor conforme o recorte, e dois e-mails de semanas diferentes deixariam de
   ser comparáveis (decisão do Fábio, 24/10/2026). Em degraus ela muda pouco e
   só quando precisa — e o rodapé do bloco imprime a faixa em uso. */
const PASSOS = [0.5, 1, 2, 2.5, 5, 10, 20, 50, 100];
function escala(min, max) {
  for (const p of PASSOS) {
    const piso = Math.floor(min / p) * p;
    const topo = Math.ceil(max / p) * p;
    const nb = Math.round((topo - piso) / p);
    if (nb >= 3 && nb <= 6) return { piso, topo, passo: p, nb };
  }
  const p = PASSOS[PASSOS.length - 1];
  const piso = Math.floor(min / p) * p;
  const topo = Math.max(piso + p, Math.ceil(max / p) * p);
  return { piso, topo, passo: p, nb: Math.max(1, Math.round((topo - piso) / p)) };
}

/* larguras inteiras que somam EXATAMENTE `total` — é delas que saem tanto as
   células do eixo X quanto o x de cada ponto da série */
function larguras(total, n) {
  const w = []; let acc = 0;
  for (let i = 0; i < n; i++) {
    const fim = Math.round(total * (i + 1) / n);
    w.push(fim - acc); acc = fim;
  }
  return w;
}

/* y interpolado na coluna x (em px de desenho); null fora do traçado e nos
   trechos em que algum vizinho é null — é assim que o buraco da semana sem
   outlook aparece também na faixa do gap */
function interp(pts, x) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (!a || !b) continue;
    if (x >= a[0] && x <= b[0]) {
      const t = b[0] === a[0] ? 0 : (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return null;
}

/* ── o desenho ────────────────────────────────────────────────────────────── */
/* serie: [{rot, v, y}] — `v` é o premissado e `y` o contratado (YtD); null em
   qualquer um dos dois quer dizer "não informado", e quebra a linha ali. */
function montar(serie, meta, opts) {
  const o = opts || {};
  const n = serie.length;
  if (!n) return null;

  const vals = [];
  serie.forEach(p => { if (p.v != null) vals.push(p.v); if (p.y != null) vals.push(p.y); });
  if (!vals.length) return null;
  const e = escala(Math.min(...vals), Math.max(Math.max(...vals), meta));

  const wc = larguras(W, n);
  const centros = []; let acc = 0;
  wc.forEach(w => { centros.push(acc + w / 2); acc += w; });

  const Y = v => (MT + IH - (v - e.piso) / (e.topo - e.piso) * IH) * S;
  const X = i => centros[i] * S;

  const tela = new PNG.Tela(W * S, H * S, COR.fundo);

  const pPrem = serie.map((p, i) => p.v == null ? null : [X(i), Y(p.v)]);
  const pCont = serie.map((p, i) => p.y == null ? null : [X(i), Y(p.y)]);
  const yMeta = Y(meta);

  /* 1. a faixa do gap: o que está entre a linha da meta e a do premissado.
        Vai ANTES da grade, para as linhas de grade continuarem legíveis em cima
        dela — faixa por cima da grade apaga a régua e a figura perde o eixo. */
  const rgbGap = PNG.hex(COR.gap);
  for (let x = 0; x < W * S; x++) {
    const yv = interp(pPrem, x);
    if (yv == null) continue;
    const a = Math.round(Math.min(yMeta, yv)), b = Math.round(Math.max(yMeta, yv));
    for (let y = a; y <= b; y++) tela.px(x, y, rgbGap);
  }

  /* 2. a grade, uma linha por marca do eixo */
  for (let i = 0; i <= e.nb; i++) {
    const v = e.topo - e.passo * i;
    const base = i === e.nb;
    tela.linha(0, Y(v), W * S, Y(v), base ? COR.base : COR.grade, base ? 3 : 2);
  }

  /* 3. as três séries, no traçado e nas espessuras do SG&A */
  tela.linha(0, yMeta, W * S, yMeta, COR.meta, 2 * S, [10 * S, 8 * S], 0);
  tela.poli(pCont, COR.contratado, 2.5 * S);
  tela.poli(pPrem, COR.premissado, 2 * S);
  pCont.forEach(p => {
    if (p) tela.circulo(p[0], p[1], 3.4 * S, COR.contratado, '#ffffff', 1.6 * S);
  });

  return {
    png: tela.png(),
    escala: e,
    nota: 'Escala do eixo: ' + n1(e.piso) + ' a ' + n1(e.topo) +
          ', em degraus de ' + n1(e.passo) + '.',
    html: src => html(serie, meta, e, wc, src, o),
  };
}

/* ── o HTML em volta ──────────────────────────────────────────────────────────
   ⚠️ A COLUNA DE Y É UMA PILHA DE ALTURAS EXATAS, não uma tabela de linhas "mais
   ou menos" do tamanho da banda. Cada rótulo é um <div> de 12px cujo topo é
   `round(y da marca) − 6`, e o espaçador antes dele é a diferença até onde a
   pilha parou. Assim o erro não acumula e o último rótulo fica sobre a última
   linha de grade, com três bandas ou com seis. */
function colunaY(e) {
  const LH = 12;
  const lab = v => '<div style="height:' + LH + 'px;line-height:' + LH + 'px;font-family:' +
    FONTE + ';font-size:10.5px;color:#999;text-align:right;padding-right:9px">' + n1(v) + '</div>';
  const sp = h => h > 0 ? '<div style="height:' + h + 'px;font-size:0;line-height:0">&nbsp;</div>' : '';

  /* a unidade mora no respiro de cima, como o "Mil R$" do SG&A */
  let out = '<div style="height:11px;line-height:11px;font-family:' + FONTE +
    ';font-size:9px;color:#bbb;text-align:right;padding-right:9px;letter-spacing:.4px">R$ mi</div>';
  let cur = 11;
  for (let i = 0; i <= e.nb; i++) {
    const topo = Math.round(MT + IH * i / e.nb - LH / 2);
    out += sp(topo - cur) + lab(e.topo - e.passo * i);
    cur = topo + LH;
  }
  return out;
}

/* uma fileira de N células que somam exatamente a largura da imagem */
function linhaCelulas(wc, celulas, estilo) {
  return '<table role="presentation" width="' + W + '" cellpadding="0" cellspacing="0" ' +
    'border="0" style="width:' + W + 'px;border-collapse:collapse;table-layout:fixed;' +
    'font-family:' + FONTE + '"><tr>' +
    celulas.map((c, i) =>
      '<td width="' + wc[i] + '" align="center" style="width:' + wc[i] + 'px;padding:0;' +
      estilo + '">' + c + '</td>').join('') + '</tr></table>';
}

function html(serie, meta, e, wc, src, o) {
  const ult = serie.length - 1;

  /* a legenda repete o TRAÇADO de cada série, não só a cor: o tracejado da meta
     aparece tracejado, e a faixa do gap aparece como faixa */
  const amostra = (cor, tracejada, grossura) => '<td width="20" style="padding:0">' +
    '<div style="border-top:' + (grossura || 2) + 'px ' + (tracejada ? 'dashed' : 'solid') +
    ' ' + cor + ';font-size:0;line-height:0">&nbsp;</div></td>';
  const rot = t => '<td style="padding:0 14px 0 6px;font-size:11px;color:' + COR.ink3 +
    ';white-space:nowrap">' + t + '</td>';
  const legenda = '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;margin-bottom:9px;font-family:' + FONTE + '"><tr>' +
    amostra(COR.meta, true) + rot('Meta ' + n1(meta)) +
    amostra(COR.premissado, false) + rot('Premissado') +
    amostra(COR.contratado, false, 3) + rot('Contratado (YtD)') +
    '<td width="20" style="padding:0"><div style="height:9px;background:' + COR.gap +
    ';border:1px solid ' + COR.gapBorda + ';font-size:0;line-height:0">&nbsp;</div></td>' +
    /* ⚠️ "Gap Premissado" e não "Gap" (Fábio, 26/10/2026): o cartão do topo do
       e-mail passou a mostrar o gap contra o CONTRATADO, e os dois diferem por
       X mi — com uma casa decimal os dois imprimem "X". Sem o sobrenome,
       quem lê os dois blocos conclui que um está errado. */
    rot('Gap Premissado') + '</tr></table>';

  const eixoX = linhaCelulas(wc, serie.map((p, i) =>
    '<span style="font-size:10px;color:' + (i === ult ? COR.gapInk : COR.fraco) +
    ';font-weight:' + (i === ult ? 700 : 400) + '">' + esc(p.rot) + '</span>'),
    'padding-top:5px');

  const gaps = linhaCelulas(wc, serie.map((p, i) =>
    p.v == null ? '<span style="font-size:9.5px;color:' + COR.fraco + '">—</span>'
      : '<span style="font-size:9.5px;color:' + COR.gapInk + ';font-weight:' +
        (i === ult ? 700 : 600) + '">' + n2(meta - p.v) + '</span>'),
    'padding-top:3px');

  /* ⚠️ width E height no <img>, como ATRIBUTO: sem eles o Outlook exibe o PNG
     no tamanho nativo, que é o dobro — a figura sai com 996px e estoura os
     600px do corpo. No motor do Word o atributo vale mais que o style. */
  const img = '<img src="' + src + '" width="' + W + '" height="' + H + '" alt="' +
    esc(o.alt || 'Meta, faturamento premissado e contratado, semana a semana') +
    '" style="display:block;width:' + W + 'px;height:' + H +
    'px;border:0;outline:none" border="0">';

  const tab = (esq, dir) =>
    '<tr><td width="' + LAB + '" valign="top" style="width:' + LAB + 'px;padding:0">' + esq +
    '</td><td valign="top" style="padding:0">' + dir + '</td></tr>';

  return legenda +
    '<table role="presentation" width="' + (LAB + W) + '" cellpadding="0" cellspacing="0" ' +
    'border="0" style="width:' + (LAB + W) + 'px;border-collapse:collapse">' +
    tab(colunaY(e), img) +
    tab('', eixoX) +
    tab('<div style="padding:3px 9px 0 0;text-align:right;font-family:' + FONTE +
        ';font-size:9.5px;color:' + COR.gapInk + ';font-weight:700">gap</div>', gaps) +
    '</table>';
}

module.exports = { montar, LAB, W, H, COR };
