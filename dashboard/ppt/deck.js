/* ════════════════════════════════════════════════════════════════════════════
   Weekly Report — Orion Manaus · Semana 39
   Gera o .pptx a partir dos MESMOS dados do dashboard (ver data.js).
   Padrão visual do Weekly Report 33: fundo branco, título 40pt, régua laranja,
   Poppins, cards de borda clara e os laranjas da marca.
   ════════════════════════════════════════════════════════════════════════════ */
const pptxgen = require('pptxgenjs');
const fs = require('fs');
const D = require('./data.js');
/* Já não há `img_dims.json`, `img_funil_crop.png` nem `img_gantt.png` aqui: a
   cascata e o gantt passaram a ser DESENHADOS dos dados da semana (19/09/2026).
   Eram capturas de tela que ninguém regerava, e em 19/09 o slide de Faturamento
   mostrava X / X na figura contra X / X nos cartões ao lado.
   A única imagem que sobrou é a capa, que não carrega número nenhum. */
const F = D.fmt;

const OR      = 'F7941D';   // laranja da marca
const OR_DARK = 'FF9400';   // laranja dos subtítulos do template
const INK     = '1A1A1A';
const INK2    = '555555';
const INK3    = '888888';
const INK4    = '9A9A9A';
const LINE    = 'E8E8E8';
const SOFT    = 'FAFAFA';
const TINT    = 'FFF8F0';
const BLUE    = '1565C0';
const GREEN   = '2E7D32';
const RED     = 'BF360C';
const FONT    = 'Poppins';

const W = 13.333, H = 7.5;
const M = 0.42;                       // margem lateral
const CW = W - 2 * M;                 // largura útil

/* ══ A SEMANA, CALCULADA UMA VEZ ════════════════════════════════════════════
   Ela era escrita à MÃO em três lugares (título, nome do arquivo e, pior, dentro
   do JPG da capa) e os três tinham de bater. Nunca bateram por muito tempo: na
   S38 o deck saiu como S37, em 25/09/2026 saía como S38 na Semana 39, e a capa
   ainda dizia "Semana 37 — 07 a 11/09", congelada desde setembro. É a mesma
   regra que já vale para os gráficos: no deck, nenhuma figura carrega número.
   Agora sai da data de hoje, pela semana ISO — a mesma conta do atualizar.py. */
function semanaISO(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));      // quinta da semana
  const jan1 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - jan1) / 86400000 + 1) / 7);
}
const HOJE = new Date();
const SEMANA = semanaISO(HOJE);
/* segunda e sexta da semana corrente, para a linha de datas da capa */
const SEG = new Date(HOJE); SEG.setDate(SEG.getDate() - ((HOJE.getDay() + 6) % 7));
const SEX = new Date(SEG);  SEX.setDate(SEG.getDate() + 4);
const dm = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
const MESES_ABR = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Orion Manaus';
pres.title  = 'Weekly Report — Orion Manaus · Semana ' + SEMANA;
/* Sem isto o tema do arquivo declara Calibri e os gráficos saem em Arial:
   o pptxgenjs só usa Poppins onde fontFace é dito explicitamente. */
pres.theme  = { headFontFace: FONT, bodyFontFace: FONT };

/* ─── peças reutilizadas ─────────────────────────────────────────────────── */
function slideBase(titulo) {
  const s = pres.addSlide();
  s.background = { color: 'FFFFFF' };
  s.addText(titulo, { x: M, y: 0.16, w: CW, h: 0.6, fontFace: FONT, fontSize: 32,
                      color: INK, bold: false, margin: 0, valign: 'middle' });
  /* line:{width:0} vira hairline preto no PowerPoint — pintar o contorno de laranja */
  s.addShape(pres.ShapeType.rect, { x: M, y: 0.82, w: CW, h: 0.028,
    fill: { color: OR }, line: { color: OR, width: 0.5 } });
  return s;
}
function subtitulo(s, txt, y, x, w) {
  s.addText(txt, { x: x == null ? M : x, y, w: w == null ? CW : w, h: 0.3, fontFace: FONT,
                   fontSize: 13, bold: true, color: OR_DARK, margin: 0, valign: 'middle', charSpacing: 0.6 });
}
/* legenda de pizza: quadrinho de cor · nome · percentual · valor */
function pieLegend(s, o) {
  o.items.forEach((it, i) => {
    const y = o.y + i * o.rowH;
    s.addShape(pres.ShapeType.rect, { x: o.x, y: y + o.rowH / 2 - 0.055, w: 0.11, h: 0.11,
      fill: { color: it.c.replace('#', '') }, line: { color: it.c.replace('#', ''), width: 0.5 } });
    s.addText(it.n, { x: o.x + 0.2, y, w: o.w - 0.2 - o.valW, h: o.rowH, fontFace: FONT,
      fontSize: 9, color: INK, margin: 0, valign: 'middle' });
    s.addText(it.v, { x: o.x + o.w - o.valW, y, w: o.valW, h: o.rowH, fontFace: FONT,
      fontSize: 9, bold: true, color: INK, align: 'right', margin: 0, valign: 'middle' });
  });
}
/* card de indicador */
function card(s, o) {
  const lead = !!o.lead;
  s.addShape(pres.ShapeType.roundRect, { x: o.x, y: o.y, w: o.w, h: o.h, rectRadius: 0.04,
    fill: { color: lead ? TINT : SOFT }, line: { color: lead ? OR : 'EEEEEE', width: lead ? 1.25 : 0.75 } });
  const pad = 0.14;
  /* `mid` centra o conteudo na vertical. Serve ao cartao que perdeu o subtitulo
     (03/10/2026): sem ele, numero e rotulo ficavam colados no topo e sobrava
     meio cartao em branco — a mesma queixa que o painel recebeu. */
  if (o.mid) {
    const alt = (o.vh || 0.44) + 0.26 + (o.x2 ? 0.3 : 0);
    o = Object.assign({}, o, { y: o.y + Math.max(0, (o.h - alt) / 2) });
  }
  s.addText(o.v, { x: o.x + pad, y: o.y + pad - 0.02, w: o.w - 2 * pad, h: o.vh || 0.44,
    fontFace: FONT, fontSize: o.vs || 24, bold: true, color: o.vc || OR, margin: 0, valign: 'top' });
  /* `ls`/`xs` sobem o corpo do rótulo e da nota junto com o do número: subir só
     o número deixa o cartão desequilibrado, com um algarismo grande sobre um
     texto miúdo (Fábio, 04/10/2026) */
  s.addText(o.l, { x: o.x + pad, y: o.y + pad + (o.vh || 0.44) - 0.06, w: o.w - 2 * pad, h: 0.26,
    fontFace: FONT, fontSize: o.ls || 10.5, color: INK4, margin: 0, valign: 'top' });
  if (o.x2) s.addText(o.x2, { x: o.x + pad, y: o.y + pad + (o.vh || 0.44) + 0.19, w: o.w - 2 * pad,
    h: o.h - (o.vh || 0.44) - 0.42, fontFace: FONT, fontSize: o.xs || 9, color: INK3, margin: 0, valign: 'top' });
}
/* linha de barra de progresso: rótulo · trilho · valor */
function progressRow(s, o) {
  const trackX = o.x + o.labelW, trackW = o.w - o.labelW - o.valW;
  s.addText(o.n, { x: o.x, y: o.y, w: o.labelW - 0.08, h: o.h, fontFace: FONT, fontSize: 9.5,
                   color: INK, margin: 0, valign: 'middle' });
  s.addShape(pres.ShapeType.roundRect, { x: trackX, y: o.y + o.h / 2 - 0.055, w: trackW, h: 0.11,
    rectRadius: 0.05, fill: { color: 'F2F2F2' }, line: { color: 'F2F2F2', width: 0.5 } });
  const frac = Math.max(0, Math.min(1, o.pct / 100));
  if (frac > 0.004) s.addShape(pres.ShapeType.roundRect, { x: trackX, y: o.y + o.h / 2 - 0.055,
    w: Math.max(trackW * frac, 0.05), h: 0.11, rectRadius: 0.05, fill: { color: o.c }, line: { color: o.c, width: 0.5 } });
  s.addText(o.v, { x: o.x + o.w - o.valW, y: o.y, w: o.valW, h: o.h, fontFace: FONT, fontSize: 9,
                   color: INK2, align: 'right', margin: 0, valign: 'middle' });
}
/* tabela no padrão do template */
function tabela(s, o) {
  /* o cabeçalho aceita `o` como as células, para uma coluna poder sair noutra
     cor — é o que pinta o mês vigente no slide do DRH */
  const cab = arr => arr.map(h => ({ text: h.t, options: Object.assign({ align: h.a || 'right',
    bold: true, fontSize: o.fsCab || 8.5, color: INK3, fill: { color: 'FFFFFF' },
    valign: 'middle' }, h.o || {}) }));
  /* ⚠️ CABEÇALHO DE DUAS LINHAS: `head2` traz a segunda, e aí a primeira usa
     `colspan`/`rowspan` nas opções da célula. É o que agrupa as colunas de mês
     sob "Em processo" no slide do DRH (Fábio, 08/10/2026).
     Com duas linhas, o alinhamento do CORPO não pode mais sair de `head[i]` —
     os índices deixam de casar assim que uma célula ocupa duas colunas. Quem o
     define passa a ser `aCols`. */
  const heads = o.head2 ? [cab(o.head), cab(o.head2)] : [cab(o.head)];
  const alin = i => (o.aCols ? o.aCols[i] : (o.head[i] || {}).a) || 'right';
  /* uma célula pode vir como `{t, o}` para trocar cor ou peso sem que a tabela
     inteira mude — é o que marca a etapa de cada frente no slide de Novos
     Negócios. String simples continua valendo. */
  const rows = o.rows.map(r => r.map((c, i) => {
    const cel = (c && typeof c === 'object' && !Array.isArray(c)) ? c : { t: c };
    return { text: String(cel.t), options: Object.assign({ align: alin(i),
      fontSize: o.fs || 8.5, color: INK2, valign: 'middle' }, cel.o || {}) };
  }));
  /* `rowH` é um piso: o renderizador ainda soma o padding da célula, e com o
     padding padrão (X" de cada lado) uma tabela longa estoura o slide mesmo
     com rowH pequeno. Por isso o padding entra como parâmetro. */
  s.addTable(heads.concat(rows), { x: o.x, y: o.y, w: o.w, colW: o.colW, fontFace: FONT,
    border: { type: 'solid', color: 'F2F2F2', pt: 0.5 }, rowH: o.rowH || 0.2,
    margin: o.pad || [0.03, 0.06, 0.03, 0.06], autoPage: false });
}

/* Cascata Meta × Outlook × Outlook premissado, desenhada com FORMAS.

   ⚠️ Isto era uma imagem (`img_funil_crop.png`), e a imagem não se atualizava.
   Em 19/09/2026 o slide mostrava X / X / X / X na cascata enquanto
   os cartões ao lado, lidos dos mesmos dados, diziam X / X / X / X:
   o PNG estava congelado em 15/09 e nada no pipeline o regerava. Números de duas
   datas no mesmo slide, sem nada avisando — exatamente o que a regra 5 existe
   para impedir.

   Barra flutuante não é tipo nativo do pptxgenjs, mas nada obriga a usar gráfico:
   cinco retângulos posicionados por conta própria resolvem, e passam a nascer do
   mesmo `D.FAT` que alimenta os cartões. */
function cascata(s, o) {
  const itens = o.itens;
  const teto = Math.max(...itens.map(i => Math.max(i.de, i.ate))) * 1.10;
  const rotH = 0.20, valH = 0.17;
  const pisoY = o.y + o.h - rotH;              // linha de base das barras
  const altura = o.h - rotH - valH;            // espaço vertical das barras
  const passo = o.w / itens.length;
  const larg = Math.min(passo * 0.52, 0.72);
  const yDe = v => pisoY - (v / teto) * altura;

  /* eixo: um fio claro, só para as barras não flutuarem no vazio */
  s.addShape(pres.ShapeType.rect, { x: o.x, y: pisoY, w: o.w, h: 0.008,
    fill: { color: 'E8E8E8' }, line: { color: 'E8E8E8', width: 0.25 } });

  itens.forEach((it, i) => {
    const cx = o.x + i * passo + (passo - larg) / 2;
    const yTopo = yDe(Math.max(it.de, it.ate));
    const alt = Math.max(Math.abs(yDe(it.de) - yDe(it.ate)), 0.035);   // piso visível
    s.addShape(pres.ShapeType.rect, { x: cx, y: yTopo, w: larg, h: alt,
      fill: { color: it.c }, line: { color: it.c, width: 0.5 } });
    /* o valor vai ACIMA quando a barra é alta e DENTRO quando ela é cheia —
       um gap de X contra um teto de 190 tem 8px de altura e não comporta texto */
    const dentro = alt > 0.34;
    s.addText(F.nf1.format(it.v == null ? Math.abs(it.ate - it.de) : it.v),
      { x: cx - 0.12, y: dentro ? yTopo + 0.03 : yTopo - valH, w: larg + 0.24, h: valH,
        fontFace: FONT, fontSize: 9, bold: true,
        color: dentro ? 'FFFFFF' : it.c, align: 'center', margin: 0, valign: 'middle' });
    s.addText(it.n, { x: cx - 0.3, y: pisoY + 0.03, w: larg + 0.6, h: rotH - 0.02,
      fontFace: FONT, fontSize: 6.8, color: INK4, align: 'center', margin: 0, valign: 'top' });
  });
}

/* Gantt dos projetos em execução, desenhado com FORMAS.

   ⚠️ Mesma história da cascata: isto era `img_gantt.png`, congelado em 15/09 e
   sem ninguém para regerá-lo. A PEA muda toda semana — projeto que encerra sai,
   data de fim que anda muda a barra — e a figura ficava contando a semana de
   quando foi capturada, ao lado de cartões do dia. Agora nasce de `D.PROJ_ORD`.

   `ini` e `fim` vêm como MM/AAAA; o eixo é mensal e vai do menor início ao maior
   fim, com a marca do mês corrente por cima. */
function gantt(s, o) {
  const mes = (t) => { const [m, a] = String(t).split('/').map(Number); return a * 12 + (m - 1); };
  const rot = (i) => {
    const a = Math.floor(i / 12), m = i % 12;
    return ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m]
      + '/' + String(a).slice(2);
  };
  const ini = Math.min(...o.projetos.map(p => mes(p.ini)));
  const fim = Math.max(...o.projetos.map(p => mes(p.fim)));
  const n = fim - ini + 1;

  const labW = 2.05, eixoH = 0.22;
  const px = o.x + labW, pw = o.w - labW;
  const passo = pw / n;
  const linhaH = (o.h - eixoH) / o.projetos.length;
  const barH = Math.min(linhaH * 0.56, 0.20);

  /* faixas de ano alternadas: sem elas 40 meses viram um borrão */
  let anoAnt = null, faixaX = null;
  for (let i = 0; i <= n; i++) {
    const ano = Math.floor((ini + i) / 12);
    if (i === n || ano !== anoAnt) {
      if (faixaX !== null && Math.floor(anoAnt) % 2 === 0)
        s.addShape(pres.ShapeType.rect, { x: px + faixaX * passo, y: o.y,
          w: (i - faixaX) * passo, h: o.h - eixoH,
          fill: { color: 'FAFAFA' }, line: { color: 'FAFAFA', width: 0.25 } });
      faixaX = i; anoAnt = ano;
    }
  }

  /* o mês corrente: a única linha vertical do gráfico, e a que dá a leitura */
  const hoje = new Date();
  const iHoje = (hoje.getFullYear() * 12 + hoje.getMonth()) - ini;
  if (iHoje >= 0 && iHoje <= n)
    s.addShape(pres.ShapeType.rect, { x: px + iHoje * passo, y: o.y, w: 0.012, h: o.h - eixoH,
      fill: { color: OR }, line: { color: OR, width: 0.25 } });

  o.projetos.forEach((p, i) => {
    const y = o.y + i * linhaH;
    s.addText(p.n, { x: o.x, y, w: labW - 0.1, h: linhaH, fontFace: FONT, fontSize: 8,
      color: INK2, margin: 0, valign: 'middle' });
    const a = mes(p.ini) - ini, b = mes(p.fim) - ini + 1;
    const cor = (D.PROJ_COLOR && D.PROJ_COLOR[p.id] ? String(D.PROJ_COLOR[p.id]).replace('#', '') : OR);
    s.addShape(pres.ShapeType.roundRect, { x: px + a * passo, y: y + (linhaH - barH) / 2,
      w: Math.max((b - a) * passo, 0.06), h: barH, rectRadius: 0.4,
      fill: { color: cor }, line: { color: cor, width: 0.5 } });
    s.addText(p.ini + ' – ' + p.fim,
      { x: px + a * passo, y: y + (linhaH - barH) / 2, w: Math.max((b - a) * passo, 0.06), h: barH,
        fontFace: FONT, fontSize: 6.5, color: 'FFFFFF', align: 'center', margin: 0, valign: 'middle' });
  });

  /* eixo mensal: com muitos meses, rotula de 3 em 3 para não empastar */
  const salto = n > 24 ? 3 : n > 12 ? 2 : 1;
  for (let i = 0; i < n; i += salto)
    s.addText(rot(ini + i), { x: px + i * passo - 0.16, y: o.y + o.h - eixoH + 0.02,
      w: passo + 0.32, h: eixoH - 0.02, fontFace: FONT, fontSize: 6.2, color: INK4,
      align: 'center', margin: 0, valign: 'top' });
}

/* Barras agrupadas Planejado × Outlook com a diferença sob o eixo.

   A área de plotagem é fixada por `layout` (frações da moldura do gráfico), o
   que torna o centro de cada categoria calculável — só assim dá para escrever o
   delta alinhado com a barra. Em troca, o eixo de categorias e a legenda nativos
   são desligados e redesenhados aqui. */
const LAYOUT_PLOT = { x: 0.055, y: 0.04, w: 0.935, h: 0.90 };

function barrasDelta(s, o) {
  const n = o.cats.length;
  const plan = o.plan.map(v => +(v / 1e6).toFixed(2));
  const out  = o.out.map(v => +(v / 1e6).toFixed(2));

  s.addChart(pres.ChartType.bar, [
    { name: 'Planejado', labels: o.cats, values: plan },
    { name: 'Outlook',   labels: o.cats, values: out }
  ], { x: o.x, y: o.y, w: o.w, h: o.h, barDir: 'col', barGapWidthPct: o.gap || 55, fontFace: FONT,
       chartColors: [BLUE, OR], layout: LAYOUT_PLOT,
       showLegend: false, catAxisHidden: true,
       showValue: true, dataLabelPosition: 'outEnd', dataLabelFontFace: FONT,
       dataLabelFontSize: o.dls || 7.5, dataLabelColor: INK2, dataLabelFormatCode: '0.00',
       valAxisLabelFontFace: FONT, valAxisLabelFontSize: 8, valAxisLabelColor: INK4,
       valGridLine: { color: 'F0F0F0', size: 0.5 }, catGridLine: { style: 'none' },
       valAxisMinVal: 0, valAxisMaxVal: o.max, valAxisMajorUnit: o.unit });

  const px = o.x + LAYOUT_PLOT.x * o.w, pw = LAYOUT_PLOT.w * o.w;
  const passo = pw / n, base = o.y + (LAYOUT_PLOT.y + LAYOUT_PLOT.h) * o.h;
  const nomeH = o.nomeH || 0.32;

  o.cats.forEach((c, i) => {
    /* o delta sai dos valores BRUTOS, não dos arredondados que vão para o
       gráfico: com 2 casas em milhões, INFRA-MAN dava −X no deck e −X no
       painel, para o mesmo desvio de R$ X */
    const cx = px + i * passo, d = (o.out[i] - o.plan[i]) / 1e6;
    if (Math.abs(d) >= (o.minDelta || 0.005)) {
      s.addText((d > 0 ? '+' : '−') + Math.abs(d).toFixed(2).replace('.', ','),
        { x: cx, y: base + 0.02, w: passo, h: 0.18, fontFace: FONT, fontSize: 8, bold: true,
          color: d > 0 ? RED : BLUE, align: 'center', margin: 0, valign: 'middle' });
    }
    s.addText(c, { x: cx, y: base + 0.2, w: passo, h: nomeH, fontFace: FONT,
      fontSize: o.cls || 7.5, color: INK3, align: 'center', margin: 0, valign: 'top' });
  });

  /* legenda redesenhada, já que a nativa saiu junto com o eixo */
  const ly = base + 0.24 + nomeH;
  [['Planejado', BLUE], ['Outlook', OR]].forEach(([t, cor], i) => {
    const lx = px + pw / 2 - 1.05 + i * 1.12;
    s.addShape(pres.ShapeType.rect, { x: lx, y: ly + 0.05, w: 0.12, h: 0.12,
      fill: { color: cor }, line: { color: cor, width: 0.5 } });
    s.addText(t, { x: lx + 0.18, y: ly, w: 0.88, h: 0.22, fontFace: FONT, fontSize: 8.5,
      color: INK2, margin: 0, valign: 'middle' });
  });
  return ly + 0.22;   // y onde o bloco termina
}

/* ══ SLIDE 1 — capa ═════════════════════════════════════════════════════════ */
{
  const s = pres.addSlide();
  s.addImage({ path: __dirname + '/capa_2560.jpg', x: 0, y: 0, w: W, h: H });
  /* ⚠️ O JPG TRAZ "Set-2026" e "Semana 37 — 07 a 11/09" GRAVADOS, de setembro.
     Uma figura carregando número é o que a regra do projeto proíbe, e esta
     passou despercebida porque a capa não tem caixa de texto nenhuma — o
     .pptx sai sem a palavra "Semana" em lugar algum e um grep não acha.
     As duas linhas são tapadas com o laranja EXATO do painel (#F18A21, medido
     no próprio arquivo) e reescritas dos valores de hoje.
     As faixas foram medidas no JPG (2560x1440): o mês ocupa y 152-180 e a
     semana y 856-920, com folga até "Report" (termina em 812) e até
     "Propriedade Confidencial". Trocar a arte exige medir de novo. */
  const px = (v, tot, pol) => v / tot * pol;
  const tapa = (y0, y1) => s.addShape(pres.ShapeType.rect, {
    x: 0, y: px(y0, 1440, H), w: px(1340, 2560, W), h: px(y1 - y0, 1440, H),
    fill: { color: 'F18A21' }, line: { color: 'F18A21', width: 0.5 } });

  tapa(140, 192);
  s.addText(MESES_ABR[HOJE.getMonth()] + '-' + HOJE.getFullYear(),
    { x: px(154, 2560, W), y: px(140, 1440, H), w: 3.2, h: px(52, 1440, H),
      fontFace: FONT, fontSize: 13, color: 'FFFFFF', charSpacing: 2.2,
      margin: 0, valign: 'middle' });

  tapa(840, 936);
  /* travessão, como na arte original — não hífen */
  s.addText('Semana ' + SEMANA + ' – ' + dm(SEG) + ' a ' + dm(SEX),
    { x: px(154, 2560, W), y: px(840, 1440, H), w: 6.0, h: px(96, 1440, H),
      fontFace: FONT, fontSize: 26, color: 'FFFFFF', margin: 0, valign: 'middle' });
}

/* ══ SLIDE 2 — Faturamento ══════════════════════════════════════════════════ */
{
  const s = slideBase('Faturamento');
  /* conversões vêm do rótulo TIPO da aba datada, não da diferença entre colunas:
     uma conversão com 100% de probabilidade já está no projeto e teria sido ignorada */
  const convTot = D.CONV_TOTAL;
  const COL = 6.16, RX = M + COL + 0.2;        // duas colunas

  /* ── quadrante superior esquerdo: indicadores ── */
  subtitulo(s, 'INDICADORES DO EXERCÍCIO', 0.94, M, COL);
  const kw = (COL - 0.16) / 2;
  card(s, { x: M, y: 1.24, w: kw, h: 1.08, lead: true, v: F.mi(D.FAT.meta), vs: 24, vh: 0.42,
            l: 'Meta 2026', x2: F.pctf(D.FAT.outlook / D.FAT.meta * 100) + ' coberto pelo outlook' });
  card(s, { x: M + kw + 0.16, y: 1.24, w: kw, h: 1.08, v: F.mi(D.FAT.outlook), vs: 24, vh: 0.42,
            l: 'Outlook premissado',
            x2: 'com as ' + D.CONVERSOES.length + ' conversões em andamento' });
  card(s, { x: M, y: 2.42, w: kw, h: 1.02, v: F.mi(D.FAT.ytdytg), vs: 22, vh: 0.4, vc: BLUE,
            l: 'Outlook (YTD+YTG)', x2: 'contratado e projetado, sem novas assinaturas' });
  card(s, { x: M + kw + 0.16, y: 2.42, w: kw, h: 1.02, v: F.mi(D.FAT.gapFunil) + '  /  ' + F.mi(D.FAT.gapPremissado),
            vs: 18, vh: 0.38, vc: RED, l: 'Gap de funil  /  gap premissado',
            x2: 'meta menos outlook · meta menos outlook premissado' });

  /* ── quadrante superior direito: cascata, desenhada dos dados da semana ── */
  /* As mesmas oito barras do painel (24/09/2026). O deck acompanha porque a
     barra OUTLOOK mudou de significado: passou a ser só o que é Projeto na
     coluna B da planilha (X), e não o YtD total (X). Deixar o deck
     com a versão antiga poria dois "OUTLOOK" diferentes no mesmo relatório. */
  subtitulo(s, 'META × PROJETOS + OPORTUNIDADES (R$ MILHÕES)', 0.94, RX, COL);
  const fh = 1.40;
  const OPT_ROT = { '100': 'OPORT.\n(100%)', '90-95': 'OPORT.\n(90-95%)', '0-90': 'OPORT.\n(0-90%)' };
  const OPT_COR = { '100': '42A5F5', '90-95': '90CAF9', '0-90': 'E0B650' };
  /* empilha o `y` (YtD), como no painel: é o que faz a pilha fechar no
     contratado e os dois gaps serem diferentes. Ver o comentário no
     modelo/tpl_script2.js. */
  let pilha = D.FAT.projetos;
  const faixas = (D.FAT.opt || []).map(f => {
    const de = pilha; pilha += f.y;
    return { n: OPT_ROT[f.k] || f.k, de, ate: pilha, c: OPT_COR[f.k] || BLUE, v: f.y };
  });
  cascata(s, { x: RX, y: 1.24, w: COL, h: fh, itens: [
    { n: 'META',                de: 0,                 ate: D.FAT.meta,     c: '3A3A3A', v: D.FAT.meta },
    { n: 'OUTLOOK',             de: 0,                 ate: D.FAT.projetos, c: BLUE,     v: D.FAT.projetos },
  ].concat(faixas, [
    /* os dois gaps são barras FLUTUANTES: vão até a meta, e é isso que mostra
       que eles são o que falta, não um valor solto.
       GAP DE FUNIL = meta − outlook − as três faixas, o que sobra depois de
       empilhar tudo. Por construção dá o mesmo que o GAP PREMISSADO. */
    { n: 'GAP DE FUNIL',        de: pilha,             ate: D.FAT.meta,     c: RED },
    { n: 'OUTLOOK PREMISSADO',  de: 0,                 ate: D.FAT.outlook,  c: OR,       v: D.FAT.outlook },
    { n: 'GAP PREMISSADO',      de: D.FAT.outlook,     ate: D.FAT.meta,     c: RED },
  ]) });
  /* Uma linha só, por pedido do Fábio (19/09/2026): o detalhe por cliente — quem
     converte quanto e com que probabilidade — passou a ser o quadro de conversões
     aqui embaixo, que diz tudo isso sem precisar de parágrafo. */
  s.addText(D.CONVERSOES.length + ' conversões somam ' + F.mi(convTot) +
            ' sobre o contratado. Gap premissado: ' + F.mi(D.FAT.gapPremissado) + '.',
            { x: RX, y: 1.24 + fh + 0.08, w: COL, h: 0.24, fontFace: FONT, fontSize: 9,
              color: INK3, margin: 0, valign: 'middle' });

  /* ── quadrante inferior esquerdo: pizza ── */
  subtitulo(s, 'COMPOSIÇÃO DO OUTLOOK PREMISSADO', 3.54, M, COL);
  const corte = D.FAT.corteOutros;
  const grandes = D.FAT.clientes.filter(c => c.o >= corte).sort((a, b) => b.o - a.o);
  const peq = D.FAT.clientes.filter(c => c.o < corte);
  /* a reserva vem do mesmo `corCli` do painel: cliente sem cor cai no cinza de
     "Outros" em vez de derrubar o deck inteiro — ver a nota no CLI_COLOR */
  const fatias = grandes.map(c => ({ n: c.n, v: c.o, c: D.corCli(c.n) }));
  fatias.push({ n: 'Outros', v: peq.reduce((a, c) => a + c.o, 0), c: D.COR_OUTROS });
  const tot = fatias.reduce((a, f) => a + f.v, 0);
  s.addChart(pres.ChartType.pie,
    [{ name: 'Outlook premissado', labels: fatias.map(f => f.n), values: fatias.map(f => +f.v.toFixed(3)) }],
    { x: M - 0.16, y: 3.78, w: 2.5, h: 2.5, chartColors: fatias.map(f => f.c.replace('#', '')),
      fontFace: FONT, showLegend: false, showValue: false, showPercent: false,
      dataBorder: { pt: 1.5, color: 'FFFFFF' } });
  /* a altura da linha se ajusta ao nº de fatias: com os fomentos ocupando o
     rodapé, a legenda não pode mais descer até X" */
  const legY = 3.86, legRow = Math.min(0.3, 2.16 / (fatias.length + 1));
  pieLegend(s, { x: M + 2.5, y: legY, w: COL - 2.5, valW: 1.8, rowH: legRow,
    items: fatias.map(f => ({ n: f.n, c: f.c, v: F.pctf(f.v / tot * 100) + '  ·  ' + F.mi(f.v) })) });
  s.addText('Total  ' + F.mi(tot), { x: M + 2.5, y: legY + fatias.length * legRow + 0.02,
    w: COL - 2.5, h: 0.24, fontFace: FONT, fontSize: 9, bold: true, color: INK2, align: 'right', margin: 0 });

  /* ── quadrante inferior direito: o quadro de conversões ─────────────────────
     A mesma tabela da aba de Faturamento do dashboard: é ela que mostra, linha a
     linha, de onde vem a diferença entre o contratado e o premissado. */
  subtitulo(s, 'CONVERSÕES EM ANDAMENTO (R$ MILHÕES)', 3.54, RX, COL);
  const cortaC = (t, n) => (t && t.length > n ? t.slice(0, n - 1) + '…' : (t || ''));
  const convOrd = D.CONVERSOES.slice().sort((a, b) => (b.o - b.y) - (a.o - a.y));
  const nConv = convOrd.length + 2;                       // + cabeçalho + total
  const convRH = Math.min(0.22, 2.34 / nConv);
  /* "Premissado" é o cabeçalho mais largo: com X" ele quebrava em duas linhas
     e empurrava a tabela inteira para baixo */
  tabela(s, { x: RX, y: 3.8, w: COL, colW: [1.06, 2.02, 0.54, 0.86, 0.94, 0.74],
    rowH: convRH, fs: convRH < 0.2 ? 7 : 7.5, pad: [0.02, 0.05, 0.02, 0.05],
    head: [{ t: 'Cliente', a: 'left' }, { t: 'Projeto', a: 'left' }, { t: 'Prob.' },
           { t: 'Contratado' }, { t: 'Premissado' }, { t: 'Increm.' }],
    rows: convOrd.map(c => [
      /* o corte é o que cabe em UMA linha: com 32 os nomes longos quebravam em
         duas e a tabela crescia por baixo do rodapé */
      cortaC(c.cli, 15), cortaC(c.proj, 30), F.pctf(c.prob * 100),
      F.nf2.format(c.y), F.nf2.format(c.o),
      /* incremento zero não é erro: ou a conversão já está 100% dentro do
         contratado, ou a linha ainda não tem cifra. Um travessão diz isso. */
      c.o - c.y > 0.0005 ? { t: '+' + F.nf2.format(c.o - c.y), o: { color: GREEN, bold: true } } : '—',
    ]).concat([[
      { t: 'Total', o: { bold: true, color: INK } },
      { t: convOrd.length + ' conversões', o: { bold: true, color: INK } },
      { t: '—', o: { bold: true, color: INK } },
      { t: F.nf2.format(convOrd.reduce((a, c) => a + c.y, 0)), o: { bold: true, color: INK } },
      { t: F.nf2.format(convOrd.reduce((a, c) => a + c.o, 0)), o: { bold: true, color: INK } },
      { t: '+' + F.nf2.format(convTot), o: { bold: true, color: GREEN } },
    ]]) });

  /* ── rodapé de largura inteira: composição de fomentos ──────────────────────
     Saiu do quadrante para abrir espaço ao quadro de conversões. As mesmas três
     barras, agora lado a lado em vez de empilhadas (pedido de 19/09/2026). */
  subtitulo(s, 'COMPOSIÇÃO DE FOMENTOS', 6.42);
  const fw = CW / D.FAT.fomentos.length;
  D.FAT.fomentos.forEach((f, i) => {
    progressRow(s, { x: M + i * fw, y: 6.76, w: fw - 0.2, h: 0.3, labelW: 0.95, valW: 1.62,
      n: f.n, pct: f.v * 100, c: [OR, BLUE, GREEN][i % 3],
      v: F.pctf(f.v * 100) + '  ·  ' + F.mi(f.v * D.FAT.outlook) });
  });
  s.addNotes((D.FAT_FONTE
      ? 'Base: cubo ' + D.FAT_FONTE.catalogo + ' (PEL de Manaus), extraído em ' + D.FAT_FONTE.extraido +
        '. As apostas de conversão e renovação são as marcadas no painel.\n\n'
      : 'Base: MANAUS PROJETOS OPORTUNIDADES 20260903, aba datada.\n\n')+
    'O SIGN BRIDGE (S2V) saiu partido em duas linhas: uma com o nome e tudo zerado, outra sem nome '+
    'com os R$ 3,32 mi que batem com a PEA. Vale a linha com valor — o total do cliente já estava certo.');
}

/* ══ SLIDE 3 — Novos Negócios ═══════════════════════════════════════════════
   O bloco vive em nn/slide_nn.js — a mesma pasta de onde a aba do dashboard é
   montada, para o slide e a aba não poderem divergir. */
eval(fs.readFileSync(__dirname + '/../nn/slide_nn.js', 'utf8'));

/* ══ SLIDE 4 — DOM ══════════════════════════════════════════════════════════ */
{
  const s = slideBase('DOM — Projetos em Execução');
  const real26 = D.PROJ.reduce((a, p) => a + p.real, 0);
  /* o que encerrou saiu do acompanhamento da PEA, mas está executado */
  const realTot26 = real26 + D.DOM_OUT_ENCERRADO;
  const saldo26 = D.DOM_OUT_VIGENTES - real26;
  const cw = (CW - 3 * 0.16) / 4;
  /* ⚠️ SEM SUBTEXTO (Fábio, 03/10/2026). Os quatro traziam uma linha de
     explicação embaixo do rótulo — "vigentes na PEA, com encerramentos entre
     01/2027 e 03/2029", "todo o DOM, incluindo o que já encerrou" — e, no
     espaço de X", a frase ainda vazava do cartão. O que cada número é está
     no rótulo; a procedência está nas notas do slide. O percentual do realizado
     virou uma linha só, sem a decomposição. */
  /* ⚠️ OS QUATRO SEM SUBTEXTO, e tem de ser os quatro: com três sem e um com, o
     `mid` centra cada cartão pelo seu próprio conteúdo e os números saem em
     alturas diferentes — a fila perde o alinhamento, que é o que faz ler de
     relance. Sem subtexto nenhum o cartão também encolhe de X para X e o
     espaço morto some. O X% do outlook foi para as notas do slide. */
  const cards = [
    { v: String(D.PROJ.length), l: 'Projetos em execução', lead: true },
    { v: F.comp(D.DOM_OUTLOOK_2026), l: 'Outlook 2026 total', vc: INK },
    { v: F.comp(realTot26), l: 'Realizado em 2026', vc: INK },
    { v: F.comp(saldo26), l: 'Saldo restante', vc: INK }
  ];
  subtitulo(s, 'CARTEIRA EM EXECUÇÃO', 0.94);
  cards.forEach((c, i) => card(s, Object.assign({ x: M + i * (cw + 0.16), y: 1.26, w: cw, h: 0.86, vs: 24, vh: 0.42 }, c)));

  subtitulo(s, 'DURAÇÃO DOS PROJETOS EM EXECUÇÃO', 2.34);
  const gw = 11.9, gh = 1.88;
  gantt(s, { x: (W - gw) / 2, y: 2.64, w: gw, h: gh, projetos: D.PROJ_ORD });

  subtitulo(s, 'PLANEJADO × OUTLOOK POR PROJETO — CONTRATO INTEGRAL (R$ MILHÕES)', 2.64 + gh + 0.1);
  barrasDelta(s, { x: M, y: 2.64 + gh + 0.4, w: CW, h: 1.42, gap: 60,
    cats: D.PROJ_ORD.map(p => p.n),
    plan: D.PROJ_ORD.map(p => p.plan), out: D.PROJ_ORD.map(p => p.out),
    max: 7, unit: 2, dls: 8, cls: 8 });
  s.addNotes('Base: PEA Incentivados Atualizado 20260903, fechamento 08/2026. '+
            'Headcount por projeto: Alocação de colaboradores 20260903, período 2026M09.\n\n'+
    'Projetos em execução: vigentes na PEA, com encerramentos entre ' + D.PROJ_ORD[0].fim +
    ' e ' + D.PROJ_ORD[D.PROJ_ORD.length - 1].fim + '. '+
    'Outlook 2026 total: todo o DOM, incluindo o que ja encerrou. '+
    'Realizado: ' + F.pctf(realTot26 / D.DOM_OUTLOOK_2026 * 100) + ' do outlook, '+
    F.comp(real26) + ' na PEA + ' + F.comp(D.DOM_OUT_ENCERRADO) + ' encerrado. '+
    'Saldo restante: a executar de Set a Dez nos ' + D.PROJ.length + ' vigentes.\n\n'+
    'O HARD encerrou em agosto e saiu da PEA: restam 7 extensões vigentes, e o que ele executou passa '+
    'a viver na parcela já encerrada do outlook do ano.');
}

/* ══ SLIDE 5 — DRH ══════════════════════════════════════════════════════════ */
{
  const s = slideBase('DRH');
  subtitulo(s, 'QUADRO DE PESSOAL', 0.94);
  /* ⚠️ O QUADRO VEM DA BASE DE RH, não mais do `drh.js` escrito à mão
     (25/09/2026). Lá doutorandos e mestrandos eram `null` e saíam "n/d" no
     slide mesmo já estando na base, e o total não fechava com as parcelas:
     564 de headcount com 516+50=566 de diretos+indiretos. Agora é a mesma fonte
     do painel — os dois não têm como discordar. */
  const d = D.QUADRO;
  /* sem subtítulo: a linha que repetia "474 CLTs e 91 estagiários" dizia o que
     os dois cartões ao lado já dizem (Fábio, 03/10/2026) — igual no painel */
  /* ⚠️ O CARTÃO GRANDE ENCOLHEU DE LARGURA E CRESCEU DE CORPO (Fábio,
     04/10/2026: "aumenta o tamanho das fontes pra preencher bem o cartão").
     Ele tinha X" para um número de três dígitos e sobrava metade do cartão
     vazio; agora são X" com o número a 88pt. A largura que ele devolveu vai
     para os oito cartões ao lado, que sofriam do mesmo mal. */
  /* ⚠️ 72pt É TETO, NÃO GOSTO. O cartão tem X" menos X" de padding = X"
     úteis, e um algarismo mede ~X do corpo: três dígitos a 88pt dariam X" de
     glifo e o "565" quebrou em "56" / "5", vazando por baixo do cartão. A 72pt
     são ~X" e sobra folga. Headcount de quatro dígitos exige baixar de novo. */
  card(s, { x: M, y: 1.26, w: 2.5, h: 2.3, lead: true, mid: true,
            v: F.int(d.total), vs: 72, vh: 1.12, ls: 12, l: 'Headcount total' });
  /* 4 colunas e não 3: com 3, os 8 cartões virariam três fileiras e a última
     invadiria a seção de vagas, logo abaixo. */
  const gx = M + 2.66, gw = (CW - 2.66 - 3 * 0.16) / 4;
  const nd = (v) => (v == null || v === '' ? null : F.int(v));
  /* a ordem da COLUNA pareia o que se lê junto: contrato, alocação e titulação
     concluída ao lado da em curso — igual ao painel */
  /* ⚠️ `b:'dir'` = a titulação é sobre os RHs DIRETOS, não sobre o quadro
     (02/10/2026). O cartão escreve a base que usou, então quando a base de
     alocação falta ele cai para o quadro inteiro e diz "do quadro" — nunca troca
     de denominador em silêncio. */
  const grid = [
    { v: F.int(d.clts),        l: 'CLTs' },
    { v: nd(d.diretos),        l: 'RHs diretos',   m: true },
    { v: F.int(d.doutores),    l: 'Doutores',    b: 'dir' },
    { v: F.int(d.doutorandos), l: 'Doutorandos', b: 'dir' },
    { v: F.int(d.estagiarios), l: 'Estagiários' },
    { v: nd(d.indiretos),      l: 'RHs indiretos', m: true },
    { v: F.int(d.mestres),     l: 'Mestres',     b: 'dir' },
    { v: F.int(d.mestrandos),  l: 'Mestrandos',  b: 'dir' }
  ];
  /* corpo maior pelo mesmo motivo do cartão grande: o texto ocupava pouco mais
     de metade da largura do cartão e o resto era espaço morto */
  grid.forEach((c, i) => card(s, { x: gx + (i % 4) * (gw + 0.16), y: 1.26 + Math.floor(i / 4) * 1.19,
    w: gw, h: 1.03, vs: 30, vh: 0.50, ls: 12, xs: 10, vc: c.v == null ? INK4 : INK,
    v: c.v == null ? 'n/d' : c.v, l: c.l,
    /* os de alocação declaram o mês: a partição Indireto do Power BI só trouxe
       um, e lido no mês corrente o número seria zero sem nada acusar */
    x2: (() => {
      if (c.v == null) return 'a base de alocação não trouxe alocação indireta';
      const n = +String(c.v).replace(/\./g, '');
      /* ⚠️ O DENOMINADOR DA TITULACAO E O PESQUISADOR (Fabio, 13/10/2026):
         a partir de junior, em alocacao direta, com formacao completa. Sem a
         base de alocacao ele cai para o quadro inteiro e ESCREVE "do quadro" —
         nunca troca de denominador em silencio. O cartao do slide e o do painel
         saem da mesma definicao, entao nao tem como discordar. */
      const porPesq = c.b === 'dir' && d.baseTitulacao === 'pesquisadores' && d.pesquisadores;
      const base = porPesq ? d.pesquisadores : d.total;
      return F.pctf(n / base * 100)
        + (porPesq ? ' dos ' + F.int(d.pesquisadores) + ' pesquisadores' : ' do quadro')
        + (c.m && d.mesAloc ? ' · em ' + d.mesAloc : '');
    })() }));

  /* As vagas passaram a vir da planilha de rampa, como na Visão geral do
     dashboard: a mesma informação por requisição, com modalidade e data, em vez
     do resumo digitado no slide do DRH. */
  /* ⚠️ A TABELA AQUI É A DO TEMPO, não mais a por modalidade (Fábio,
     04/10/2026): cliente na linha, mês na coluna, pela coluna T da rampa. A
     repartição CLT/estágio/bolsista saiu do slide e continua no painel.
     O mês vigente sai do CALENDÁRIO (D.VAGAS.mesHoje), nunca de um índice. */
  const A = D.VAGAS;
  const MESC = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const rotMes = k => k === '—' ? 'Sem prev.'
    : MESC[(+k.split('-')[1]) - 1] + '/' + k.split('-')[0].slice(2);
  /* o "N vagas · N antecipadas" saiu: o subtítulo é longo e os dois se
     sobrepunham. O total está na própria tabela, na coluna Total. */
  /* ⚠️ A TABELA GANHOU PLANEJADO, CONTRATADOS E PROGRESSO (Fábio, 08/10/2026),
     no desenho que ele mandou: Cliente · Planejado · [Em processo: meses +
     Total] · Contratados · Progresso. Com nove colunas ela não cabe mais em
     X": passou a X", e os "Próximos passos" encolheram para o que sobrou. */
  const WTAB = 7.8, XPP = M + WTAB + 0.4;
  subtitulo(s, 'VAGAS POR CLIENTE — PLANEJADO, EM PROCESSO E CONTRATADO', 3.72, M, WTAB);
  /* ⚠️ A FAIXA "CONTRATAÇÕES 2026" SAIU DAQUI (Fábio, 12/10/2026, editando o
     .pptx à mão e mandando seguir assim). Ela tomava o fundo do slide — as
     caixas de cima paravam em X" — e a tabela de vagas, que desde 08/10 tem
     nove colunas e uma linha por cliente, **passava por baixo dos cartões**: na
     S42 as linhas SOUTHRIDGE, Adventura, Oficina PCD e Total saíam atrás deles.
     ⚠️ E `rowH` NÃO RESOLVE: ele é um PISO, não um teto. Encolher o número não
     espreme a linha abaixo do que o corpo do texto ocupa, então com dez clientes
     a tabela estoura por mais que a conta diga que cabe. O que resolve é dar a
     altura do slide inteiro a ela.
     O `blocoContratacoes()` ficou logo abaixo, desativado — os seis números
     continuam na Visão geral do painel. */
  const YFIM_MEIO = 6.86;
  const nLinV = A.tempo.length + 3;           // + 2 de cabeçalho + total
  const rowHV = Math.min(0.26, (YFIM_MEIO - 4.06) / nLinV);
  /* as colunas fixas somam X"; o que sobra se reparte entre os meses, para a
     tabela aguentar uma semana com cinco ou seis colunas de mês */
  const W_CLI = 1.5, W_PLAN = 0.72, W_TOT = 0.62, W_CONTR = 0.82, W_PCT = 1.20;
  const wMes = (WTAB - W_CLI - W_PLAN - W_TOT - W_CONTR - W_PCT) / A.colsMes.length;
  const corMes = k => k === A.mesHoje ? 'C62828' : k === A.mesProx ? 'A66A00' : null;
  const celMes = (n, j) => { const cor = corMes(A.colsMes[j]);
    return cor ? { t: n || '—', o: { color: cor, bold: true } } : (n || '—'); };
  /* ⚠️ O PROGRESSO É CONTRATADOS ÷ PLANEJADO, e os dois saem da MESMA
     população: o contratado é a parte do planejado que já fechou. Cliente sem
     plano sai com "—", nunca com 0% — ele não deixou de entregar nada. */
  const pctCel = c => c.pct == null ? { t: '—', o: { color: INK4 } }
    : { t: F.pctf(c.pct), o: { color: c.pct >= 100 ? GREEN : c.pct >= 50 ? INK2 : INK3,
                               bold: c.pct >= 100 } };
  tabela(s, { x: M, y: 4.06, w: WTAB,
    colW: [W_CLI, W_PLAN].concat(A.colsMes.map(() => wMes), [W_TOT, W_CONTR, W_PCT]),
    rowH: rowHV, fs: rowHV < 0.24 ? 8 : 8.5, fsCab: 8,
    aCols: ['left'],
    /* linha 1: os grupos. "Em processo" cobre os meses + o Total deles; o resto
       desce as duas linhas com `rowspan`. */
    head: [{ t: 'Cliente', a: 'left', o: { rowspan: 2, valign: 'middle' } },
           { t: 'Planejado', o: { rowspan: 2, valign: 'middle' } },
           { t: 'Em processo', a: 'center',
             o: { colspan: A.colsMes.length + 1, align: 'center' } },
           { t: 'Contratados', o: { rowspan: 2, valign: 'middle' } },
           { t: 'Progresso', o: { rowspan: 2, valign: 'middle' } }],
    head2: A.colsMes.map(k => ({ t: rotMes(k), o: corMes(k) ? { color: corMes(k) } : null }))
           .concat([{ t: 'Total' }]),
    rows: A.tempo.map(c => [{ t: c.cli, o: { color: INK } }, c.plan || '—']
        .concat(c.por.map(celMes), [c.tot || '—', c.contr || '—', pctCel(c)]))
      .concat([[{ t: 'Total', o: { bold: true, color: INK } }, A.planTot || '—']
        .concat(A.totMes.map(celMes),
                [A.tot || '—', A.contrTot || '—',
                 { t: A.pctTot == null ? '—' : F.pctf(A.pctTot), o: { bold: true, color: INK } }])]) });
  /* o rodapé que o Fábio pediu: curto, um mês, dois números. Sem ele a coluna do
     mês se lê como "tudo do zero" e a criticidade sobe sem motivo.
     ⚠️ ELE SEGUE A TABELA, não um `y` fixo. Preso em X" ele atravessava as
     linhas SOUTHRIDGE e Adventura — dá para ler no .pptx da S41 — porque a tabela cresce
     com o número de clientes. O teto continua existindo, senão numa semana de
     doze clientes ele sairia do slide. A altura da linha é o `rowH` medido, não
     `rowH + padding`: é a mesma conta do report do DRH. */
  const yRodDrh = Math.min(4.06 + (nLinV + 1) * rowHV + 0.10, 7.04);
  s.addText((A.nMes ? rotMes(A.mesHoje) + ': ' + A.nMesComCand + ' das ' + A.nMes +
      ' já com candidato em processo.  ·  ' : '') +
      'Progresso = contratados ÷ planejado, sobre as vagas com mês orçado.',
    { x: M, y: yRodDrh, w: WTAB, h: 0.2, fontFace: FONT, fontSize: 8,
      color: INK3, margin: 0, valign: 'middle' });

  /* ⚠️ OS DESTAQUES SÃO OS "PRÓXIMOS PASSOS" do Staff_Template (Fábio,
     25/09/2026), e não mais o `DRH.highlights` escrito à mão. É a mesma lista
     que a aba do DRH mostra; o DRH saiu do slide de Áreas de Apoio porque
     passou a ser dito aqui. Sem slide na semana, cai na lista antiga. */
  const tpDRH = (D.DRH_STAFF && D.DRH_STAFF.topicos) || [];
  const pp = (tpDRH.find(t => /pr[oó]ximos/i.test(t.t)) || {}).itens || [];
  const dest = (pp.length ? pp : (D.DRH.highlights || []))
    .map(h => (typeof h === 'string' ? h : h.v));
  subtitulo(s, 'PRÓXIMOS PASSOS', 3.72, XPP, M + CW - XPP);
  /* a caixa é fixa (X a X) e o nº de itens varia por semana: com mais de
     quatro, o corpo diminui em vez de a lista vazar no rodapé */
  /* a caixa encolheu para abrir a faixa de Contratações: o corpo cai mais cedo */
  const hFs = dest.length > 5 ? 9.5 : dest.length > 3 ? 10.5 : 11.5;
  s.addText(dest.length
      ? dest.map((h, i) => ({ text: h,
          options: { bullet: { code: '2022' }, breakLine: i < dest.length - 1,
                     paraSpaceAfter: hFs > 10.5 ? 8 : 5 } }))
      : [{ text: 'O DRH nao entregou o slide desta semana.' }],
    { x: XPP, y: 4.06, w: M + CW - XPP, h: YFIM_MEIO - 4.06, fontFace: FONT,
      fontSize: hFs, color: INK2, margin: 0, valign: 'top' });

  /* ══ Contratações do ano — DESATIVADO em 12/10/2026 ════════════════════════
     Uma linha de cartões no fim do slide, os mesmos seis da Visão geral do
     painel. O Fábio tirou a faixa editando o .pptx à mão e mandou seguir assim:
     a tabela de vagas cresceu para nove colunas e uma linha por cliente, e
     passou a sair POR BAIXO destes cartões. Os seis números continuam na Visão
     geral do painel; o código fica porque o espaço volta no dia em que a tabela
     encolher. Para reativar: devolver `YFIM_MEIO` a X" e trocar o `false`. */
  const MOSTRAR_CONTRAT = false;
  const K = D.CONTRAT;
  if (MOSTRAR_CONTRAT && K && K.tot) {
    const pcK = (n, d) => (d ? F.pctf(n / d * 100) : '—');
    subtitulo(s, 'CONTRATAÇÕES ' + new Date().getFullYear(), YFIM_MEIO + 0.02);
    /* ⚠️ O RÓTULO NOMEIA A COISA; A PORCENTAGEM VEM DEPOIS, numa linha própria
       (Fábio, 03/10/2026). Antes o rótulo começava pelo percentual — "X% dos
       estagiários do quadro" — e os dois últimos cartões ficaram ilegíveis: ele
       não conseguiu dizer do que se tratava, e chutou (certo) "estagiários
       efetivados e bolsistas efetivados". Número grande + o nome + a base. */
    const kc = [
      { v: F.int(K.tot),  l: 'Contratações',  lead: true },
      { v: F.int(K.clt),  l: 'CLTs',                   p: pcK(K.clt, K.tot) },
      { v: F.int(K.est),  l: 'Estagiários',            p: pcK(K.est, K.tot) },
      { v: F.int(K.bol),  l: 'Bolsistas',              p: pcK(K.bol, K.tot) },
      { v: F.int(K.efet), l: 'Estagiários efetivados',
        p: K.totEst ? pcK(K.efet, K.totEst) + ' do quadro' : '' },
      { v: F.int(K.bolEfet), l: 'Bolsistas efetivados',
        p: K.bolApr ? pcK(K.bolEfet, K.bolApr) + ' dos aproveitamentos' : '' },
    ];
    const kw = (CW - 5 * 0.12) / 6, ky = YFIM_MEIO + 0.34, kh = 0.88;
    kc.forEach((c, i) => {
      const kx = M + i * (kw + 0.12);
      s.addShape(pres.ShapeType.roundRect, { x: kx, y: ky, w: kw, h: kh, rectRadius: 0.04,
        fill: { color: c.lead ? TINT : SOFT },
        line: { color: c.lead ? OR : 'EEEEEE', width: c.lead ? 1.25 : 0.75 } });
      s.addText(c.v, { x: kx + 0.11, y: ky + 0.05, w: kw - 0.22, h: 0.30, fontFace: FONT,
        fontSize: 19, bold: true, color: OR, margin: 0, valign: 'top' });
      s.addText(c.l, { x: kx + 0.11, y: ky + 0.35, w: kw - 0.22, h: 0.30, fontFace: FONT,
        fontSize: 8.5, color: INK2, margin: 0, valign: 'top' });
      if (c.p) s.addText(c.p, { x: kx + 0.11, y: ky + 0.63, w: kw - 0.22, h: 0.22, fontFace: FONT,
        fontSize: 7.5, color: INK4, margin: 0, valign: 'top' });
    });
  }
  /* o quadro vem de uma base só e as parcelas fecham por construção; o que pode
     divergir é a base de alocação, que tem outro universo — se divergir, sai */
  const somaTipo = d.clts + d.estagiarios;
  const ress = [];
  if (somaTipo !== d.total) ress.push('CLTs + estagiários = ' + F.int(somaTipo));
  s.addText('Fonte: quadro de pessoal pela base de RH (' + (d.arquivo || '—') +
    '); próximos passos pelo Staff_Template; vagas pela planilha de rampa de ' +
    (D.VAGAS && D.VAGAS.base ? String(D.VAGAS.base).split('-').reverse().join('/') : '—') + '.' +
    (ress.length
      ? '  ⚠️ As parcelas não fecham com o total de ' + F.int(d.total) + ': ' + ress.join(' e ') + '.'
      : ''),
    { x: M, y: 7.16, w: CW, h: 0.26, fontFace: FONT, fontSize: 8.5, color: INK4, margin: 0 });
  s.addNotes('Quadro de pessoal: base de RH (RHs em departamentos), a mesma dos graficos do '+
    'painel. Proximos passos: Staff_Template da semana. Vagas: planilha de rampa.');
}

/* ══ SLIDE 6 — DGR ══════════════════════════════════════════════════════════ */
{
  const s = slideBase('DGR');
  subtitulo(s, 'CONTRATOS & CONVÊNIOS — ACOMPANHAMENTO', 0.94);
  const g = D.DGR, moto = g.itens.filter(i => i.moto).length;
  /* ⚠️ SUBTEXTOS ENXUTOS (Fábio, 03/10/2026). O cartão grande repetia, por
     extenso, os dois números que estão nos cartões ao lado; os de cima
     explicavam o que já está no rótulo ("análise jurídica ou de negócio"). Ficou
     só a porcentagem, e DEPOIS do rótulo — nunca na frente dele. Nos dois com
     (*) o subtexto fica, porque é ele que diz de que total se está tirando. */
  card(s, { x: M, y: 1.24, w: 3.0, h: 1.96, lead: true, mid: true,
            v: F.int(g.total), vs: 40, vh: 0.78, l: 'Total em andamento' });
  const gx = M + 3.16, gw = (CW - 3.16 - 0.16) / 2;
  const grid = [
    { v: F.int(g.requerAcao), l: 'Requer nossa atenção', vc: RED,
      x2: F.pctf(g.requerAcao / g.total * 100) + ' da carteira' },
    { v: F.int(g.aguardandoParceiro), l: 'Aguardando parceiro', vc: INK,
      x2: F.pctf(g.aguardandoParceiro / g.total * 100) + ' da carteira' },
    { v: F.int(g.requerAcaoSemMoto), l: 'Requer nossa atenção (*)', vc: RED,
      x2: 'de ' + g.requerAcao + ' · ' + (g.requerAcao - g.requerAcaoSemMoto) + ' são Northwind' },
    { v: F.int(g.aguardParceiroSemMoto), l: 'Aguardando parceiro (*)', vc: INK,
      x2: 'de ' + g.aguardandoParceiro + ' · ' + (g.aguardandoParceiro - g.aguardParceiroSemMoto) + ' são Northwind' }
  ];
  grid.forEach((c, i) => card(s, Object.assign({ x: gx + (i % 2) * (gw + 0.16),
    y: 1.24 + Math.floor(i / 2) * 1.0, w: gw, h: 0.9, vs: 22, vh: 0.36 }, c)));
  /* mesma redação curta do painel (23/09/2026) — a interpolação saiu com o texto */
  s.addText('(*) Desconsiderando contratos Northwind',
    { x: M, y: 3.2, w: CW, h: 0.24, fontFace: FONT, fontSize: 8.5, color: INK4, margin: 0 });

  const semMoto = g.itens.filter(i => !i.moto);
  subtitulo(s, 'CONTRATOS & CONVÊNIOS EM ANDAMENTO (*)', 3.5);
  const corta = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  /* o subtítulo ocupa até X"; a tabela começa depois disso e divide o que
     sobra até o rodapé pelo nº de linhas — o número de contratos muda toda semana */
  const dY = 3.84, dRH = Math.min(0.21, (7.04 - dY) / (semMoto.length + 1));
  tabela(s, { x: M, y: dY, w: CW, colW: [1.85, 4.7, 2.5, 2.35, 1.09], rowH: dRH, fs: 7,
    head: [{ t: 'Parceiro', a: 'left' }, { t: 'Projeto', a: 'left' }, { t: 'Assunto', a: 'left' },
           { t: 'Status', a: 'left' }, { t: 'Frente', a: 'left' }],
    rows: semMoto.map(i => [corta(i.p, 26), corta(i.p2, 68), corta(i.a, 34), i.s,
                            i.f === 'nossa' ? 'Ação nossa' : 'Parceiro']) });
  s.addNotes('Base: 1. Controle de SSJ_BENNER_Base 20260903.');
}

/* ══ Juntar o par assunto/texto da APC ══════════════════════════════════════
   O slide tinha texto demais (Fábio, 03/10/2026) e quase todo ele era da APC:
   16 bullets no STATUS onde há 8 assuntos. Ela escreve ALTERNANDO uma linha de
   assunto e uma de texto — "Obra 12º andar The Office" / "SSJ em andamento." —,
   e o slide mostrava as duas como itens irmãos.

   ⚠️ O FORMATO É DETECTADO, NÃO SUPOSTO LINHA A LINHA. Um item é assunto quando
   não termina em pontuação de frase e o seguinte termina; a junção só acontece
   se esse padrão cobrir a MAIORIA da caixa. Assim a APC é compactada e a ACM, o
   DTI e o DRH — que escrevem lista corrida, sem assunto — passam intactos, sem
   ninguém decidir isso por área. O AIP já vem com "Assunto: texto" numa linha
   só e também não é tocado.
   Nada é reescrito nem resumido: o texto que sai é o mesmo, com os dois pedaços
   na mesma linha. Reescrever a frase de uma área seria pôr palavra na boca dela. */
const TERMINA_FRASE = /[.!?…]\s*$/;
function compactarArea(a) {
  const topicos = (a.topicos || []).map(t => {
    const itens = (t.itens || []).map(it => (typeof it === 'string' ? it : it.v));
    let pares = 0;
    for (let i = 0; i + 1 < itens.length; i += 2)
      if (!TERMINA_FRASE.test(itens[i]) && TERMINA_FRASE.test(itens[i + 1])) pares++;
    const maxPares = Math.floor(itens.length / 2);
    if (!maxPares || pares / maxPares < 0.6) return t;      // lista corrida: fica como está
    /* ⚠️ DETECTADO O FORMATO, TODOS OS PARES SE JUNTAM — e não só os que, um a
       um, terminam em ponto. Com a regra estrita por par, o PRÓXIMOS PASSOS da
       APC saía pela metade: "Assinar contrato" e "Enviar NF para provisão" não
       levam ponto final e ficavam soltos, enquanto "Negociar e gerar OC." se
       juntava. Quem diz que a caixa alterna é a caixa inteira, não a linha. */
    const novos = [];
    for (let i = 0; i < itens.length; i += 2) {
      const a1 = itens[i], a2 = itens[i + 1];
      novos.push(a2 ? a1.replace(/[\s:–—-]+$/, '') + ' — ' + a2 : a1);
    }
    return Object.assign({}, t, { itens: novos });
  });
  return Object.assign({}, a, { topicos: topicos.map(limitarTopico) });
}

/* ══ Teto de itens por caixa ════════════════════════════════════════════════
   Mesmo com os pares juntos o slide continuou com texto demais (Fábio,
   03/10/2026). O corte é por NÚMERO DE ITENS, nunca por tamanho de frase:
   truncar "Não realizar dentro do CAPEX 2026" no meio pode inverter o sentido
   do que a área escreveu, enquanto deixar um item de fora é uma omissão que o
   próprio slide declara — e o texto inteiro continua na aba do painel.
   A ordem é a do slide de origem: quem escolhe o que vem primeiro é a área. */
const TETO_ITENS = 5;
function limitarTopico(t) {
  const itens = t.itens || [];
  if (itens.length <= TETO_ITENS) return t;
  const sobra = itens.length - TETO_ITENS;
  return Object.assign({}, t, {
    itens: itens.slice(0, TETO_ITENS),
    sobra: sobra,
  });
}

/* ══ SLIDE 7 — Áreas de Apoio ═══════════════════════════════════════════════
   Era o slide do AIP sozinho. Desde a Semana 38 as cinco áreas entregam um
   Staff_Template único, e o Fábio pediu (19/09/2026) as cinco num slide só —
   uma coluna por área, com as três listas que o slide de origem entrega.
   Cabe porque o corpo se ajusta ao volume da semana: a coluna mais cheia manda
   no tamanho de todas, para as cinco lerem no mesmo tom. */
{
  const s = slideBase('Áreas de Apoio');
  const AR = (D.APOIO || []).map(compactarArea);
  const Y0 = 1.22, YFIM = 6.86;                  // faixa útil entre a régua e o rodapé
  if (AR.length) {
    const gap = 0.16, cwA = (CW - (AR.length - 1) * gap) / AR.length;
    const txt = it => (typeof it === 'string' ? it : it.v);
    const REC = 8;                                  // recuo do marcador, em pontos
    /* Altura estimada da coluna mais cheia, em polegadas. A estimativa é o que
       impede a coluna de vazar por cima do rodapé — a primeira versão media em
       linhas e ignorava o recuo do marcador e o espaço entre itens, e o DRH
       passou por baixo do slide. Aqui entram os três. */
    const alturaCol = fs => {
      /* X de largura média por ponto de corpo e X de entrelinha: aferido
         contra o render da S38, em que a coluna mais cheia (DRH) mede X" */
      const cpl = Math.max(10, Math.floor((cwA - REC / 72 - 0.10) * 72 / (fs * 0.52)));
      const lh = fs * 1.18 / 72, esp = (fs > 7 ? 4 : 2) / 72;
      return Math.max(...AR.map(a => a.topicos.reduce((h, t) => h + lh * 1.1 + 0.05 +
        (t.sobra ? lh + esp : 0) +            /* a linha "+ N no painel" também ocupa */
        (t.itens.length
          ? t.itens.reduce((m, it) => m + lh * Math.ceil(txt(it).length / cpl) + esp, 0)
          : lh), 0)));
    };
    let fs = 8.5;
    while (fs > 5.5 && alturaCol(fs) > YFIM - Y0 - 0.64) fs -= 0.25;

    AR.forEach((a, i) => {
      const x = M + i * (cwA + gap);
      /* a sigla é o que identifica a área; o nome por extenso vira legenda */
      const sig = (a.nome || '').split('—')[0].trim();
      const ext = (a.nome || '').split('—').slice(1).join('—').trim();
      s.addShape(pres.ShapeType.rect, { x, y: Y0, w: cwA, h: 0.03,
        fill: { color: OR }, line: { color: OR, width: 0.5 } });
      s.addText(sig, { x, y: Y0 + 0.08, w: cwA, h: 0.28, fontFace: FONT, fontSize: 13,
        bold: true, color: INK, margin: 0, valign: 'middle' });
      s.addText(ext, { x, y: Y0 + 0.34, w: cwA, h: 0.22, fontFace: FONT, fontSize: 7.5,
        color: INK4, margin: 0, valign: 'middle' });

      const runs = [];
      a.topicos.forEach((t, j) => {
        if (j) runs.push({ text: '', options: { breakLine: true, fontSize: fs * 0.5 } });
        runs.push({ text: t.t.toUpperCase(), options: { bold: true, fontSize: fs * 0.92,
          color: /risco/i.test(t.t) ? 'B71C1C' : OR_DARK, charSpacing: 0.4, breakLine: true } });
        if (!t.itens.length) {
          runs.push({ text: '— não preenchido', options: { italic: true, color: INK4, breakLine: true } });
          return;
        }
        /* indent curto: no padrão o marcador fica longe do texto e a coluna,
           que já é estreita, perde um terço da largura no recuo */
        t.itens.forEach((it, q) => runs.push({ text: txt(it),
          options: { bullet: { code: '2022', indent: REC }, breakLine: q < t.itens.length - 1,
                     paraSpaceAfter: fs > 7 ? 4 : 2 } }));
        runs[runs.length - 1].options.breakLine = true;
        /* o que ficou de fora é dito, não escondido */
        if (t.sobra) runs.push({ text: '+ ' + t.sobra + ' no painel',
          options: { italic: true, color: INK4, fontSize: fs * 0.9, breakLine: true } });
      });
      s.addText(runs, { x, y: Y0 + 0.6, w: cwA, h: YFIM - Y0 - 0.6, fontFace: FONT,
        fontSize: fs, color: INK2, margin: 0, valign: 'top', lineSpacingMultiple: 0.94 });
    });
    const vazias = AR.filter(a => a.topicos.some(t => !t.itens.length))
      .map(a => (a.nome || '').split('—')[0].trim());
    s.addText('Fonte: Staff_Template da semana.' + (vazias.length
        ? '  ⚠️ Caixa em branco no slide de origem: ' + vazias.join(', ') + '.' : ''),
      { x: M, y: YFIM + 0.06, w: CW, h: 0.26, fontFace: FONT, fontSize: 8.5, color: INK4, margin: 0 });
  } else {
    s.addShape(pres.ShapeType.roundRect, { x: M, y: 1.3, w: CW, h: 1.5, rectRadius: 0.04,
      fill: { color: SOFT }, line: { color: 'E2E2E2', width: 0.75, dashType: 'dash' } });
    s.addText('Sem destaques nesta semana', { x: M + 0.3, y: 1.55, w: CW - 0.6, h: 0.4,
      fontFace: FONT, fontSize: 17, bold: true, color: INK2, margin: 0 });
    s.addText('O Staff_Template da semana não chegou. Assim que o arquivo for posto na pasta '+
              'da semana, esta seção passa a ser preenchida automaticamente.',
      { x: M + 0.3, y: 2.0, w: CW - 0.6, h: 0.6, fontFace: FONT, fontSize: 11, color: INK3, margin: 0 });
  }
  s.addNotes('As cinco áreas (DRH, APC, ACM, AIP e DTI) entregam um Staff_Template único, lido '+
    'pelo geradores/gen_staff.py. O texto integral de cada área está na aba Áreas de Apoio do '+
    'dashboard; aqui ele vem resumido no espaço de um slide.');
}

/* ══ SLIDE 8 — SG&A ═════════════════════════════════════════════════════════ */
{
  const s = slideBase('SG&A — Projetos Internos');
  const T = D.SGA.total, ccs = D.SGA.ccs.slice().sort((a, b) => b.plan - a.plan);
  const ad = (T.realYtd - T.planYtd) / T.planYtd * 100;
  /* o rótulo do período realizado, do próprio bloco — ver a nota no cartão */
  const rotYtdSga = () => {
    const m = D.SGA.meses || [], n = D.SGA.closed || 0;
    if (!n || !m.length) return 'Realizado no ano';
    return n === 1 ? 'Realizado em ' + m[0]
                   : 'Realizado ' + m[0] + '–' + m[Math.min(n, m.length) - 1];
  };
  subtitulo(s, 'FECHAMENTO ' + D.SGA.fechamento, 0.94);
  const cw = (CW - 4 * 0.15) / 5;
  const cards = [
    { v: F.comp(T.out), l: 'Outlook 2026', x2: F.brl(T.out), lead: true },
    { v: F.comp(T.plan), l: 'Planejado 2026', x2: F.brl(T.plan), vc: INK },
    { v: F.scomp(T.desvio), l: 'Desvio projetado', x2: F.spctf(T.desvioPct) + ' vs. orçamento', vc: RED },
    /* ⚠️ O MÊS E O "DECORRIDO" SAEM DO DADO, nunca escritos à mão (09/10/2026).
       Os dois estavam fixos — "Jan–Ago" e "X% do ano decorrido", que é 8/12 —
       e a PEA Internos fechou SETEMBRO: o cartão passou a somar nove meses
       dizendo oito, e o rodapé do outro a comparar com a fração errada do ano.
       Número certo com rótulo velho é pior que número velho: quem lê não tem
       como desconfiar. `D.SGA.closed` é quantos meses fecharam. */
    { v: F.comp(T.realYtd), l: rotYtdSga(),
      x2: F.spctf(ad) + ' vs. ' + F.comp(T.planYtd) + ' planejados no período', vc: INK },
    { v: F.pctf(T.realYtd / T.plan * 100), l: 'Execução vs planejado',
      x2: F.pctf((D.SGA.closed || 0) / 12 * 100) + ' do ano decorrido', vc: INK }
  ];
  cards.forEach((c, i) => card(s, Object.assign({ x: M + i * (cw + 0.15), y: 1.26, w: cw, h: 1.12, vs: 20, vh: 0.38 }, c)));

  subtitulo(s, 'PLANEJADO × OUTLOOK (R$ MILHÕES)', 2.56, M, 6.55);
  /* um encurtador só, usado no gráfico e na lista de execução — nomes
     diferentes para o mesmo centro de custo no mesmo slide confundem */
  const CURTO = n => n.replace('Sustentabilidade Amazônia', 'Sustent. Amazônia')
                      .replace('Novos Negócios-MAN', 'Novos Negócios');
  barrasDelta(s, { x: M, y: 2.86, w: 6.55, h: 3.5, gap: 50,
    cats: ccs.map(c => CURTO(c.curto).replace(' ', '\n')),
    plan: ccs.map(c => c.plan), out: ccs.map(c => c.out),
    max: 6, unit: 2, dls: 7, cls: 7, nomeH: 0.42 });

  subtitulo(s, 'EXECUÇÃO DO OUTLOOK POR CENTRO DE CUSTO', 2.56, 7.16, CW - 6.74);
  /* mesma nota do cartão: período e referência saem do dado, não do teclado */
  s.addText('Realizado de ' + (D.SGA.meses || ['Jan'])[0] + ' a ' +
      (D.SGA.meses || [])[Math.max(0, (D.SGA.closed || 1) - 1)] +
      ' contra o outlook de cada centro de custo. Referência: ' +
      F.pctf((D.SGA.closed || 0) / 12 * 100) + ' do exercício decorrido.',
    { x: 7.16, y: 2.86, w: CW - 6.74, h: 0.24, fontFace: FONT, fontSize: 8.5, color: INK3, margin: 0 });
  const exec = ccs.slice().sort((a, b) => (b.realYtd / b.out) - (a.realYtd / a.out));
  exec.forEach((c, i) => {
    const pct = c.out > 0 ? c.realYtd / c.out * 100 : 0;
    progressRow(s, { x: 7.16, y: 3.2 + i * 0.36, w: CW - 6.74, h: 0.3, labelW: 1.8, valW: 1.9,
      n: CURTO(c.curto), pct, c: pct > 100 ? RED : pct >= 40 ? GREEN : 'FB8C00',
      v: F.pctf(pct) + '  ·  ' + F.comp(c.realYtd) });
  });
  const tp = T.realYtd / T.out * 100;
  progressRow(s, { x: 7.16, y: 3.2 + exec.length * 0.36 + 0.08, w: CW - 6.74, h: 0.3,
    /* ardósia, não laranja: as outras barras usam cor como status e o total
     não é um status — laranja aqui lia como 'abaixo da referência' */
    labelW: 1.8, valW: 1.9, n: 'Total SG&A', pct: tp, c: '455A64',
    v: F.pctf(tp) + '  ·  ' + F.comp(T.realYtd) });
  s.addNotes('Base: PEA Internos 20260911, fechamento 08/2026. O SSM MAN-CC voltou à extração: '+
    'são '+D.SGA.ccs.length+' centros de custo.');
}

/* ⚠️ o número da semana é escrito à mão, aqui e no título acima — não sai de
   cálculo. As duas "Semana 37" que sobram no arquivo são ATRIBUIÇÃO DE FONTE
   (APC e AIP.pptx), e só mudam quando o slide novo da área chegar. */
/* DECK_SAIDA existe para ensaio: com o .pptx aberto no PowerPoint o Windows
   trava o arquivo e a geração morre em EBUSY. A rotina nunca define a variável. */
const NOME_PPTX = 'Weekly_Report_Orion_S' + SEMANA + '.pptx';
const OUT = process.env.DECK_SAIDA || __dirname + '/' + NOME_PPTX;
/* o botão de download do painel precisa do MESMO nome, e ele era escrito à mão
   no modelo/tpl_script2.js. Agora sai daqui, e o build.py o substitui na marca
   __PPTX_NOME__ — um lugar só, sem dois valores para manter iguais. */
fs.writeFileSync(__dirname + '/pptx_nome.txt', NOME_PPTX, 'utf8');
pres.writeFile({ fileName: OUT }).then(() => console.log('gerado:', OUT));
