/* ═══ INFRA — contratos de infraestrutura da unidade ════════════════════════
   Fonte: "Gestão de Contratos Manaus.xlsx" (SharePoint, site TaskForce_vMX),
   lida por geradores/gen_infra.py. Desenho decidido pelo agente de UX/UI em
   16/11/2026, a partir do dado real: poucas repartições fortes (status,
   unidade), uma cauda longa de tipo (16 valores, tratada como ranking de
   apoio, nunca protagonista), e uma pergunta central — o que vence quando.

   ⚠️ O STATUS JÁ VEM CLASSIFICADO PELA PLANILHA (regra 3): Vigente/Renovação/
   Atenção/Vencido são as quatro faixas que a fórmula de origem calcula a
   partir de `diasBid` (dias até o fim da vigência), e CANCELADO é uma
   sobrescrita manual que o próprio DRH/AIP faz quando um contrato para de
   valer apesar do que a data diria. Este módulo nunca recalcula status a
   partir de data — só lê o texto que já veio pronto. */

/* a ordem é a de risco crescente da própria planilha; a cor de cada faixa é
   a mesma do semáforo da origem (Vigente verde · Renovação âmbar · Atenção
   vermelho), e Vencido ganha o roxo exato da planilha — ver a nota do token
   --vencido no tpl_head.html. Cancelado fica de fora do funil de propósito:
   não é um quinto grau de risco, é uma saída do esquema (mesma razão por que
   "on hold"/"perdida" não entram no funil verde→vermelho de Novos Negócios). */
const STATUS_FUNIL = [
  { k:'Vigente',   rot:'Vigente',   cor:'var(--ok)' },
  { k:'Renovação', rot:'Renovação', cor:'var(--amber)' },
  { k:'Atenção',   rot:'Atenção',   cor:'var(--red)' },
  { k:'Vencido',   rot:'Vencido',   cor:'var(--vencido)' },
];
const STATUS_SAIDA = { k:'CANCELADO', rot:'Cancelado', cor:'var(--n2)' };
const corStatus = s => s === STATUS_SAIDA.k ? STATUS_SAIDA.cor
  : ((STATUS_FUNIL.find(f => f.k === s) || {}).cor || 'var(--n3)');
const pillStatus = s => s === 'Vigente' ? 'pill-ok' : s === 'Renovação' ? 'pill-amber'
  : s === 'Atenção' ? 'pill-risk' : s === 'Vencido' ? 'pill-vencido' : 'pill-neutral';

const estI = { status:null, unidade:null, tipo:null, ordC:'dias', ordD:1, aberto:null,
  /* a lista de contratos nasce OCULTA (pedido do Fábio, 17/11/2026) — mesmo
     desenho do "Vagas planejadas" do DRH, `.sec-title.fold`+`.fold-h`+`.chev`,
     só que com chave e listener PRÓPRIOS (`data-infra-fold`, não
     `data-secfold`): aquele é do módulo da rampa, com o próprio `est` — reusar
     o mesmo atributo cruzaria o clique daqui com o estado de lá. */
  secContratos:false };

function infraFiltrados(){
  return INFRA_CONTRATOS.itens.filter(i =>
    (!estI.status  || i.status  === estI.status) &&
    (!estI.unidade || i.unidade === estI.unidade) &&
    (!estI.tipo    || i.tipo    === estI.tipo));
}

/* "dd/mm/aaaa" a partir do ISO que o gerador grava — sem Date e sem fuso no
   meio, mesma convenção do resto do painel para datas que já chegam prontas */
function dataBr(iso){
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? m[3]+'/'+m[2]+'/'+m[1] : esc(iso);
}
function infraCusto(v){ return v == null ? '<span class="infra-nd">n/d</span>' : brl(v); }
function infraDiasTxt(d){
  if (d == null) return '—';
  return d >= 0 ? ('vence em '+d+' d') : ('venceu há '+Math.abs(d)+' d');
}

/* ═══ Linha do tempo de vencimentos ══════════════════════════════════════
   Eixo em DIAS relativos a hoje (o próprio `diasBid` da planilha), não em
   calendário cheio: os contratos começaram entre 2018 e 2026, e um eixo de
   calendário inteiro esmagaria justamente o que importa — a proximidade do
   vencimento — num canto minúsculo perto de "hoje". Em dias, a barra nasce
   em "hoje" (dia 0) e cresce para a direita (tempo que resta) ou nasce no
   passado e termina em "hoje" (contrato já vencido) — o mesmo "Time p/ BID"
   que a planilha já calcula, só desenhado.

   ⚠️ UM PONTO POR CONTRATO, NUNCA POR LINHA DE CUSTO. O mesmo fornecedor pode
   ter o custo rateado entre unidades ("The Office" e "Laboratório" dividindo
   a mesma Limpeza e conservação, por exemplo) — duas linhas da planilha, um
   Nº de Contrato só. Desenhando uma barra por linha, essas duas aparecem
   empilhadas quase no mesmo ponto do eixo e se leem como contrato duplicado
   (foi o que o Fábio apontou em 16/11/2026). A identidade do contrato é o
   código (regra 1: a chave é o código, nunca o nome), então o agrupamento é
   por `contrato`, e o custo das linhas do mesmo contrato é somado para o
   rateio não desaparecer — ele só deixa de contar duas vezes no eixo. */
function infraGantt(itens){
  const porContrato = new Map();
  itens.forEach(i => {
    const chave = i.contrato || ('__item'+i.item);
    if (!porContrato.has(chave)) porContrato.set(chave, []);
    porContrato.get(chave).push(i);
  });
  const grupos = [...porContrato.values()].map(g => {
    const base = g.slice().sort((a,b) => (a.diasBid ?? 1e9) - (b.diasBid ?? 1e9))[0];
    const diasUnicos = [...new Set(g.map(i => i.diasBid).filter(d => typeof d === 'number'))];
    const unidades = [...new Set(g.map(i => i.unidade).filter(Boolean))];
    const custos = g.map(i => i.custoMensal).filter(v => v != null);
    return { tipo:base.tipo, empresa:base.empresa, status:base.status, item:base.item,
      diasBid:base.diasBid, divergeDias:diasUnicos.length > 1, unidades,
      custoMensal: custos.length ? custos.reduce((a,b) => a+b, 0) : null };
  });

  const dias = grupos.map(g => g.diasBid).filter(d => typeof d === 'number');
  if (!dias.length) return '<div class="vazio">Nenhum contrato com data de vigência no recorte atual.</div>';
  let min = Math.min(0, ...dias), max = Math.max(0, ...dias);
  const folga = Math.max((max - min) * 0.06, 10);
  min -= folga; max += folga;
  const span = max - min;
  const pct = d => ((d - min) / span) * 100;
  const hojePct = pct(0);

  const step = span > 1500 ? 365 : span > 700 ? 180 : span > 250 ? 90 : 30;
  const ticks = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(v);
  if (!ticks.some(v => Math.abs(v) < step / 2)) ticks.push(0);
  const rotTick = v => {
    if (Math.abs(v) < 1) return 'Hoje';
    const d = new Date(TODAY.getTime() + v * 86400000);
    return ('0'+(d.getMonth()+1)).slice(-2) + '/' + String(d.getFullYear()).slice(-2);
  };

  const ordenados = grupos.slice().sort((a,b) => (a.diasBid ?? 1e9) - (b.diasBid ?? 1e9));

  const linhas = ordenados.map(g => {
    const d = g.diasBid, cor = corStatus(g.status);
    const l = d >= 0 ? hojePct : pct(d);
    const w = Math.max(d >= 0 ? pct(d) - hojePct : hojePct - pct(d), 0.4);
    const tt = (g.tipo || '—')+' — '+(g.empresa || '—')+
      (g.unidades.length > 1 ? ' · rateado entre '+g.unidades.join(' e ') : '')+
      (g.divergeDias ? ' (a vigência diverge entre as linhas deste contrato — veja a ficha)' : '');
    return '<div class="gantt-row">'+
      '<div class="gantt-name" title="'+esc(tt)+'">'+
        '<i style="background:'+cor+'"></i>'+esc(g.tipo || g.empresa || ('Item '+g.item))+'</div>'+
      '<div class="gantt-track'+(g.custoMensal == null ? ' semcusto' : '')+'">'+
        '<span class="gantt-bar" style="left:'+l.toFixed(2)+'%;width:'+w.toFixed(2)+'%;background:'+cor+'"></span>'+
        '<span class="gantt-today" style="left:'+hojePct.toFixed(2)+'%"></span>'+
      '</div>'+
      '<div style="text-align:right;font-size:11.5px;color:var(--ink3)">'+infraDiasTxt(d)+'</div>'+
    '</div>';
  }).join('');

  return '<div class="gantt-ticks"><div></div><div class="tk">'+ticks.map(v =>
      '<span style="left:'+pct(v).toFixed(1)+'%">'+rotTick(v)+'</span>').join('')+
      '</div><div></div></div>'+
    '<div class="gantt-wrap">'+linhas+'</div>';
}

/* ═══ Ficha do contrato — o que a tabela não tem espaço para mostrar ═════ */
function infraFicha(i){
  const kv = (l, v) => '<div><span>'+esc(l)+'</span><b>'+(v || '<span class="infra-nd">—</span>')+'</b></div>';
  return '<div class="kv">'+
    kv('Empresa', esc(i.empresa)) +
    kv('CNPJ', esc(i.cnpj)) +
    kv('Nº Contrato', esc(i.contrato)) +
    kv('Owner AIP', esc(i.ownerAip)) +
    kv('Owner APC', esc(i.ownerApc)) +
    kv('Aditivo vigente', esc(i.aditivo)) +
    kv('Índice de reajuste', esc(i.indiceReajuste)) +
    kv('Início', dataBr(i.start)) +
    kv('Vigência (fim)', dataBr(i.vigencia)) +
    kv('Custo mensal', i.custoMensal == null
      ? '<span class="infra-nd" title="Não preenchido na planilha de origem">n/d</span>'
      : brl(i.custoMensal)) +
    kv('Prazo recisório', i.prazoRecisorio ||
      '<span class="infra-nd" title="Campo existe na planilha de origem e está vazio em todas as '+
      'linhas desta semana">— (vazio na origem)</span>') +
  '</div>';
}

/* ═══ Tabela ══════════════════════════════════════════════════════════════
   Ordem padrão = mais urgente primeiro (Dias crescente), porque é a pergunta
   que o funil e o gantt já colocaram em primeiro plano. */
const INFRA_ORD = {
  status:   i => STATUS_FUNIL.concat([STATUS_SAIDA]).findIndex(f => f.k === i.status),
  contrato: i => (i.tipo || '').toLowerCase(),
  unidade:  i => (i.unidade || '').toLowerCase(),
  vigencia: i => i.vigencia || '',
  dias:     i => i.diasBid == null ? 1e9 : i.diasBid,
  custo:    i => i.custoMensal == null ? -1 : i.custoMensal,
};
const INFRA_COLS = [
  { k:'status',   h:'Status' },
  { k:'contrato', h:'Contrato' },
  { k:'unidade',  h:'Unidade' },
  { k:'vigencia', h:'Vigência' },
  { k:'dias',     h:'Dias' },
  { k:'custo',    h:'Custo mensal' },
];

/* ═══ Ocupação / Energia / Manutenção ═══════════════════════════════════
   Três seções, duas fontes diferentes (regra 5: cada bloco guarda a própria
   fonte e data) — ver a nota de cada `render*` abaixo. Os ranqueamentos
   reaproveitam `.rh-bars`/`.rh-bar` (a mesma peça da "Composição do custo
   mensal", acima), só que sem `data-infra-*`: aqui é leitura, não filtro —
   a tabela de contratos não tem coluna de energia ou de ocupação para
   recortar. */
function barrasRanking(pares, fmt){
  const chaves = Object.keys(pares || {});
  if (!chaves.length) return '<div class="vazio">Sem dado nesta extração.</div>';
  const max = Math.max(...chaves.map(k => pares[k] || 0), 1);
  const tot = chaves.reduce((s,k) => s+(pares[k]||0), 0);
  return '<div class="rh-bars">'+chaves.map(k => {
    const v = pares[k] || 0;
    return '<div class="rh-bar" title="'+esc(k)+' — '+esc(fmt(v))+' ('+pctf(tot ? v/tot*100 : 0)+')">'+
      '<span class="rh-k">'+esc(k)+'</span>'+
      '<span class="rh-t"><i style="width:'+(v/max*100).toFixed(1)+'%"></i></span>'+
      '<span class="rh-v">'+esc(fmt(v))+'</span></div>';
  }).join('')+'</div>';
}

/* ═══ Curva mensal, N séries ══════════════════════════════════════════════
   Generaliza o `lineChartSga` para um número qualquer de séries (aqui: 2 em
   Ocupação — posições × ocupação — e tantas quantos forem os andares em
   Energia), porque nenhum dos dois casos tem as 3 séries fixas (planejado/
   outlook/realizado) que aquele pressupõe. Mesma mecânica de eixo e
   registro em `CHARTS`.

   ⚠️ O tooltip é por GEOMETRIA PRÓPRIA (`INFRA_LINHA[svgId]`), não um
   `moGeom` único como no SG&A — lá existe um gráfico só na tela; aqui
   Ocupação e Energia convivem na mesma aba, e um estado global confundiria
   a escala de um com a do outro. */
const INFRA_LINHA = {};
function chartLinhaMensal(svgId, meses, series){
  CHARTS[svgId] = () => {
    const svg = document.getElementById(svgId); if (!svg) return;
    const box = svg.parentElement;
    const n = meses.length;
    const W = Math.max(box.clientWidth || 760, 280), H = W < 560 ? 220 : 270;
    const m = { t:24, r: W<560?14:20, b:26, l: W<560?34:42 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const vistos = series.flatMap(s => s.valores).filter(v => v != null);
    const maxV = Math.max(...vistos, 1);
    const ticks = niceTicks(maxV, W<560?4:5), top = ticks[ticks.length-1] || 1;
    const X = i => n > 1 ? m.l + (iw/(n-1))*i : m.l + iw/2;
    const Y = v => m.t + ih - (v/top)*ih;
    /* quebra em trechos contínuos — um valor ausente não vira zero nem liga
       dois pontos distantes como se a linha fosse contínua (mesma lição do
       `path()` da curva mensal do DRH) */
    const segmentos = vals => { const segs = []; let cur = [];
      vals.forEach((v,i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([i,v]); });
      if (cur.length) segs.push(cur); return segs; };
    let s = '';
    ticks.forEach(v => {
      s += '<line x1="'+m.l+'" y1="'+Y(v).toFixed(1)+'" x2="'+(m.l+iw).toFixed(1)+'" y2="'+Y(v).toFixed(1)+
        '" stroke="'+(v===0?'#dcdcdc':'#f0f0f0')+'" stroke-width="1"/>'+
        '<text x="'+(m.l-7)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end" font-size="10" fill="#999">'+int(v)+'</text>';
    });
    meses.forEach((mm,i) => { s += '<text x="'+X(i).toFixed(1)+'" y="'+(m.t+ih+17)+'" text-anchor="middle" '+
      'font-size="10" fill="#777">'+esc(mm)+'</text>'; });
    series.forEach(sr => {
      const segs = segmentos(sr.valores);
      segs.forEach(seg => {
        const d = seg.map(([i,v],k) => (k?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
        if (sr.area && seg.length > 1) {
          const baseY = (m.t+ih).toFixed(1);
          const dArea = d+' L'+X(seg[seg.length-1][0]).toFixed(1)+' '+baseY+
            ' L'+X(seg[0][0]).toFixed(1)+' '+baseY+' Z';
          s += '<path d="'+dArea+'" fill="'+sr.cor+'" opacity=".10" stroke="none"/>';
        }
        s += '<path d="'+d+'" fill="none" stroke="'+sr.cor+'" stroke-width="'+(sr.dash?2:2.3)+'"'+
          (sr.dash?' stroke-dasharray="5 4"':'')+' stroke-linejoin="round" stroke-linecap="round"/>';
      });
      if (!sr.dash) sr.valores.forEach((v,i) => { if (v != null) s +=
        '<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="3" fill="'+sr.cor+'" stroke="#fff" stroke-width="1.3"/>'; });
      if (sr.rotular) sr.valores.forEach((v,i) => { if (v != null) s +=
        '<text x="'+X(i).toFixed(1)+'" y="'+(Y(v)-8).toFixed(1)+'" text-anchor="middle" font-size="10" '+
        'font-weight="700" fill="'+sr.cor+'" paint-order="stroke" stroke="#fff" stroke-width="3">'+int(v)+'</text>'; });
    });
    s += '<line id="'+svgId+'Cross" x1="0" y1="'+m.t+'" x2="0" y2="'+(m.t+ih)+'" stroke="#ccc" stroke-width="1" opacity="0"/>';
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('height', H);
    svg.innerHTML = s;
    INFRA_LINHA[svgId] = { W, H, m, iw, X, n, meses, series };
    svg.onpointermove = ev => infraLinhaMove(svgId, ev);
    svg.onpointerleave = () => infraLinhaLeave(svgId);
  };
}
/* valor com 1 casa só quando a série de fato carrega fração (Ocupação
   ajustada vem com o desconto de 40% do híbrido já aplicado, ex. X);
   Energia e Total de posições são inteiros — formatar os dois como inteiro
   arredondaria a fração em silêncio */
function infraLinhaFmt(v){ return v == null ? '—' : (Math.abs(v % 1) > 0.001 ? nf1.format(v) : int(v)); }
function infraLinhaMove(svgId, ev){
  const geom = INFRA_LINHA[svgId]; if (!geom) return;
  const svg = document.getElementById(svgId), tip = document.getElementById('tip'+svgId);
  if (!svg || !tip) return;
  const r = svg.getBoundingClientRect(), sx = geom.W / r.width;
  const x = (ev.clientX - r.left) * sx;
  const passo = geom.n > 1 ? geom.iw / (geom.n - 1) : geom.iw;
  const i = clamp(Math.round((x - geom.m.l) / passo), 0, geom.n - 1);
  const cross = document.getElementById(svgId+'Cross');
  if (cross) { cross.setAttribute('x1', geom.X(i)); cross.setAttribute('x2', geom.X(i)); cross.setAttribute('opacity','1'); }
  let h = '<div class="th">'+esc(geom.meses[i])+'</div>';
  geom.series.forEach(sr => { h += '<div class="tr"><span class="l"><span class="k" style="background:'+sr.cor+
    '"></span>'+esc(sr.nome)+'</span><b>'+infraLinhaFmt(sr.valores[i])+'</b></div>'; });
  tip.innerHTML = h;
  tip.style.opacity = 1;
  tip.style.left = clamp((geom.X(i)/sx) + 14, 4, r.width - 180) + 'px';
  tip.style.top = '6px';
}
function infraLinhaLeave(svgId){
  const tip = document.getElementById('tip'+svgId), cross = document.getElementById(svgId+'Cross');
  if (tip) tip.style.opacity = 0;
  if (cross) cross.setAttribute('opacity','0');
}

/* ⚠️ A SEÇÃO NASCE OCULTA (pedido do Fábio, 17/11/2026) — mesmo desenho do
   "Vagas planejadas" do DRH (`.sec-title.fold`+`.fold-h`+`.chev`, já no CSS
   global), com chave e listener PRÓPRIOS: aquele recolhível é do módulo da
   rampa, com o `est` dele — reusar o mesmo atributo (`data-secfold`)
   cruzaria o clique daqui com o estado de lá, porque o listener é
   delegado no `document` e não enxerga de qual pane veio o clique. */
function foldInfra(chave, titulo, tag, corpo){
  const on = !!estI[chave];
  return '<div class="sec-title sp fold"><button class="fold-h" type="button" '+
    'data-infra-fold="'+chave+'" aria-expanded="'+on+'" title="'+
    esc(on ? 'Recolher esta seção' : 'Expandir esta seção')+'">'+
    '<span class="chev">▶</span><span>'+esc(titulo)+'</span>'+
    (tag ? '<span class="nn-tag">'+tag+'</span>' : '')+
    (on ? '' : '<span class="dica">clique para abrir</span>')+
    '</button></div>'+(on ? (corpo || '') : '');
}

/* ═══ Ocupação — planilha direta (não o relatório do GSC) ═══════════════
   ⚠️ Fonte DIFERENTE das outras duas seções abaixo, e de propósito (regra 5:
   cada bloco guarda a própria fonte e data). Até 16/11/2026 a Ocupação saía
   do texto do slide "Espaço x Ocupação"; achamos a planilha que alimenta
   aquele slide ("EspaçosxOcupação 00.xlsx") e ela sai atualizada ANTES do
   relatório mensal — então a leitura trocou de fonte, mais cedo e sem
   depender do layout do deck. Energia e Manutenção ficaram no relatório
   porque não existe planilha equivalente para elas (ver `renderGsc`). */
function renderOcupacao(){
  const O = (typeof INFRA_OCUPACAO !== 'undefined') ? INFRA_OCUPACAO : null;
  if (!O) return '';
  const serie = O.serieMensal || [];
  const abrevMes = m => String(m||'').slice(0,3).replace(/^./, c => c.toUpperCase());
  const V = O.variacao || {};

  /* ⚠️ A VARIAÇÃO É A DO PRÓPRIO GERADOR (gen_infra_ocupacao.py), nunca
     recalculada aqui — mesma regra da energia/manutenção: contagem é dado.
     Taxa de ocupação é PONTO PERCENTUAL (subtração de duas taxas), as
     outras três são variação relativa — por isso o sufixo muda. */
  const delta = (v, sufixo, casas) => {
    if (v == null || !V.mesAnterior) return '';
    const up = v >= 0;
    return '<span class="infra-dlt '+(up?'up':'down')+'">'+(up?'▲':'▼')+' '+(up?'+':'−')+
      Math.abs(v).toFixed(casas).replace('.',',')+sufixo+' vs '+esc(V.mesAnterior.slice(0,3).toLowerCase())+'</span>';
  };

  const meses = serie.map(m => abrevMes(m.mes));
  const graficoOcup = serie.length
    ? '<div class="chartbox"><svg id="svgInfraOcup" role="img" '+
        'aria-label="Posições de trabalho e ocupação ajustada por mês"></svg>'+
        '<div class="tip" id="tipsvgInfraOcup"></div></div>'
    : '<div class="vazio">Sem série mensal nesta extração.</div>';
  if (serie.length) chartLinhaMensal('svgInfraOcup', meses, [
    { nome:'Total de posições', valores: serie.map(m => m.posicoes), cor:'#BF360C', dash:true },
    { nome:'Ocupação ajustada', valores: serie.map(m => m.ocupacaoAjustada), cor:'#1565C0', area:true, rotular:true },
  ]);

  return '<div class="sec-title sp" style="margin-top:14px"><span class="odot"></span>Ocupação — '+esc(O.mesNome)+'/'+O.ano+'</div>'+
    '<div class="sgrid c6">'+
      mcard({ v:int(O.totalPosicoes), l:'Posições de trabalho',
        t:'Total de estações de trabalho (workstations) disponíveis na unidade.' })+
      mcard({ v:int(O.ocupacaoAjustada), l:'Ocupação ajustada',
        t:'Posições efetivamente ocupadas no mês — híbrido entra com desconto de 40% (quem é híbrido não '+
          'está todo dia), conta já feita na planilha de origem.',
        x: delta(V.ocupacaoAjustada, '%', 0) })+
      mcard({ v:pctf(O.taxaOcupacao), l:'Taxa de ocupação',
        t:'Ocupação ajustada dividida pelo total de posições de trabalho.',
        x: delta(V.taxaOcupacao, ' p.p.', 1) })+
      mcard({ v:int(O.posicoesLivres), l:'Posições livres',
        t:'Posições de trabalho sem ocupação no mês.' })+
      mcard({ v:int(O.presencial), l:'Presencial',
        t:'Pessoas cuja modalidade de trabalho no mês é presencial — contagem de PESSOAS, não de '+
          'postos ocupados ao mesmo tempo. Por isso Presencial + Híbrido não fecha com o total de posições.',
        x: delta(V.presencial, '%', 0) })+
      mcard({ v:int(O.hibrido), l:'Híbrido',
        t:'Pessoas em modalidade híbrida no mês — mesma ressalva do cartão Presencial.',
        x: delta(V.hibrido, '%', 0) })+
    '</div>'+
    '<div class="card rh-card"><div class="rh-h">Acompanhamento mensal — espaço x ocupação · '+O.ano+'</div>'+
      legend([{n:'Ocupação ajustada',c:'#1565C0',line:true},{n:'Total de posições',c:'#BF360C',dash:true}])+
      graficoOcup+
    '</div>'+
    '<div class="card-note">Fonte: <b>'+esc(O.fonte)+'</b> (SharePoint, site TaskForce_vMX) · referente a '+
      esc(O.mesNome)+'/'+O.ano+'.</div>';
}

/* ═══ Energia / Manutenção — Apresentação Mensal do GSC ══════════════════
   ⚠️ FICAM NO RELATÓRIO MENSAL, por decisão do Fábio (16/11/2026): a
   planilha de energia que existe está parada desde dez/2025 (dado só até
   abril/2025), e o controle diário de manutenção não traz o SLA por tipo
   (Corretiva/Preditiva/Preventiva/Chamado) nem a classificação por "tipo de
   serviço" — só o relatório tem as duas. A rotina que atualiza este bloco
   também mudou: de checagem semanal para uma rotina MENSAL (`mensal.ps1`). */
function renderGsc(){
  const G = (typeof INFRA_GSC !== 'undefined') ? INFRA_GSC : null;
  if (!G) return '';
  let html = '';

  if (G.energia) {
    const e = G.energia, andares = Object.keys(e.porAndar || {});
    const i = (e.meses||[]).length - 1;
    const totalAtual = (e.total||[])[i];
    const mesAtual = (e.meses||[])[i] || '';
    const fechados = (e.total||[]).filter(v => v != null);
    const media = fechados.length ? fechados.reduce((s,v) => s+v, 0) / fechados.length : null;
    /* paleta genérica — ao contrário do funil de contratos, cor aqui não
       significa status nenhum, é só o que separa um andar do outro */
    const CORES_ANDAR = ['#1565C0','#F7941D','#2E7D32','#8E24AA','#00838F','#AD1457'];
    chartLinhaMensal('svgInfraEnergia', e.meses, andares.map((a,ix) =>
      ({ nome:a, valores:e.porAndar[a], cor:CORES_ANDAR[ix % CORES_ANDAR.length] })));

    html += '<div class="sec-title sp" style="margin-top:14px"><span class="odot"></span>Energia — The Office</div>'+
      '<div class="sgrid c2">'+
        mcard({ v:int(totalAtual)+' kWh', l:'Consumo em '+mesAtual,
          t:'Consumo de energia elétrica do The Office no mês, medido em potência real.',
          x: e.variacaoPct != null
            ? (e.variacaoPct <= 0 ? '▼ ' : '▲ ')+pctf(Math.abs(e.variacaoPct))+' vs. mês anterior'
            : '' })+
        mcard({ v: media != null ? int(Math.round(media))+' kWh' : '—', l:'Média mensal em '+G.ano,
          t:'Média do consumo mensal nos meses já fechados do ano.' })+
      '</div>'+
      '<div class="card rh-card"><div class="rh-h">Consumo mensal por andar (kWh) · '+G.ano+'</div>'+
        legend(andares.map((a,ix) => ({n:a,c:CORES_ANDAR[ix % CORES_ANDAR.length],line:true})))+
        '<div class="chartbox"><svg id="svgInfraEnergia" role="img" '+
          'aria-label="Consumo mensal de energia por andar"></svg>'+
          '<div class="tip" id="tipsvgInfraEnergia"></div></div>'+
      '</div>';
  }

  if (G.manutencaoOffice || G.manutencaoLab) {
    const mo = G.manutencaoOffice, ml = G.manutencaoLab;
    const cardSla = (m, nome) => !m ? '' : mcard({
      v:int((m.totalSla||{}).feitas), l:nome+' — serviços concluídos',
      t:'Ordens de serviço concluídas no mês, sobre o total solicitado (corretiva, preditiva, '+
        'preventiva e chamado).',
      x: (m.totalSla||{}).pct != null
        ? pctf(m.totalSla.pct)+' de performance'+(m.diasAtendimento!=null?' · '+m.diasAtendimento+' dias com atendimento':'')+
          (m.profissionais!=null?' · '+m.profissionais+' profissionais':'')
        : '' });

    html += '<div class="sec-title sp" style="margin-top:14px"><span class="odot"></span>Manutenção — ordens de serviço</div>'+
      '<div class="sgrid c2">'+cardSla(mo,'The Office')+cardSla(ml,'Orion LAB')+'</div>'+
      '<div class="infra-2col">'+
        (mo ? '<div class="card rh-card"><div class="rh-h">The Office — por categoria</div>'+
          barrasRanking(mo.porCategoriaMesSla, int)+'</div>' : '')+
        (ml ? '<div class="card rh-card"><div class="rh-h">Orion LAB — por categoria</div>'+
          barrasRanking(ml.porCategoriaMesSla, int)+'</div>' : '')+
      '</div>'+
      (mo ? '<div class="infra-2col">'+
        '<div class="card rh-card"><div class="rh-h">The Office — por profissional</div>'+
          barrasRanking(mo.porProfissional, int)+'</div>'+
        '<div class="card rh-card"><div class="rh-h">The Office — por local</div>'+
          barrasRanking(mo.porLocal, int)+'</div>'+
      '</div>' : '');
  }

  if (!html) return '';
  return html+'<div class="card-note">Fonte: <b>'+esc(G.fonte)+'</b> (SharePoint, site TaskForce_vMX) · '+
    'referente a '+esc(G.mesNome)+'/'+G.ano+'. O relatório é mensal — numa semana sem publicação nova, '+
    'este bloco repete o mês anterior.</div>';
}

function renderInfra(){
  const base = INFRA_CONTRATOS.itens;
  const lista = infraFiltrados();
  const nAtivos = INFRA_CONTRATOS.totalAtivos, nCancTotal = INFRA_CONTRATOS.porStatus[STATUS_SAIDA.k] || 0;
  const anoGasto = INFRA_CONTRATOS.gastoAno;

  /* ─── cartões de topo ─── (ordem do Fábio, 16/11/2026: total de contratos
     vigentes, valor total dos contratos vigentes, custo mensal, gasto
     acumulado no ano. Os quatro excluem CANCELADO — contrato que parou de
     valer não tem custo mensal nem gasto corrente — e a população de cada
     soma mora no hint, não numa linha visível: a pedido dele, saiu da tela. */
  const cards =
    mcard({ tall:true, lead:true, v:int(nAtivos), l:'Contratos vigentes',
      t:'Contratos de infraestrutura da unidade atualmente em vigor — locação, limpeza, '+
        'ar-condicionado, seguros e serviços correlatos, acompanhados pelas áreas de apoio AIP e APC. '+
        'De '+INFRA_CONTRATOS.total+' contratos na planilha, '+nCancTotal+' estão cancelados e saem '+
        'desta contagem; veja-os no chip "Cancelado", logo abaixo.' }) +
    mcard({ tall:true, lead:true, v:comp(INFRA_CONTRATOS.valorTotalContrato), l:'Valor total dos contratos',
      t:'Soma do valor total de cada contrato vigente — custo mensal multiplicado pela duração do '+
        'contrato, do início à vigência. É uma estimativa: a planilha não traz uma coluna de valor '+
        'total, só o custo mensal. Soma de '+INFRA_CONTRATOS.valorTotalContagem+' dos '+nAtivos+
        ' contratos vigentes; os demais não têm custo mensal, início ou vigência informados.' }) +
    mcard({ tall:true, lead:true, v:comp(INFRA_CONTRATOS.custoMensalTotal), l:'Custo mensal',
      t:'Soma do custo mensal de todos os contratos vigentes que têm valor informado na planilha — '+
        'contratos cancelados não entram, porque deixaram de ser pagos. Soma de '+
        INFRA_CONTRATOS.custoMensalContagem+' dos '+nAtivos+' contratos vigentes · '+
        INFRA_CONTRATOS.custoMensalFaltam+' sem custo informado na origem.' }) +
    mcard({ tall:true, lead:true, v:anoGasto ? comp(INFRA_CONTRATOS.gastoAcumulado) : '—',
      l:'Gasto acumulado'+(anoGasto ? ' em '+anoGasto : ''),
      t:'Soma do custo mensal de cada contrato vigente multiplicado pelos meses em que ele esteve '+
        'em vigor, de janeiro até o mês da última extração desta planilha. Não inclui contratos '+
        'cancelados: a planilha registra o status final, nunca a data em que o cancelamento '+
        'ocorreu. Soma de '+INFRA_CONTRATOS.gastoContagem+' dos '+INFRA_CONTRATOS.custoMensalContagem+
        ' contratos com custo informado.' });

  /* ─── composição do custo mensal, por tipo (ranking, reusa .rh-bars) ─── */
  const tiposCusto = Object.entries(INFRA_CONTRATOS.porTipoCusto || {}).sort((a,b) => b[1]-a[1]);
  const totCustoTipo = tiposCusto.reduce((s,[,v]) => s+v, 0) || 1;
  const maxCustoTipo = Math.max(...tiposCusto.map(([,v]) => v), 1);
  const composicaoCusto = tiposCusto.length
    ? '<div class="rh-bars">'+tiposCusto.map(([k,v]) =>
        '<button type="button" class="rh-bar'+(estI.tipo===k?' on':'')+'" data-infra-tipo="'+esc(k)+'" '+
        'aria-pressed="'+(estI.tipo===k)+'" title="'+esc(k)+' — '+brl(v)+'/mês ('+pctf(v/totCustoTipo*100)+
        ' do custo mensal vigente)">'+
        '<span class="rh-k">'+esc(k)+'</span>'+
        '<span class="rh-t"><i style="width:'+(v/maxCustoTipo*100).toFixed(1)+'%"></i></span>'+
        '<span class="rh-v">'+brl(v)+'</span></button>').join('')+'</div>'
    : '<div class="vazio">Nenhum contrato vigente com custo informado.</div>';

  /* ─── funil de status ─── */
  const seta = f => {
    const n = INFRA_CONTRATOS.porStatus[f.k] || 0, on = estI.status === f.k;
    return '<div class="wf-item'+(on?' on':'')+'">'+
      '<button type="button" class="wf-seta'+(on?' on':'')+'" style="--wf:'+f.cor+'" '+
        'data-infra-status="'+f.k+'" aria-pressed="'+on+'">'+
        '<span class="wf-rot">'+esc(f.rot)+'</span>'+
        '<span class="wf-n">'+n+(n===1?' contrato':' contratos')+'</span>'+
        '<span class="wf-v">'+(INFRA_CONTRATOS.total ? pctf(n/INFRA_CONTRATOS.total*100) : '—')+'</span></button></div>';
  };
  const nCanc = INFRA_CONTRATOS.porStatus[STATUS_SAIDA.k] || 0, onCanc = estI.status === STATUS_SAIDA.k;
  const chipCanc = '<button type="button" class="wf-saida'+(onCanc?' on':'')+'" style="--wf:'+STATUS_SAIDA.cor+'" '+
    'data-infra-status="'+STATUS_SAIDA.k+'" aria-pressed="'+onCanc+'">'+
    '<span class="wf-key"></span>'+esc(STATUS_SAIDA.rot)+'<b>'+nCanc+'</b></button>';

  /* ─── por unidade (2 cartões clicáveis) ─── */
  const unidades = Object.keys(INFRA_CONTRATOS.porUnidade).sort((a,b) => INFRA_CONTRATOS.porUnidade[b]-INFRA_CONTRATOS.porUnidade[a]);
  const cardsUnidade = unidades.map(u => {
    const n = INFRA_CONTRATOS.porUnidade[u], c = INFRA_CONTRATOS.porUnidadeCusto[u] || {soma:0,contagem:0,faltam:0};
    const on = estI.unidade === u;
    return '<button type="button" class="mcard-btn'+(on?' on':'')+'" data-infra-unidade="'+esc(u)+'" aria-pressed="'+on+'">'+
      mcard({ v:int(n), l:esc(u),
        x:brl(c.soma)+'/mês'+(c.faltam ? ' · '+c.contagem+' de '+n+' com custo informado' : '') })+
    '</button>';
  }).join('');

  /* ─── por tipo (ranking, apoio — nunca protagonista) ─── */
  const tipos = Object.entries(INFRA_CONTRATOS.porTipo).sort((a,b) => b[1]-a[1]).map(([k,n]) => ({k,n}));
  const maxTipo = Math.max(...tipos.map(t => t.n), 1);
  const totTipo = tipos.reduce((s,t) => s+t.n, 0);
  const barrasTipo = tipos.length
    ? '<div class="rh-bars">'+tipos.map(t =>
        '<button type="button" class="rh-bar'+(estI.tipo===t.k?' on':'')+'" data-infra-tipo="'+esc(t.k)+'" '+
        'aria-pressed="'+(estI.tipo===t.k)+'" title="'+esc(t.k)+' — '+t.n+' de '+totTipo+' ('+pctf(t.n/totTipo*100)+')">'+
        '<span class="rh-k">'+esc(t.k)+'</span>'+
        '<span class="rh-t"><i style="width:'+(t.n/maxTipo*100).toFixed(1)+'%"></i></span>'+
        '<span class="rh-v">'+t.n+'</span></button>').join('')+'</div>'
    : '<div class="vazio">Nada no recorte atual.</div>';

  /* ─── gantt — exclui Cancelado, que não é "vencimento" nenhum ───
     ⚠️ Quando o filtro ativo É "Cancelado", a exclusão faz a linha do tempo
     ficar vazia — e sem dizer por quê, parece que o clique não fez nada (foi
     o que o Fábio apontou em 16/11/2026). A mensagem genérica de "nenhum
     contrato" não serve aqui: o motivo não é falta de contrato, é que
     vencimento não é a pergunta de quem foi cancelado. */
  const ganttHTML = estI.status === STATUS_SAIDA.k
    ? '<div class="vazio">Contratos cancelados não entram nesta linha do tempo — vencimento não é '+
      'a pergunta deles. Os '+(INFRA_CONTRATOS.porStatus[STATUS_SAIDA.k]||0)+' contratos cancelados '+
      'estão na tabela "Contratos", logo abaixo.</div>'
    : infraGantt(lista.filter(i => i.status !== STATUS_SAIDA.k));

  /* ─── chips de filtro ativo ─── */
  const chip = (lbl, v, campo) => !v ? '' : '<span class="infra-chip">'+esc(lbl)+': <b>'+esc(v)+'</b>'+
    '<button type="button" data-infra-limpar-campo="'+campo+'" aria-label="remover filtro de '+esc(lbl)+'">×</button></span>';
  const temFiltro = estI.status || estI.unidade || estI.tipo;
  const chips = !temFiltro ? '' : '<div class="infra-chips">'+
    chip('Status', estI.status, 'status')+chip('Unidade', estI.unidade, 'unidade')+chip('Tipo', estI.tipo, 'tipo')+
    '<button type="button" class="infra-limpar" data-infra-limpar="1">Limpar filtros</button></div>';

  /* ─── tabela ─── */
  const ordenados = lista.slice().sort((a,b) => {
    const fn = INFRA_ORD[estI.ordC];
    const va = fn(a), vb = fn(b);
    const cmp = typeof va === 'string' ? va.localeCompare(vb, 'pt-BR') : va - vb;
    return cmp * estI.ordD || (a.item - b.item);
  });
  const setaOrd = k => estI.ordC !== k ? '↕' : (estI.ordD > 0 ? '▲' : '▼');
  const cab = INFRA_COLS.map(c =>
    '<th class="l" data-infra-ord="'+c.k+'" title="Ordenar por '+esc(c.h.toLowerCase())+'">'+
      esc(c.h)+' <i>'+setaOrd(c.k)+'</i></th>').join('')+
    '<th class="l">Owners</th>';
  const linhas = ordenados.length ? ordenados.map(i => {
    const aberto = estI.aberto === i.item;
    return '<tr class="infra-row" data-infra-item="'+i.item+'" aria-expanded="'+aberto+'">'+
      '<td class="l"><span class="pill '+pillStatus(i.status)+'">'+esc(i.status)+'</span></td>'+
      '<td class="l"><span class="vg">'+esc(i.tipo || '—')+'</span><small>'+esc(i.empresa || '—')+'</small></td>'+
      '<td class="l">'+esc(i.unidade || '—')+'</td>'+
      '<td class="l">'+dataBr(i.vigencia)+'</td>'+
      '<td>'+(i.diasBid == null ? '—' : i.diasBid)+'</td>'+
      '<td>'+infraCusto(i.custoMensal)+'</td>'+
      '<td class="l">'+esc(i.ownerAip || '—')+' · '+esc(i.ownerApc || '—')+'</td>'+
    '</tr>'+(aberto ? '<tr class="infra-ficha"><td colspan="7">'+infraFicha(i)+'</td></tr>' : '');
  }).join('') : '<tr><td colspan="7" class="l" style="color:var(--ink4)">Nenhum contrato no recorte atual.</td></tr>';

  return '<div class="pane-intro"><h2>Infraestrutura — contratos de Manaus</h2>'+
      '<p>Locações, limpeza, ar-condicionado, seguros e serviços correlatos — '+INFRA_CONTRATOS.total+
      ' contratos acompanhados pelas áreas de apoio (AIP/APC).</p></div>'+

    '<div class="sgrid c4">'+cards+'</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Composição do custo mensal</div>'+
    '<p class="wf-dica">Por tipo de contrato — clique para filtrar a tabela.</p>'+
    '<div class="card">'+composicaoCusto+'</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Status dos contratos</div>'+
    '<p class="wf-dica">Clique em um status para filtrar a tabela.</p>'+
    '<div class="wf-fluxo">'+STATUS_FUNIL.map(seta).join('')+'</div>'+
    '<div class="wf-saidas">'+chipCanc+'</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Linha do tempo de vencimentos</div>'+
    '<div class="card" title="Contratos cancelados não entram nesta visão — vencimento não é a '+
      'pergunta deles.">'+ganttHTML+'</div>'+

    '<div class="infra-2col">'+
      '<div class="card rh-card"><div class="rh-h">Por unidade</div><div class="sgrid c2">'+cardsUnidade+'</div></div>'+
      '<div class="card rh-card"><div class="rh-h">Por tipo<span>'+tipos.length+' categorias</span></div>'+
        barrasTipo+'</div>'+
    '</div>'+

    foldInfra('secContratos', 'Contratos', ordenados.length+' contratos',
      chips+
      '<div class="card"><div class="tblwrap"><table class="wide infra-tbl"><thead><tr>'+cab+'</tr></thead>'+
        '<tbody>'+linhas+'</tbody></table></div>'+
        '<div class="card-note">Fonte: <b>'+esc(INFRA_CONTRATOS.fonte)+'</b> (SharePoint, site TaskForce_vMX) · '+
          'extração de '+dataBr(INFRA_CONTRATOS.dataRef)+'.'+
          (INFRA_CONTRATOS.colunasVazias.indexOf('prazoRecisorio') >= 0
            ? ' A coluna <b>Prazo Recisório</b> existe na planilha e está vazia em todas as linhas desta semana.'
            : '')+
          ((INFRA_CONTRATOS.duplicados||[]).length
            ? ' '+INFRA_CONTRATOS.duplicados.length+' linha(s) duplicada(s) na planilha (mesma empresa, '+
              'CNPJ e nº de contrato) saíram da contagem: '+
              INFRA_CONTRATOS.duplicados.map(d => esc(d.empresa)+' ('+esc(d.contrato)+')').join(', ')+'.'
            : '')+
        '</div>'+
      '</div>')+

    renderOcupacao()+
    renderGsc();
}
