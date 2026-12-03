/* As primitivas de gráfico do briefing, desenhadas em <table> e cor de fundo.

   ⚠️ NENHUM SVG, NENHUM CANVAS, NENHUMA IMAGEM. O Outlook desktop renderiza
   e-mail com o motor do Word: ele desenha célula com fundo sem reclamar, e
   nenhum cliente de e-mail bloqueia uma tabela. A única imagem do briefing é a
   pizza, que não se desenha em tabela — e mesmo ela não carrega número nenhum.

   ⚠️ TRÊS REGRAS QUE O WORD IMPÕE, e que custam caro quando esquecidas:
     1. toda célula de barra leva `font-size:0;line-height:0` E um &nbsp; dentro.
        Sem o &nbsp; o Outlook colapsa a célula; sem o font-size:0 ela ganha a
        altura da linha de texto e a barra sai mais grossa que o pedido.
     2. a altura vai na <div> interna, não no <td> — o Word ignora `height` em
        <td> em alguns casos.
     3. nada de border-radius numa barra: o Word ignora e o desenho fica
        diferente entre o Outlook e o celular.

   ⚠️ E COMENTÁRIO AQUI NÃO LEVA CRASE: o HTML é montado em template literal, e
   uma crase solta dentro de um comentário encerra a string no meio. */

/* ⚠️ A PALETA MORA AQUI, num objeto só, nunca escrita dentro de uma função
   (pedido do Fábio, 24/10/2026). É a paleta do painel: trocar uma cor é mexer
   em uma linha, e o e-mail continua falando a mesma língua visual do dashboard.
   As cores de CLIENTE não estão aqui de propósito — elas vêm do corCli() do
   painel, via ppt/data.js, para a pizza do e-mail ter a cor da pizza da tela. */
const CORES = {
  premissado: '#F7941D',   // o laranja da casa
  premissadoFraco: '#FBE9D7',
  meta: '#9a9a9a',
  gap: '#BF360C',
  gapFraco: '#FBE4E0',
  coberto: '#EDF3F9',
  contratado: '#1565C0',
  soma: '#2E7D32',
  negativoFraco: '#D4705A',
  positivoFraco: '#7FB069',
  eixo: '#d4d4d4',
  trilho: '#F6F6F4',
  ink: '#1a1a1a',
  ink2: '#333333',
  ink3: '#6a6a6a',
  fraco: '#a8a8a8',
  linhaTab: '#f0f0f0',
};

/* ⚠️ POPPINS NA FRENTE (Fábio, 26/10/2026) — ela está instalada nesta máquina e
   na frota, e fonte instalada o motor do Word usa. O que não serve em e-mail é
   a fonte WEB; ver a nota no topo do gerar_briefing.js. A pilha tem de ser a
   MESMA nos dois arquivos: duas listas fariam um bloco sair em Poppins e o
   vizinho em Segoe UI, na mesma tela. */
const FONTE = "'Poppins','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LARG_UTIL = 544;        // a largura útil dentro das margens de 28px
const NCOLS = 34;             // 34 x 16px = 544. Menos vira escada; mais, peso.
const COL = LARG_UTIL / NCOLS;

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = v => (v == null || isNaN(v)) ? '—' : v.toFixed(1).replace('.', ',');
const n2 = v => (v == null || isNaN(v)) ? '—' : v.toFixed(2).replace('.', ',');

/* uma faixa de cor dentro de uma coluna */
const faixa = (alt, cor) => alt <= 0 ? '' :
  '<div style="height:' + alt + 'px;background:' + cor +
  ';font-size:0;line-height:0">&nbsp;</div>';
const vazio = alt => alt <= 0 ? '' :
  '<div style="height:' + alt + 'px;font-size:0;line-height:0">&nbsp;</div>';

/* ── 1. barra empilhada horizontal ───────────────────────────────────────── */
/* segmentos: [{pct, cor}] — os pct TÊM de somar 100, e quem garante isso é
   quem chama. Fatia abaixo de ~X% some visualmente; isso pode ser o recado
   (na decomposição do premissado as oportunidades somem, e é esse o ponto),
   mas a nota ao lado precisa dizer, senão parece defeito. */
function barraEmpilhada(segmentos, altura) {
  const h = altura || 26;
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ' +
    'border="0" style="border-collapse:collapse"><tr>' +
    segmentos.map(s =>
      '<td width="' + s.pct.toFixed(2) + '%" style="height:' + h + 'px;background:' +
      s.cor + ';font-size:0;line-height:0">&nbsp;</td>').join('') +
    '</tr></table>';
}

/* ── 2. barras divergentes ───────────────────────────────────────────────── */
/* itens: [{rot, v}] — eixo no meio, negativo à esquerda, tailspin à direita */
function barrasDivergentes(itens, opts) {
  const o = opts || {};
  const max = Math.max(...itens.map(i => Math.abs(i.v)), 1e-9);
  const lin = i => {
    const p = Math.abs(i.v) / max * 100;
    const neg = i.v < 0;
    const cor = neg ? (Math.abs(i.v) === max ? CORES.gap : CORES.negativoFraco)
                    : (Math.abs(i.v) === max ? CORES.soma : CORES.positivoFraco);
    /* a barra negativa é uma tabela interna alinhada à direita: um td vazio
       empurra, o td colorido encosta no eixo */
    const esquerda = neg
      ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
        (p < 100 ? '<td width="' + (100 - p).toFixed(2) + '%">&nbsp;</td>' : '') +
        '<td width="' + p.toFixed(2) + '%" style="height:16px;background:' + cor +
        ';font-size:0;line-height:0">&nbsp;</td></tr></table>'
      : '&nbsp;';
    const direita = neg
      ? '<span style="color:' + CORES.gap + ';font-weight:700">' + n2(i.v) + '</span>'
      : '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
        '<td width="' + Math.max(4, Math.round(p / 100 * 60)) + '" style="height:16px;background:' +
        cor + ';font-size:0;line-height:0">&nbsp;</td>' +
        '<td style="padding-left:6px;color:' + CORES.soma + ';font-weight:600;font-size:12px">+' +
        n2(i.v).replace('-', '') + '</td></tr></table>';
    return '<tr>' +
      '<td width="95" style="padding:5px 8px 5px 0;color:' + CORES.ink2 + ';text-align:right">' +
      esc(i.rot) + '</td>' +
      '<td width="46%" align="right" style="padding:5px 0">' + esquerda + '</td>' +
      '<td width="2" style="background:' + CORES.eixo + ';font-size:0;line-height:0">&nbsp;</td>' +
      '<td style="padding:5px 0 5px 8px">' + direita + '</td></tr>';
  };
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ' +
    'border="0" style="border-collapse:collapse;font-size:12px;font-family:' + FONTE + '">' +
    itens.map(lin).join('') + '</table>';
}

/* ── 3. o gráfico de linhas: meta, premissado e gap ──────────────────────────
   ⚠️ DESATIVADO EM 26/10/2026 — NINGUÉM O CHAMA. O Fábio viu a tela montada e
   reprovou o desenho: *"o gráfico que eu quero para mostrar a meta, o
   faturamento e o gap tem que ser a mesma estrutura do gráfico que há na aba
   SG&A"*. Quem desenha a curva hoje é o `report/grafico_linha.js`, com eixo,
   grade, rótulo por linha de grade e três séries — e lá o gap deixou de ter
   painel próprio, porque com um eixo de verdade ele se lê como a distância
   entre a linha do plano e a do premissado, que é como o próprio SG&A mostra o
   "vs. planejado".

   Fica no código, com o nome dizendo que ninguém o chama, pela convenção de
   sempre (`blocoModalidadeDesativado`): é um desenho sem imagem nenhuma, feito
   só de <table>, e isso volta a valer no dia em que alguém decidir que o
   briefing não pode depender de imagem.

   O que ele era:
   É o único lugar do briefing que mostra TRAJETÓRIA em vez de nível.

   O gap aparece duas vezes, de propósito, porque ele é duas coisas:
     · como DISTÂNCIA — a faixa laranja clara entre a meta e o premissado. Não
       precisa de escala: é literalmente o espaço entre as duas linhas.
     · como SÉRIE — a faixa vermelha embaixo, com escala PRÓPRIA. Sem isso ele
       não apareceria: meta e premissado vivem na casa dos 170 e o gap na casa
       de 1 a 2; numa escala só, o gap seria uma reta colada no eixo.
   ⚠️ O rótulo "escala própria" não é detalhe — sem ele o leitor compara a
   altura das duas faixas e conclui besteira.

   ⚠️ A LINHA DA META NÃO ENTRA NA PILHA DE CADA COLUNA. Ela é constante, então
   sai como um <tr> de 2px acima da tabela de colunas. Isso corta dois <div> por
   coluna e derruba o peso do bloco pela metade — e peso importa: o Gmail corta
   o e-mail acima de 102 KB.

   ⚠️ ESCALA EM PASSOS DE X mi (Fábio, 24/10/2026). O topo é sempre a meta; o
   piso é o múltiplo de X abaixo do menor premissado da janela. Adaptar ao
   mínimo exato faria a MESMA queda parecer maior ou menor conforme a semana, e
   dois e-mails de semanas diferentes deixariam de ser comparáveis. Em degraus
   de X ela muda pouco e só quando precisa — e o rótulo diz a faixa em uso.

   ⚠️ PONTO SEM OUTLOOK QUEBRA A LINHA (Fábio, 24/10/2026). Zero ali quer dizer
   "não informado", não "faturamento zero": a semana fica no eixo, sem ponto e
   sem linha ligando os vizinhos. É o que a curva mensal do DRH já faz, com o
   path() quebrando em null em vez de desenhar zero. Descartar o ponto funciona
   enquanto ele é o primeiro; no meio da série, ligaria dois pontos distantes
   como se a linha fosse contínua. */
function linhasDesativada(pontos, meta, opts) {
  const o = opts || {};
  const n = pontos.length;
  if (!n) return '';

  const vals = pontos.filter(p => p.v != null).map(p => p.v);
  if (!vals.length) return '';
  const min = Math.min(...vals);
  /* piso no múltiplo de X abaixo do mínimo; topo na meta */
  const piso = Math.floor(min / 0.5) * 0.5;
  const AMPL = Math.max(0.5, meta - piso);
  const HP = 128;

  const porPonto = NCOLS / n;
  const centro = i => i * porPonto + porPonto / 2;

  /* valor interpolado na coluna c; null se qualquer vizinho for null — é
     assim que o buraco aparece */
  function valorEm(c) {
    const x = c + 0.5;
    let i = 0;
    while (i < n - 1 && centro(i + 1) < x) i++;
    const a = i, b = Math.min(n - 1, i + 1);
    const xa = centro(a), xb = centro(b);
    if (pontos[a].v == null || pontos[b].v == null) return null;
    if (x <= xa) return pontos[a].v;
    if (x >= xb) return pontos[b].v;
    const t = (x - xa) / (xb - xa);
    return pontos[a].v + (pontos[b].v - pontos[a].v) * t;
  }

  /* rótulos de valor, um por semana */
  const rotulos = (fmt, cor, corUlt) =>
    '<table role="presentation" width="' + LARG_UTIL + '" cellpadding="0" cellspacing="0" ' +
    'border="0" style="width:' + LARG_UTIL + 'px;border-collapse:collapse"><tr>' +
    pontos.map((p, i) => '<td align="center" width="' + Math.round(LARG_UTIL / n) +
      '" style="font-size:9.5px;color:' + (i === n - 1 ? corUlt : cor) +
      ';font-weight:' + (i === n - 1 ? 700 : 600) + ';padding:0">' +
      (p.v == null ? '<span style="color:' + CORES.fraco + '">—</span>' : fmt(p)) +
      '</td>').join('') + '</tr></table>';

  /* o painel principal */
  let cols = '';
  for (let c = 0; c < NCOLS; c++) {
    const v = valorEm(c);
    if (v == null) {
      cols += '<td width="' + COL + '" valign="top" style="padding:0;font-size:0;line-height:0">' +
        vazio(HP + 3) + '</td>';
      continue;
    }
    const banda = Math.max(0, Math.round((meta - v) / AMPL * HP));
    const resto = Math.max(0, HP - banda);
    cols += '<td width="' + COL + '" valign="top" style="padding:0;font-size:0;line-height:0">' +
      faixa(banda, CORES.premissadoFraco) +
      faixa(3, CORES.premissado) +
      faixa(resto, CORES.coberto) + '</td>';
  }

  /* a faixa do gap, com escala própria */
  const gaps = pontos.map(p => p.v == null ? null : meta - p.v);
  const gmax = Math.max(...gaps.filter(g => g != null), 0.1);
  const GAMPL = Math.ceil(gmax * 1.2 * 10) / 10;
  const HG = 42;
  let colsG = '';
  for (let c = 0; c < NCOLS; c++) {
    const v = valorEm(c);
    if (v == null) {
      colsG += '<td width="' + COL + '" valign="top" style="padding:0;font-size:0;line-height:0">' +
        vazio(HG) + '</td>';
      continue;
    }
    const g = meta - v;
    const alt = Math.max(0, Math.round(g / GAMPL * HG));
    colsG += '<td width="' + COL + '" valign="top" style="padding:0;font-size:0;line-height:0">' +
      vazio(HG - alt - 2) + faixa(2, CORES.gap) + faixa(alt, CORES.gapFraco) + '</td>';
  }

  const tabCols = inner => '<table role="presentation" width="' + LARG_UTIL +
    '" cellpadding="0" cellspacing="0" border="0" style="width:' + LARG_UTIL +
    'px;border-collapse:collapse"><tr>' + inner + '</tr></table>';

  const legenda = '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;margin-bottom:10px"><tr>' +
    '<td width="16" style="height:2px;background:' + CORES.meta + ';font-size:0;line-height:0">&nbsp;</td>' +
    '<td style="padding:0 16px 0 6px;font-size:11px;color:' + CORES.ink3 + '">Meta ' + n1(meta) + '</td>' +
    '<td width="16" style="height:3px;background:' + CORES.premissado + ';font-size:0;line-height:0">&nbsp;</td>' +
    '<td style="padding:0 16px 0 6px;font-size:11px;color:' + CORES.ink3 + '">Faturamento premissado</td>' +
    '<td width="16" style="height:2px;background:' + CORES.gap + ';font-size:0;line-height:0">&nbsp;</td>' +
    '<td style="padding:0 0 0 6px;font-size:11px;color:' + CORES.ink3 + '">Gap</td>' +
    '</tr></table>';

  const eixoX = '<table role="presentation" width="' + LARG_UTIL + '" cellpadding="0" ' +
    'cellspacing="0" border="0" style="width:' + LARG_UTIL + 'px;border-collapse:collapse"><tr>' +
    pontos.map((p, i) => '<td align="center" width="' + Math.round(LARG_UTIL / n) +
      '" style="font-size:10px;color:' + (i === n - 1 ? CORES.gap : CORES.fraco) +
      ';font-weight:' + (i === n - 1 ? 700 : 400) + ';padding:0">' + esc(p.rot) +
      '</td>').join('') + '</tr></table>';

  return legenda +
    rotulos(p => n1(p.v), '#B5803C', CORES.gap) +
    '<div style="height:3px;font-size:0;line-height:0">&nbsp;</div>' +
    '<table role="presentation" width="' + LARG_UTIL + '" cellpadding="0" cellspacing="0" ' +
    'border="0" style="width:' + LARG_UTIL + 'px;border-collapse:collapse">' +
    '<tr><td style="height:20px;background:' + CORES.trilho + ';font-size:0;line-height:0">&nbsp;</td></tr>' +
    '<tr><td style="height:2px;background:' + CORES.meta + ';font-size:0;line-height:0">&nbsp;</td></tr>' +
    '<tr><td style="padding:0">' + tabCols(cols) + '</td></tr></table>' +
    '<div style="padding-top:13px;font-size:9.5px;color:#C97C68;letter-spacing:.5px;' +
    'text-transform:uppercase;font-weight:700">Gap &mdash; escala própria, 0 a ' +
    n1(GAMPL) + '</div>' +
    '<div style="height:4px;font-size:0;line-height:0">&nbsp;</div>' +
    rotulos(p => n2(meta - p.v), '#C97C68', CORES.gap) +
    '<div style="height:2px;font-size:0;line-height:0">&nbsp;</div>' +
    tabCols(colsG) +
    '<div style="height:6px;font-size:0;line-height:0">&nbsp;</div>' +
    eixoX +
    '<div style="font-size:10.5px;color:' + CORES.fraco + ';padding-top:8px">' +
    'Escala do painel: ' + n1(piso) + ' a ' + n1(meta) + '. ' + (o.nota || '') + '</div>';
}

/* ── 4. rótulo de seção ──────────────────────────────────────────────────── */
function tituloSecao(t) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    '<tr><td style="border-top:2px solid ' + CORES.premissado + ';padding-top:9px;' +
    'font-family:' + FONTE + ';font-size:14px;font-weight:700;color:' + CORES.ink + '">' +
    esc(t) + '</td></tr></table>';
}
function rotuloBloco(t, sub) {
  return '<div style="font-family:' + FONTE + ';font-size:11px;font-weight:700;color:' +
    CORES.fraco + ';letter-spacing:.8px;text-transform:uppercase">' + esc(t) + '</div>' +
    (sub ? '<div style="font-family:' + FONTE + ';font-size:11px;color:' + CORES.fraco +
      ';padding:3px 0 10px">' + sub + '</div>'
         : '<div style="height:10px;font-size:0;line-height:0">&nbsp;</div>');
}

module.exports = { CORES, FONTE, LARG_UTIL, NCOLS,
                   barraEmpilhada, barrasDivergentes, linhasDesativada,
                   tituloSecao, rotuloBloco, faixa, vazio };
