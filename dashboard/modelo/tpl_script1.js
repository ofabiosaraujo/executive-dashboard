/* ═══════════════════════════════════════════════════════════════════════════
   DASHBOARD EXECUTIVO — ORION MANAUS
   Base: Semana 37, fechada em 11/09/2026. A pasta trouxe SETE bases; faturamento,
   outlook do DOM e o quadro de pessoal do DRH seguem na extração de 03/09 da
   Semana 36 — e é o rodapé do dashboard que diz isso, bloco a bloco.

   ─── Semana 37 (11/09) ────────────────────────────────────────────────────
     · Jira 20260911 — Novos Negócios.
       ⚠️ Desde a Semana 37 o export traz o projeto inteiro (142 tarefas), incluindo
       as operacionais do time. Só entram no funil as linhas com
       `Security Level = Equipe Tecnica`; o resto é descartado (ver gen_nn.py).
       Também não tem `Issue key` e traz `Custom field (Last Comment)` preenchido.
     · PEA Incentivados Atualizado 20260911 — execução dos projetos do DOM.
       Segue declarando fechamento 08/2026: o realizado é o mesmo da semana
       passada, só centavos mudam em Cedro e S2V.
     · PEA Internos 20260911 — SG&A, fechamento 08/2026. Oito centros de custo:
       o SSM MAN-CC voltou à extração depois de ficar de fora na Semana 36.
     · Alocação colaboradores em projetos 20260911 — headcount e runway do DOM.
       61 pessoas, X HC no mês base. Os dois códigos SOFTEX (04764 e 04766)
       são o mesmo programa e entram juntos.
     · 1. Controle de SSJ_BENNER_Base 20260911 — DGR, 23 contratos.
     · Planilha de Rampa - Nova Versão 20260911 e Base - Entrevista de
       desligamento 20260911 — vagas em andamento da Visão geral, painel de rampa
       e desligamentos. gen_rampa.py resolve os arquivos por prefixo, porque o
       sufixo de data muda toda semana.

   ─── Ainda na Semana 36 (03/09) ───────────────────────────────────────────
     · MANAUS PROJETOS OPORTUNIDADES 20260903 — faturamento, funil e conversões.
       Aba datada `20260903`; localizar SEMPRE as linhas pelos rótulos e ancorar
       a de totais na do Target.
       ⚠️ O SIGN BRIDGE (S2V) saiu partido em duas linhas: uma com o nome e tudo
       zerado, outra sem nome com os R$ X. Vale a linha com valor.
     · Projetos DOM 20260903 — outlook 2026 total do DOM (R$ X).
     · Weekly Report DRH 31.08 a 04.09 — quadro de pessoal e destaques.
     · DTI e APC.pptx — um slide por área, colunas STATUS / PRÓXIMOS PASSOS /
       RISCOS. O DTI preencheu só o status.
     · Infra: Highlights de INFRA.docx da Semana 35.

   ─── COMO ATUALIZAR ───────────────────────────────────────────────────────
   Todo o modelo de dados está nos quatro blocos abaixo (FAT, PROJ, DRH/DGR,
   SGA). Campos com valor `null` aparecem no painel como pendentes, com selo
   de "aguardando base" — basta preencher o número.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ─── 1. Faturamento — aba 20260903 da planilha MANAUS PROJETOS OPORTUNIDADES
        (valores em R$ milhões; conferidos contra o rodapé da própria aba) ──── */
__FAT__

/* ─── 2. Projetos DOM — PEA Incentivados 20260903, fechamento 08/2026 ────── */
/* Headcount: `hcAloc` vem de Alocação colaboradores em projetos 20260903, com
   data-base 2026M09 — 60 pessoas somando X HC no DOM. `hcPlan` continua
   sendo o previsto da PEA, que a planilha de alocação não traz.
   `out26` vem da série YTD+YTG (linha 101 de cada aba da PEA), que é a única que
   fecha com o total de Outlook da coluna E — a linha 98, de Outlook puro, não fecha. */
/* ─── 2b. Alocação por pessoa (Alocação colaboradores em projetos 20260903) ──
   Uma entrada por pessoa, com a divisão da alocação entre projetos. Serve à
   visão de fragmentação da aba DOM: 13 das 60 pessoas se dividem entre dois ou
   mais projetos. `id` casa com o projeto da PEA quando existe; os códigos 04513
   (sustentabilidade) e 04856 (OF ME de O&G) ficam fora dela de propósito — são
   os HCs do DOM que não aparecem no mapa de projetos. */
/* alocação mês a mês (2026M09 a 2027M08): `ate` é o último mês com alocação —
   é o que a matriz de runway mostra; `m` traz o rateio por projeto de cada mês.
   O corte de 2026M09 reproduz a extração de 03/09: 60 pessoas, X HC. */
__ALOC__

__PROJ__
__PROJ_NOTAS__

/* ─── 3. Áreas de apoio — Weekly Report DRH 17–21/08 e Controle de SSJ ───── */
__DRH__

__DGR__

__AIP__
__DTI__

__APC__

__ACM__

/* ─── 3b. INFRA — contratos de infraestrutura da unidade (Gestão de Contratos
   Manaus, AIP/APC) ────────────────────────────────────────────────────────── */
__INFRA__

/* ─── 3c. INFRA — Ocupação de espaços (planilha direta, TaskForce_vMX) ──── */
__INFRA_OCUPACAO__

/* ─── 3d. INFRA — Energia/Manutenção (Apresentação Mensal do GSC,
   TaskForce_vMX) ──────────────────────────────────────────────────────────── */
__INFRA_GSC__

/* ─── 4. Novos Negócios — funil do Jira (projeto NNM) ─────────────────────
   Extração de 03/09: 49 issues. Os estágios são os do board,
   e "Validação técnica" é a leitura executiva que junta análise de viabilidade
   técnica e elaboração de proposta. Gerado por nn/nn_data.json. */
const NN = __NN_DATA__;

/* ─── 4b. RHs em departamentos — export da aba homônima do Power BI ─────────
   Recortado em Manaus pelo geradores/gen_rh.py. Traz as três distribuições
   (departamento, formação, senioridade) já contadas e a lista inteira de
   colaboradores, que é o que a subaba filtra. */
const RH = __RH_DEP__;

/* ─── 4c. Alocação de RHs no tempo — três exports do mesmo visual ───────────
   Um por Tipo de Alocação, porque o tipo não vem como coluna. A janela é o mês
   anterior ao vigente e doze à frente, recortada na origem. */
const RHA = __RH_ALOC__;

/* ─── 4. SG&A — PEA Internos, fechamento 07/2026 ──────────────────────────── */
const SGA = __SGA_DATA__;

/* ─── 4b. Projetos Incentivados ativos — a PEA inteira do grupo ATIVOS ───────
   Mesma forma do SG&A (os dois saem de abas de PEA, que têm o mesmo layout),
   outra população: aqui são os projetos que o Prophix classifica como ATIVOS,
   com a ÚLTIMA extensão de cada. Ver geradores/gen_proj_ativos.py. */
const PROJA = __PROJ_ATIVOS__;
const SGA_SHORT = {
  'Estruturação da área de Sustentabilidade na Amazônia':'Sustentabilidade Amazônia',
  'NOVOS NEGOCIOS-MAN':'Novos Negócios-MAN'
};
SGA.ccs.forEach(c => { c.curto = SGA_SHORT[c.nome] || c.nome; });

/* ═══ Formatação ═══════════════════════════════════════════════════════════ */
const nf0 = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
const nf1 = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
const nf2 = new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const brl  = v => 'R$ ' + nf0.format(Math.round(v));
const comp = v => { const a = Math.abs(v);
  if (a >= 1e6) return 'R$ ' + nf1.format(a/1e6) + ' mi';
  if (a >= 1e3) return 'R$ ' + nf0.format(a/1e3) + ' mil';
  return 'R$ ' + nf0.format(a); };
const mi    = v => 'R$ ' + nf1.format(Math.abs(v)) + ' mi';
const mi2   = v => 'R$ ' + nf2.format(Math.abs(v)) + ' mi';
const sgn   = v => (v > 1e-7 ? '+' : v < -1e-7 ? '−' : '');
const scomp = v => sgn(v) + comp(v);
const smi   = v => sgn(v) + mi(v);
const smi2  = v => sgn(v) + mi2(v);
const pctf  = v => nf1.format(v) + '%';
const spctf = v => sgn(v) + nf1.format(Math.abs(v)) + '%';
const int   = v => nf0.format(v);
/* valor de tabela em milhões: cai para mil e depois para reais nos clientes pequenos */
const tbv = v => { const a = Math.abs(v);
  if (a >= 1)    return 'R$ ' + nf2.format(v) + ' mi';
  if (a >= 0.01) return 'R$ ' + nf0.format(v*1000) + ' mil';
  return 'R$ ' + nf0.format(v*1e6); };
const tbd = v => sgn(v) + tbv(Math.abs(v));
const esc   = s => String(s).replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const dcls  = v => (Math.abs(v) < 0.05 ? '' : v > 0 ? 'diff-pos' : 'diff-neg');
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
__DATAS__
const PEND  = '<span class="pendtag">aguardando base</span>';

/* desvio de custo: tailspin = acima do orçamento */
function statusOf(p){
  if (p == null)  return {cls:'pill-neutral', lab:'—'};
  if (p >  10)    return {cls:'pill-risk',    lab:'Crítico'};
  if (p >   5)    return {cls:'pill-warn',    lab:'Atenção'};
  if (p >= -5)    return {cls:'pill-neutral', lab:'Em linha'};
  return            {cls:'pill-ok',      lab:'Economia'};
}
const pillOf   = p => { const s = statusOf(p); return '<span class="pill '+s.cls+'">'+s.lab+'</span>'; };
const pillFlag = f => f==='ok'   ? '<span class="pill pill-ok">OK</span>'
                    : f==='warn' ? '<span class="pill pill-warn">Atenção</span>'
                                 : '<span class="pill pill-risk">Risco</span>';

/* ═══ Datas / Gantt ════════════════════════════════════════════════════════ */
__TODAY__
const dFrom   = s => { const [m,y] = s.split('/').map(Number); return new Date(y, m-1, 1); };
const MESES_ABR = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const MES_HOJE  = MESES_ABR[TODAY.getMonth()] + '/' + TODAY.getFullYear();
/* ⚠️ A FRAÇÃO DO ANO JÁ DECORRIDA, para quem compara execução com calendário.
   Ela estava escrita à mão como X% (oito dozes avos) em dois lugares, e em
   outubro o certo é X%. Conta MESES FECHADOS — `getMonth()` é 0-based, então
   em outubro ele vale 9, que é exatamente jan…set. */
const ANO_DECORRIDO = TODAY.getMonth() / 12 * 100;
/* a linha do 'hoje' no Gantt segue TODAY: escrita à mão, ficava para trás */
const dbrDate = d => ('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+d.getFullYear();
const timePct = (a,b) => { const s = dFrom(a), e = dFrom(b), tot = e - s;
  return clamp(Math.round(Math.min(TODAY - s, tot) / tot * 100), 0, 100); };

/* ═══ Cores de identidade ══════════════════════════════════════════════════
   Cinco matizes validadas para separação em daltonismo (protanopia, deuteranopia
   e tritanopia) mais três degraus neutros de ardósia para a cauda residual.
   Uma cor por entidade, estável em todos os gráficos do painel.

   ⚠️ Design System ORION (19/11/2026): as 5 HUES passam a vir da paleta
   de marca+apoio, na mesma família de matiz de antes (laranja/azul/verde/
   roxo/rosa → laranja/azul-profundo/verde/lilás/rosa). --brand-terracotta
   fica de fora de propósito — o manual a reserva só a fotos de capa.
   SLATE (a cauda neutra) fica como ardósia literal: a paleta "apoio" do
   manual é toda pastel saturada, nenhuma cor lê como neutro/baixa ênfase —
   forçar uma delas ali trocaria "pouco importante" por "mais uma cor viva". */
const HUES  = ['#f18b21','#0f124a','#a4c496','#9597d3','#b0176b'];
const SLATE = ['#455A64','#6C8794','#93A9B3'];
const SERIE = [...HUES, ...SLATE];
const colorAt = i => SERIE[Math.min(i, SERIE.length-1)];

/* Clientes: cor fixa, igual nas duas pizzas e na tabela. As quatro maiores contas
   ficam com matiz própria; a quinta vai para a FABRIKAMLEAD, único cliente com receita
   pendente de assinatura — é a conta que carrega a diferença entre os dois gaps.
   O restante da carteira fica em ardósia, do maior para o menor. */
const CLI_COLOR = {
  'NORTHWIND':       HUES[0],
  'TAILSPIN':       HUES[1],
  'LITWARE':          HUES[2],
  'CONTOSO':         HUES[3],
  'FABRIKAMLEAD':      HUES[4],
  /* ⚠️ FABRIKAM entrou na pizza em 08/10/2026 com R$ X e DERRUBOU O DECK
     inteiro: `CLI_COLOR['FABRIKAM']` vinha `undefined` e o `.replace('#','')` do
     pptxgenjs estourava. É o mesmo acidente do `NN_COR` da Semana 38, e a
     reserva abaixo (`corCli`) existe para que ele não volte a derrubar nada.
     A cor própria é a mesma do FABRIKAMLEAD, que zerou — as duas grafias parecem
     ser a mesma conta, mas quem decide isso é o Fábio, então as duas entradas
     convivem em vez de uma virar alias da outra (regra 3). */
  'FABRIKAM':         HUES[4],
  'ADVENTURA':        SLATE[0],
  'ORION — MAN': SLATE[1],
  'OUTROS':         SLATE[2]
};
const COR_OUTROS = SLATE[2];
/* ⚠️ CLIENTE NOVO NÃO PODE DERRUBAR TELA NENHUMA. Toda leitura do CLI_COLOR
   passa por aqui: sem cor própria, o cliente sai no cinza de "Outros" — visível
   e sem graça, que é o pedido certo para "apareceu alguém que ninguém mapeou".
   Conta que crescer e merecer matiz própria continua merecendo; o que não pode
   é a pizza (ou o deck) sumir por causa disso. */
const corCli = n => CLI_COLOR[n] || COR_OUTROS;

/* Projetos: cor fixa pela ordem de grandeza do contrato, igual no Gantt, no donut
   de headcount e nas barras de execução. Os cinco maiores recebem matiz própria. */
const PROJ_BY_SIZE = PROJ.slice().sort((a,b) => b.out - a.out);
const PROJ_COLOR = {};
PROJ_BY_SIZE.forEach((p,i) => { PROJ_COLOR[p.id] = colorAt(i); });
/* ordem de exibição do Gantt e das tabelas: por término mais próximo */
const PROJ_ORD = PROJ.slice().sort((a,b) => dFrom(a.fim) - dFrom(b.fim));

/* ═══ Blocos reutilizáveis ═════════════════════════════════════════════════ */

/* barras pareadas horizontais (duas séries, escala comum) */
function pairedBars(rows, fmt, cols){
  const f = fmt || comp, c = cols || ['var(--s-plan)','var(--s-out)'];
  const max = Math.max(...rows.flatMap(r => [r.a, r.b]), 1);
  return rows.map(r => {
    const bar = (v, color) => {
      const w = v > 0 ? Math.max(v/max*100, 0.6) : 0;
      return '<div class="bslot"><span class="bfill" style="width:'+w.toFixed(2)+'%;background:'+color+'"></span></div>';
    };
    return '<div class="brow"><div class="bname">'+esc(r.n)+(r.sub?'<small>'+esc(r.sub)+'</small>':'')+'</div>'+
      '<div class="btrack"><div class="bpair">'+bar(r.a,c[0])+bar(r.b,c[1])+'</div></div>'+
      '<div class="bval">'+f(r.a)+'<br><em>'+f(r.b)+'</em></div></div>';
  }).join('');
}

/* barra única ordenada (magnitude, um tom) */
function rankBars(rows, fmt, color){
  const f = fmt || comp, col = color || 'var(--or)';
  const max = Math.max(...rows.map(r => r.v), 1);
  return rows.map(r => {
    const w = r.v > 0 ? Math.max(r.v/max*100, 0.6) : 0;
    return '<div class="brow"><div class="bname">'+esc(r.n)+(r.sub?'<small>'+esc(r.sub)+'</small>':'')+'</div>'+
      '<div class="btrack"><div class="bslot" style="height:12px"><span class="bfill" style="width:'+w.toFixed(2)+
      '%;background:'+(r.c||col)+'"></span></div></div>'+
      '<div class="bval">'+f(r.v)+(r.note?'<small>'+esc(r.note)+'</small>':'')+'</div></div>';
  }).join('');
}

/* barras de evolução: realizado sobre uma referência */
function progressBars(rows, opts){
  const o = opts || {};
  const f = o.fmt || comp;          // headcount não é dinheiro: o formato entra por fora
  const body = rows.map(r => {
    const p = r.ref > 0 ? r.v/r.ref*100 : 0;
    const col = r.c || (p > 100 ? 'var(--pos)' : p >= 40 ? 'var(--s-real)' : 'var(--amber)');
    return '<div class="brow"><div class="bname">'+esc(r.n)+'<small>'+pctf(p)+' executado</small></div>'+
      '<div class="btrack"><div class="bslot" style="height:12px"><span class="bfill" style="width:'+
      clamp(p,0,100).toFixed(2)+'%;background:'+col+'"></span></div></div>'+
      '<div class="bval">'+f(r.v)+'<small>de '+f(r.ref)+'</small></div></div>';
  }).join('');
  if (!o.total) return body;
  const tv = rows.reduce((s,r) => s+r.v, 0), tr = rows.reduce((s,r) => s+r.ref, 0);
  const tp = tr > 0 ? tv/tr*100 : 0;
  return body +
    '<div class="btot"><div class="bname">'+esc(o.total)+'<small>'+pctf(tp)+' executado</small></div>'+
    /* ardósia, não laranja: nas barras de cima a cor É o status (verde acima da
       referência, âmbar abaixo) e o total não é um status — em laranja ele lia
       como "abaixo da referência". Mesma escolha no slide de SG&A do deck. */
    '<div class="btrack"><div class="bslot" style="height:12px"><span class="bfill" style="width:'+
    clamp(tp,0,100).toFixed(2)+'%;background:#455A64"></span></div></div>'+
    '<div class="bval">'+f(tv)+'<small>de '+f(tr)+'</small></div></div>';
}

/* barra decomposta — segmentos que somam exatamente a base */
function decomposed(total, segs, fmt){
  const f = fmt || comp;
  return '<div class="decomp">'+segs.map(s => {
    const w = s.v/total*100;
    return '<i style="width:'+w.toFixed(3)+'%;background:'+s.c+'" title="'+esc(s.n)+' — '+f(s.v)+'">'+
      (w > 12 ? f(s.v) : '')+'</i>';
  }).join('')+'</div>'+
  '<div class="dlist">'+segs.map(s =>
    '<div class="ditem" style="border-left-color:'+s.c+'"><b style="color:'+s.c+'">'+f(s.v)+'</b>'+
    '<span><b style="display:inline;font-size:11.5px;color:var(--ink2)">'+esc(s.n)+'</b> — '+esc(s.sub)+'</span></div>').join('')+
  '</div>';
}

/* barra de evolução do faturamento (alvo / base / projeção) */
function bulletBar(o){
  const top = Math.max(o.meta, o.outlook, o.ytd);
  const w = v => (v/top*100);
  const lab = (v, txt, color, weight, offset) => {
    const p = w(v), near = p > 70;
    const anchor = near ? 'right:'+(100-p).toFixed(2)+'%;text-align:right'
                        : 'left:'+p.toFixed(2)+'%;transform:translateX(-50%)';
    return '<div style="position:absolute;'+anchor+';'+offset+';white-space:nowrap;padding:0 7px;'+
      'font-size:11.5px;font-weight:'+weight+';color:'+color+'">'+txt+'</div>';
  };
  return '<div style="position:relative;height:44px;margin:26px 0 30px">'+
    '<div style="position:absolute;inset:0;background:var(--track);border-radius:5px"></div>'+
    '<div style="position:absolute;left:0;top:0;bottom:0;width:'+w(o.ytd).toFixed(2)+'%;background:var(--s-real);border-radius:5px"></div>'+
    '<div style="position:absolute;left:calc('+w(o.outlook).toFixed(2)+'% - 1.5px);top:-6px;bottom:-6px;width:3px;background:var(--or);border-radius:2px"></div>'+
    '<div style="position:absolute;left:calc('+w(o.meta).toFixed(2)+'% - 1.5px);top:-11px;bottom:-11px;width:3px;background:var(--ink);border-radius:2px"></div>'+
    '<div style="position:absolute;left:12px;top:0;bottom:0;display:flex;align-items:center;font-size:13px;font-weight:600;color:#fff">'+
      'Projeto '+mi(o.ytd)+'</div>'+
    lab(o.outlook, 'Outlook premissado '+mi(o.outlook), 'var(--or)', 600, 'top:48px')+
    lab(o.meta,    'Meta '+mi(o.meta),                     'var(--ink)', 700, 'bottom:52px')+
  '</div>';
}

/* legenda */
const legend = items => '<div class="legend">'+items.map(i => '<span class="lg">'+
  (i.dash ? '<span class="keydash" style="border-top-color:'+i.c+'"></span>'
          : '<span class="'+(i.line?'keyline':'key')+'" style="background:'+i.c+'"></span>')+
  esc(i.n)+'</span>').join('')+'</div>';

/* cartão de métrica */
function mcard(o){
  /* `t` é o title do cartão inteiro: serve para a definição que não cabe na
     linha de baixo sem virar parágrafo. Tooltip não substitui o que precisa ser
     lido de relance — é onde mora a régua, não o número. */
  return '<div class="mcard'+(o.lead?' lead':'')+(o.tall?' tall':'')+(o.pend?' pending':'')+'"'+
    (o.t ? ' title="'+String(o.t).replace(/"/g,'&quot;')+'"' : '')+'>'+
    '<div class="mv '+(o.pend ? 'pend' : (o.cls||''))+'">'+(o.pend ? '—' : o.v)+'</div>'+
    '<div class="ml">'+o.l+'</div>'+
    (o.pend ? '<div class="mx">'+PEND+'</div>' : (o.x ? '<div class="mx">'+o.x+'</div>' : ''))+
    (o.meter!=null ? '<div class="meter'+(o.mg?' g':'')+'"><i style="width:'+clamp(o.meter,0,100).toFixed(1)+'%"></i></div>' : '')+
  '</div>';
}

/* ═══ Registro de gráficos SVG (medem o container, redesenham no resize) ═══ */
const CHARTS = {};
/* exposto para a captura do PPTX poder redesenhar um gráfico noutra escala */
if (typeof window !== 'undefined') window.CHARTS = CHARTS;
function drawCharts(scope){
  Object.keys(CHARTS).forEach(id => {
    const el = document.getElementById(id);
    if (el && el.offsetParent !== null && (!scope || el.closest('.pane') === scope)) CHARTS[id]();
  });
}

/* ─── eixos ─── */
function niceTicks(max, n){
  const raw = max/n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1,2,2.5,5,10].find(m => m*mag >= raw)*mag;
  const out = []; for (let v = 0; v <= max*1.0001 + step; v += step) out.push(v);
  return out;
}
/* quebra um rótulo em até 2 linhas de ~maxCh caracteres */
function wrap2(s, maxCh){
  if (s.length <= maxCh) return [s];
  const w = s.split(' ');
  let a = '', b = '';
  for (const t of w) { if ((a+' '+t).trim().length <= maxCh && !b) a = (a+' '+t).trim(); else b = (b+' '+t).trim(); }
  if (!a) { a = s.slice(0,maxCh); b = s.slice(maxCh); }
  if (b.length > maxCh + 3) b = b.slice(0, maxCh + 1) + '…';
  return b ? [a,b] : [a];
}

/* ═══ Barras agrupadas VERTICAIS, com linha de diferenças sob o eixo ═══════ */
function vGroupedBars(id, cfg){
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const box = svg.parentElement;
    const W = Math.max(box.clientWidth || 720, 300);
    const narrow = W < 620;
    const n = cfg.labels.length;
    const H = (narrow ? 250 : 300) + (cfg.diffs ? 48 : 0);
    const m = { t:26, r:10, b:(narrow?52:44) + (cfg.diffs?44:0), l: narrow?42:56 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const ticks = niceTicks(Math.max(...cfg.a.data, ...cfg.b.data, 1), narrow?4:5);
    const top = ticks[ticks.length-1];
    const step = iw/n;
    const bw = Math.min(step*0.30, 34);
    const Y = v => m.t + ih - (v/top)*ih;
    let s = '';
    /* grade e eixo */
    ticks.forEach(v => {
      s += '<line x1="'+m.l+'" y1="'+Y(v).toFixed(1)+'" x2="'+(m.l+iw).toFixed(1)+'" y2="'+Y(v).toFixed(1)+
        '" stroke="'+(v===0?'#c7c7bf':'#e4e4de')+'" stroke-width="1"/>'+
        '<text x="'+(m.l-8)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end" font-size="10.5" fill="#999">'+
        cfg.tick(v)+'</text>';
    });
    s += '<text x="'+(m.l-8)+'" y="'+(m.t-11)+'" text-anchor="end" class="axunit" fill="#bbb">'+esc(cfg.unit)+'</text>';
    /* grupos */
    cfg.labels.forEach((lab,i) => {
      const cx = m.l + step*(i+0.5);
      const sel = cfg.selected === i;
      if (sel) s += '<rect x="'+(cx-step/2+1).toFixed(1)+'" y="'+m.t+'" width="'+(step-2).toFixed(1)+
        '" height="'+ih+'" fill="#FFF8F0"/>';
      [[cfg.a, -1], [cfg.b, 1]].forEach(([ser,dir]) => {
        const v = ser.data[i], h = Math.max(Y(0)-Y(v), v > 0 ? 1.5 : 0);
        const x = cx + (dir < 0 ? -bw - 1 : 1);
        if (v > 0) s += '<rect x="'+x.toFixed(1)+'" y="'+Y(v).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+
          '" rx="2.5" fill="'+ser.color+'"><title>'+esc(lab)+' — '+esc(ser.name)+': '+cfg.fmt(v)+'</title></rect>';
        if (!narrow || n <= 6) s += '<text x="'+(x+bw/2).toFixed(1)+'" y="'+(Y(v)-4).toFixed(1)+
          '" text-anchor="middle" font-size="9.5" font-weight="600" fill="'+ser.color+'">'+cfg.top(v)+'</text>';
      });
      /* rótulo do eixo x, até 2 linhas */
      wrap2(lab, Math.max(9, Math.floor(step/6.1))).forEach((ln,li) => {
        s += '<text x="'+cx.toFixed(1)+'" y="'+(m.t+ih+15+li*11).toFixed(1)+'" text-anchor="middle" font-size="10" fill="'+
          (sel ? '#1a1a1a' : '#777')+'"'+(sel?' font-weight="600"':'')+'>'+esc(ln)+'</text>';
      });
      /* diferença evidenciada sob o eixo, na direção do grupo */
      if (cfg.diffs){
        const d = cfg.diffs[i];
        const yD = m.t + ih + (narrow ? 46 : 40);
        if (Math.abs(d) >= cfg.diffMin){
          const col = d > 0 ? '#BF360C' : '#1565C0';
          s += '<line x1="'+cx.toFixed(1)+'" y1="'+(yD-13)+'" x2="'+cx.toFixed(1)+'" y2="'+(yD-7)+
            '" stroke="'+col+'" stroke-width="1.5"/>'+
            '<text x="'+cx.toFixed(1)+'" y="'+(yD+3)+'" text-anchor="middle" font-size="11" font-weight="700" fill="'+col+'">'+
            cfg.diffFmt(d)+'</text>';
        } else {
          s += '<text x="'+cx.toFixed(1)+'" y="'+(yD+3)+'" text-anchor="middle" font-size="10" fill="#cfcfcf">·</text>';
        }
      }
    });
    if (cfg.diffs){
      /* a legenda vai numa linha só dela, abaixo dos deltas: no mesmo y ela
         colidia com o delta da primeira categoria sempre que ele existia */
      const yD = m.t + ih + (narrow ? 46 : 40) + 16;
      s += '<text x="'+m.l+'" y="'+(yD+3)+'" text-anchor="start" font-size="9.5" fill="#bbb" font-style="italic">'+
        'Diferença ≥ '+esc(cfg.diffMinLabel)+'</text>';
    }
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('height', H);
    svg.innerHTML = s;
  };
}

/* ═══ Colunas verticais empilhadas ════════════════════════════════════════
   Uma coluna por categoria, cada uma com um ou mais segmentos que somam o
   total escrito no topo. Serve para "posições abertas por cliente", onde a
   coluna é o total e o segmento de baixo/cima separa o que já tem requisição
   do que foi antecipado. A largura da coluna sai do espaço disponível; com
   muitas categorias o rótulo do eixo x quebra em duas linhas. */
function vStackBars(id, cfg){
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const box = svg.parentElement;
    const n = cfg.rows.length; if (!n) return;
    /* com muitas categorias num container estreito os nomes se sobrepõem.
       Em vez de girar o rótulo ou esconder categorias, o gráfico ganha uma
       largura mínima por coluna e o container rola na horizontal — o mesmo
       que as tabelas largas fazem. */
    const disp = Math.max(box.clientWidth || 720, 300);
    const COL_MIN = 64, EIXO = 50;
    const W = Math.max(disp, n*COL_MIN + EIXO);
    svg.style.width = W > disp ? W+'px' : '';
    const estreito = disp < 620;
    const H = cfg.height || (estreito ? 260 : 310);
    const m = { t:24, r:8, b:estreito ? 56 : 48, l:estreito ? 34 : 42 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const totais = cfg.rows.map(r => r.segs.reduce((s,x) => s + x.v, 0));
    const ticks = niceTicks(Math.max(...totais, 1), estreito ? 4 : 5);
    const topo = ticks[ticks.length-1];
    const passo = iw/n;
    const bw = Math.min(passo*0.62, 56);
    const Y = v => m.t + ih - (v/topo)*ih;
    let s = '';
    ticks.forEach(v => {
      s += '<line x1="'+m.l+'" y1="'+Y(v).toFixed(1)+'" x2="'+(m.l+iw).toFixed(1)+'" y2="'+Y(v).toFixed(1)+
        '" stroke="'+(v===0?'#c7c7bf':'#e4e4de')+'" stroke-width="1"/>'+
        '<text x="'+(m.l-7)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end" font-size="10.5" fill="#999">'+v+'</text>';
    });
    /* ancorado no início e não no fim do eixo: "posições" é mais largo que a
       margem esquerda e saía cortado na borda do card */
    if (cfg.unit) s += '<text x="0" y="'+(m.t-10)+'" text-anchor="start" class="axunit" fill="#bbb">'+
      esc(cfg.unit)+'</text>';
    cfg.rows.forEach((r,i) => {
      const cx = m.l + passo*(i+0.5), x = cx - bw/2;
      let acc = 0;
      r.segs.forEach(sg => {
        if (sg.v <= 0) return;
        const y0 = Y(acc + sg.v), h = Math.max(Y(acc) - y0, 1.5);
        s += '<rect x="'+x.toFixed(1)+'" y="'+y0.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+
          '" fill="'+sg.c+'"><title>'+esc(r.rot)+' — '+esc(sg.n)+': '+sg.v+'</title></rect>';
        acc += sg.v;
      });
      s += '<text x="'+cx.toFixed(1)+'" y="'+(Y(acc)-6).toFixed(1)+'" text-anchor="middle" font-size="11.5"'+
        ' font-weight="700" fill="#1a1a1a">'+acc+'</text>';
      /* a segunda linha do rótulo é o nº de vagas: é o que explica por que a
         coluna de um cliente pode ser alta com poucas requisições */
      wrap2(r.rot, Math.max(8, Math.floor(passo/6.2))).slice(0,2).forEach((ln,li) => {
        s += '<text x="'+cx.toFixed(1)+'" y="'+(m.t+ih+15+li*11).toFixed(1)+'" text-anchor="middle" font-size="10"'+
          ' fill="#777">'+esc(ln)+'</text>';
      });
      if (r.sub) s += '<text x="'+cx.toFixed(1)+'" y="'+(m.t+ih+(estreito?40:37)).toFixed(1)+
        '" text-anchor="middle" font-size="9.5" fill="#b4b4b4">'+esc(r.sub)+'</text>';
    });
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('height', H);
    svg.innerHTML = s;
  };
  return '<div class="chartscroll"><div class="chartbox"><svg id="'+id+'" role="img" aria-label="'+
    esc(cfg.alt||'')+'"></svg></div></div>';
}

/* ═══ Funil — meta x projeto x outlook x gap ═══════════════════════════════
   Colunas na mesma escala ancorada em zero, sem eixo nem grade: o valor de
   cada barra vem escrito nela. Uma barra pode flutuar (`from` > 0), partindo
   da altura onde a anterior termina — é o caso do gap, que sai do topo do
   outlook e sobe até a meta. Barras altas trazem o rótulo por dentro em
   branco; as curtas, por cima, com halo para não colidir com as guias.       */
/* Preto ou branco sobre a barra, escolhido pela luminância da própria cor.
   Antes a regra olhava o % de avanço, e as barras claras da cauda ficavam com
   texto cinza sobre fundo claro. */
function txtOn(hex){
  const c = hex.replace('#','');
  const f = i => { const v = parseInt(c.substr(i,2),16)/255;
                   return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); };
  const L = .2126*f(0) + .7152*f(2) + .0722*f(4);
  return L > .42 ? '#1a2226' : '#fff';
}

function funnelBars(id, cfg){
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const W = Math.max(svg.parentElement.clientWidth || 620, 280);
    const narrow = W < 560;
    /* FUNIL_ESCALA>1: variante usada na captura para o PPTX. A imagem entra no
       slide com ~6" de largura, então a tipografia de tela ficaria com 3 pt. */
    const S = (typeof FUNIL_ESCALA === 'number' && FUNIL_ESCALA > 0) ? FUNIL_ESCALA : 1;
    const H = (narrow ? 306 : 342) + (S - 1) * 46;
    /* +16 de folga no topo: é para onde vai o rótulo que não couber na LARGURA
       da barra (ver o ajuste depois do innerHTML). Sem essa folga, o rótulo da
       barra mais alta — que é justamente a que fecha no topo — não teria para
       onde ir. */
    const m = { t: (cfg.title ? 62 : 30) + 16*S, r:10, b: (narrow?62:54) + (S-1)*46, l:10 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const n = cfg.bars.length, step = iw/n;
    /* a barra acompanha a escala: senão o rótulo, que cresce com S,
       fica mais largo que ela e vaza para o fundo branco */
    const bw = Math.min(step*0.42, (narrow?32:76) * S);
    const top = Math.max(...cfg.bars.map(b => b.to)) * 1.02;
    const Y = v => m.t + ih - (v/top)*ih;
    const base = m.t + ih;
    const halo = 'paint-order="stroke" stroke="#fff" stroke-width="'+(3.5*S)+'" stroke-linejoin="round"';
    let s = '';
    if (cfg.title){
      s += '<text class="fx-title" x="'+(W/2).toFixed(1)+'" y="26" text-anchor="middle" font-size="13.5" '+
        'font-weight="700" letter-spacing=".4" fill="#555">'+esc(cfg.title)+'</text>';
      if (cfg.subtitle) s += '<text class="fx-title" x="'+(W/2).toFixed(1)+'" y="43" text-anchor="middle" '+
        'font-size="10.5" font-style="italic" fill="#a0a0a0">'+esc(cfg.subtitle)+'</text>';
    }
    s += '<line x1="'+m.l+'" y1="'+base+'" x2="'+(m.l+iw).toFixed(1)+'" y2="'+base+'" stroke="#e4e4de" stroke-width="1"/>';
    /* guia horizontal na altura da meta, para a barra flutuante mostrar onde fecha */
    if (cfg.ref != null){
      s += '<line x1="'+m.l+'" y1="'+Y(cfg.ref).toFixed(1)+'" x2="'+(m.l+iw).toFixed(1)+'" y2="'+Y(cfg.ref).toFixed(1)+
        '" stroke="#404040" stroke-width="1" stroke-dasharray="4 4" opacity=".32"/>';
    }
    cfg.bars.forEach((b,i) => {
      const cx = m.l + step*(i+0.5), x = cx - bw/2;
      const from = b.from || 0;
      /* piso de 1px, não de 3: com 3px qualquer barra abaixo de ~X mi era
         desenhada como X mi. Num gráfico que decompõe o target isso é grave —
         em 24/09/2026 o GAP PREMISSADO de X aparecia do tamanho de X, e a
         faixa de oportunidade parecia começar abaixo do topo do OUTLOOK. Com
         1px a distorção some para tudo acima de ~X mi, e barra menor que isso
         continua visível. Faixa de valor ZERO não chega aqui: não desenha rect. */
      const h = Math.max(Y(from) - Y(b.to), 1);
      const yTop = Y(b.to);
      /* Faixa zerada não ganha listra: `h` tem piso de 3px para barra curta não
         sumir, mas uma faixa que vale ZERO desenharia um risco de cor no meio
         da pilha sugerindo que há algo ali. Ela mantém o lugar no eixo e o
         rótulo "0" — o que se apaga é só o retângulo. */
      const zerada = Math.abs(b.to - from) < 1e-9;
      if (!zerada)
        s += '<rect x="'+x.toFixed(1)+'" y="'+yTop.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+
          '" fill="'+b.c+'"><title>'+esc(b.n)+' — '+cfg.fmt(b.show)+'</title></rect>';
      /* conector pontilhado do topo da barra anterior até a base desta */
      if (from > 0 && i > 0){
        const px = m.l + step*(i-0.5) + bw/2;
        s += '<line x1="'+px.toFixed(1)+'" y1="'+Y(from).toFixed(1)+'" x2="'+x.toFixed(1)+'" y2="'+Y(from).toFixed(1)+
          '" stroke="#bdbdbd" stroke-width="1" stroke-dasharray="3 3"/>';
      }
      /* Rótulo: dentro em branco quando a barra é alta; fora quando é curta.
         Barra de gap fecha na altura da meta, então "acima" cairia fora da área
         desenhável e o rótulo sumia — nesse caso escrever abaixo da base. */
      if (h > 46*S){
        /* ⚠️ ALTURA NÃO BASTA: o rótulo vai em BRANCO dentro da barra, e se for
           mais largo que ela o que sobra cai no fundo branco e SOME. Em 542px de
           largura o "X" da meta aparecia como "X" — número errado na
           tela, sem nada avisando. A conferência é feita depois do innerHTML,
           medindo o texto de verdade (aqui ainda não há elemento para medir);
           estes data-* levam para onde ele vai se não couber. */
        s += '<text class="fx-val" data-bw="'+bw.toFixed(1)+'" data-yalt="'+(yTop-7*S).toFixed(1)+'" '+
          'data-c="'+b.c+'" x="'+cx.toFixed(1)+'" y="'+(yTop+16*S+7).toFixed(1)+'" text-anchor="middle" '+
          'font-size="'+(15*S)+'" font-weight="700" fill="#fff">'+cfg.fmt(b.show)+'</text>';
      } else {
        const acima = yTop - 10*S >= m.t + 4;
        const ly = acima ? yTop - 8*S : Y(from) + 15*S + 4;
        s += '<text x="'+cx.toFixed(1)+'" y="'+ly.toFixed(1)+'" text-anchor="middle" font-size="'+(14*S)+'" '+
          'font-weight="700" fill="'+b.c+'" '+halo+'>'+cfg.fmt(b.show)+'</text>';
      }
      const ly = base + (narrow ? 22 : 20) * S;
      /* na escala de impressão o rótulo cabe reto; girado ele encostaria na barra */
      const rot = S > 1.4 ? 0 : -12;
      wrap2(b.n, Math.max(11, Math.floor(step / (6.4 * S)))).forEach((ln,li) => {
        const y = ly + li*11*S;
        s += '<text x="'+cx.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="middle" font-size="'+(9.5*S)+'" '+
          'fill="#7d7d7d" letter-spacing=".3" transform="rotate('+rot+' '+cx.toFixed(1)+' '+y.toFixed(1)+')">'+
          esc(ln)+'</text>';
      });
    });
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('height', H);
    svg.innerHTML = s;
    /* Segunda passada: o rótulo branco que não cabe na LARGURA da barra sai de
       dentro dela e vai para cima, na cor da barra e com halo branco — onde se
       lê inteiro sobre qualquer fundo. Só dá para decidir aqui, porque
       getComputedTextLength exige o elemento já no documento.
       Se a medida vier 0 (aba oculta), nada muda: fica o comportamento de
       antes, que é o certo para a barra larga. */
    svg.querySelectorAll('text.fx-val').forEach(t => {
      const larg = t.getComputedTextLength ? t.getComputedTextLength() : 0;
      if (larg > 0 && larg > parseFloat(t.dataset.bw) - 5*S){
        t.setAttribute('y', t.dataset.yalt);
        t.setAttribute('fill', t.dataset.c);
        t.setAttribute('font-size', 14*S);
        t.setAttribute('paint-order', 'stroke');
        t.setAttribute('stroke', '#fff');
        t.setAttribute('stroke-width', 3.5*S);
        t.setAttribute('stroke-linejoin', 'round');
      }
    });
  };
}

/* ═══ Pizza com legenda de percentual e valor ══════════════════════════════ */
function pieChart(id, slices, fmt, opts){
  const O = opts || {};
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const box = svg.parentElement;
    /* A pizza cresce até a altura da legenda. Antes tinha largura fixa de 212px
       e, numa legenda de nove linhas, sobrava meio card em branco embaixo dela.
       O limite é o espaço que a legenda precisa (LEG_MIN) — abaixo disso os
       nomes dos clientes começariam a quebrar — e um teto de 380px, acima do
       qual a pizza vira o card inteiro. */
    const LEG_MIN = O.legMin || 210, GAP = 16, TETO = O.teto || 420;
    const wrap = box.parentElement;
    const leg = wrap ? wrap.querySelector('.pielegend') : null;
    /* abaixo de 760px o CSS empilha a pizza acima da legenda e a centra; aí a
       largura é do CSS, não daqui — medir o "livre" não faz sentido lado a lado
       quando não há lado a lado */
    const empilhado = window.matchMedia && window.matchMedia('(max-width:760px)').matches;
    let S;
    if (empilhado){
      box.style.width = '';
      S = Math.max(Math.min(box.clientWidth || 212, 260), 150);
    } else {
      const livre = (wrap ? wrap.clientWidth : 212) - LEG_MIN - GAP;
      /* a altura disponível é a do card, não a da legenda: quando a coluna
         vizinha é mais alta, a grade estica este card e é esse espaço que a
         pizza tem para ocupar */
      const card = box.closest ? box.closest('.card') : null;
      const alt = Math.max(card ? card.clientHeight - 26 : 0,
                           leg && leg.clientHeight ? leg.clientHeight : 0);
      const alvo = Math.min(alt || livre, livre, TETO);
      S = Math.max(Math.round(alvo), 150);
      box.style.width = S + 'px';
    }
    const r = S/2 - 4, cx = S/2, cy = S/2;
    const tot = slices.reduce((s,x) => s+x.v, 0);
    let ang = -Math.PI/2, s = '';
    slices.forEach(sl => {
      const frac = sl.v/tot, sweep = frac*Math.PI*2, end = ang + sweep;
      const x1 = cx + r*Math.cos(ang),  y1 = cy + r*Math.sin(ang);
      const x2 = cx + r*Math.cos(end),  y2 = cy + r*Math.sin(end);
      const large = sweep > Math.PI ? 1 : 0;
      const d = frac >= 0.9999
        ? 'M '+cx+' '+(cy-r)+' A '+r+' '+r+' 0 1 1 '+(cx-0.01)+' '+(cy-r)+' Z'
        : 'M '+cx+' '+cy+' L '+x1.toFixed(2)+' '+y1.toFixed(2)+' A '+r+' '+r+' 0 '+large+' 1 '+
          x2.toFixed(2)+' '+y2.toFixed(2)+' Z';
      s += '<path class="pieslice" d="'+d+'" fill="'+sl.c+'" stroke="#fff" stroke-width="2">'+
        '<title>'+esc(sl.n)+' — '+pctf(frac*100)+' · '+fmt(sl.v)+'</title></path>';
      if (frac > 0.075){
        /* o rótulo acompanha o raio: num gráfico de 380px um texto de 12px
           some no meio da fatia */
        const fs = Math.max(11, Math.min(17, Math.round(S/22)));
        const mid = ang + sweep/2, lr = r*0.66;
        s += '<text x="'+(cx + lr*Math.cos(mid)).toFixed(1)+'" y="'+(cy + lr*Math.sin(mid) + fs/3).toFixed(1)+
          '" text-anchor="middle" font-size="'+fs+'" font-weight="700" fill="#fff" pointer-events="none">'+
          nf0.format(frac*100)+'%</text>';
      }
      ang = end;
    });
    svg.setAttribute('viewBox','0 0 '+S+' '+S);
    svg.setAttribute('height', S);
    svg.innerHTML = s;
  };
  const tot = slices.reduce((s,x) => s+x.v, 0);
  /* A legenda padrão é a lista de fatias. `opts.legenda` troca essa lista por
     um bloco próprio — usado na aba Faturamento, onde a legenda virou a tabela
     que compara o outlook contratado com o premissado. */
  const legenda = O.legenda || (slices.map(sl =>
      '<div class="plrow"><span class="plkey" style="background:'+sl.c+'"></span>'+
      '<span class="plname">'+esc(sl.n)+(sl.sub?'<small>'+esc(sl.sub)+'</small>':'')+'</span>'+
      '<span class="plval">'+pctf(sl.v/tot*100)+'<small>'+fmt(sl.v)+'</small></span></div>').join('')+
      '<div class="pietot"><span>Total</span><span>'+fmt(tot)+'</span></div>');
  return '<div class="piewrap">'+
    '<div class="pieholder"><svg id="'+id+'" role="img" aria-label="Composição por cliente"></svg></div>'+
    '<div class="pielegend"'+(O.legenda ? ' style="max-width:none"' : '')+'>'+legenda+'</div></div>';
}

/* ═══ Donut de headcount + legenda + barras de ocupação ════════════════════ */
function hcDonut(id, items, center, sub){
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const S = 168, r = 66, ri = 45, cx = S/2, cy = S/2;
    const tot = items.reduce((s,x) => s+x.v, 0);
    let ang = -Math.PI/2, s = '';
    items.forEach(it => {
      const sweep = it.v/tot*Math.PI*2, end = ang + sweep;
      const p = (rad,a) => [(cx + rad*Math.cos(a)).toFixed(2), (cy + rad*Math.sin(a)).toFixed(2)];
      const [ax,ay] = p(r,ang), [bx,by] = p(r,end), [cx2,cy2] = p(ri,end), [dx,dy] = p(ri,ang);
      const large = sweep > Math.PI ? 1 : 0;
      s += '<path d="M '+ax+' '+ay+' A '+r+' '+r+' 0 '+large+' 1 '+bx+' '+by+' L '+cx2+' '+cy2+
        ' A '+ri+' '+ri+' 0 '+large+' 0 '+dx+' '+dy+' Z" fill="'+it.c+'" stroke="#fff" stroke-width="2">'+
        '<title>'+esc(it.n)+' — '+nf1.format(it.v)+' HC ('+pctf(it.v/tot*100)+')</title></path>';
      ang = end;
    });
    s += '<text x="'+cx+'" y="'+(cy-2)+'" text-anchor="middle" font-size="20" font-weight="700" fill="#1a1a1a">'+center+'</text>'+
         '<text x="'+cx+'" y="'+(cy+15)+'" text-anchor="middle" font-size="10.5" fill="#aaa">'+esc(sub)+'</text>';
    svg.setAttribute('viewBox','0 0 '+S+' '+S);
    svg.setAttribute('height', S);
    svg.innerHTML = s;
  };
  return '<svg id="'+id+'" role="img" aria-label="Distribuição de headcount alocado por projeto"></svg>';
}

/* ═══ Curva mensal do SG&A (planejado, outlook, realizado) ═════════════════ */
let moGeom = null, moData = null;
function lineChartSga(sel){
  moData = sel;
  CHARTS.svgMo = () => {
    const svg = document.getElementById('svgMo'); if (!svg || !moData) return;
    const box = svg.parentElement;
    const t = moData, CLOSED = SGA.closed, MES = SGA.meses;
    const W = Math.max(box.clientWidth || 760, 300), H = W < 560 ? 250 : 300;
    const P = t.planM, O = t.outM, R = t.realM;
    const m = { t:28, r: W<560?16:24, b:30, l: W<560?48:62 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const ticks = niceTicks(Math.max(...P, ...O, 1), W<560?4:5), top = ticks[ticks.length-1];
    const X = i => m.l + (iw/11)*i;
    const Y = v => m.t + ih - (v/top)*ih;
    const path = A => A.map((v,i) => (i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
    const div = (X(CLOSED-1) + X(CLOSED))/2;
    let s = '';
    s += '<rect x="'+div.toFixed(1)+'" y="'+m.t+'" width="'+(m.l+iw-div).toFixed(1)+'" height="'+ih+'" fill="#fafafa"/>';
    s += '<text x="'+(div+7).toFixed(1)+'" y="'+(m.t+13)+'" class="axunit" fill="#b8b8b8">Projetado (YTG)</text>';
    ticks.forEach(v => {
      s += '<line x1="'+m.l+'" y1="'+Y(v).toFixed(1)+'" x2="'+(m.l+iw).toFixed(1)+'" y2="'+Y(v).toFixed(1)+
        '" stroke="'+(v===0?'#c7c7bf':'#e4e4de')+'" stroke-width="1"/>'+
        '<text x="'+(m.l-9)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end" font-size="10.5" fill="#999">'+
        nf0.format(v/1000)+'</text>';
    });
    s += '<text x="'+(m.l-9)+'" y="'+(m.t-13)+'" text-anchor="end" class="axunit" fill="#bbb">Mil R$</text>';
    MES.forEach((mm,i) => { s += '<text x="'+X(i).toFixed(1)+'" y="'+(m.t+ih+18)+'" text-anchor="middle" font-size="10.5" fill="'+
      (i < CLOSED ? '#777' : '#bbb')+'">'+mm+'</text>'; });
    s += '<path d="'+path(P)+'" fill="none" stroke="#1565C0" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>';
    s += '<path d="'+path(O)+'" fill="none" stroke="#F7941D" stroke-width="2" stroke-linejoin="round"/>';
    s += '<path d="'+path(R)+'" fill="none" stroke="#2E7D32" stroke-width="2.5" stroke-linejoin="round"/>';
    R.forEach((v,i) => { s += '<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="3.4" fill="#2E7D32" stroke="#fff" stroke-width="1.6"/>'; });
    s += '<line id="moCross" x1="0" y1="'+m.t+'" x2="0" y2="'+(m.t+ih)+'" stroke="#ccc" stroke-width="1" opacity="0"/>';
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('height', H);
    svg.innerHTML = s;
    moGeom = { W, H, m, iw, X, Y, top };
    svg.onpointermove = moMove;
    svg.onpointerleave = moLeave;
  };
}
function moMove(ev){
  if (!moGeom || !moData) return;
  const svg = document.getElementById('svgMo'), tip = document.getElementById('tipMo');
  const r = svg.getBoundingClientRect(), sx = moGeom.W / r.width;
  const x = (ev.clientX - r.left) * sx;
  const i = clamp(Math.round((x - moGeom.m.l) / (moGeom.iw/11)), 0, 11);
  const cross = document.getElementById('moCross');
  if (cross){ cross.setAttribute('x1', moGeom.X(i)); cross.setAttribute('x2', moGeom.X(i)); cross.setAttribute('opacity','1'); }
  const t = moData, closed = i < SGA.closed;
  const row = (c,l,v) => '<div class="tr"><span class="l"><span class="k" style="background:'+c+'"></span>'+l+'</span><b>'+brl(v)+'</b></div>';
  let h = '<div class="th">'+SGA.meses[i]+' / 2026 · '+(closed?'mês fechado':'projeção')+'</div>';
  h += row('#1565C0','Planejado', t.planM[i]);
  h += row('#F7941D','Outlook',   t.outM[i]);
  if (closed) h += row('#2E7D32','Realizado', t.realM[i]);
  const d = t.outM[i] - t.planM[i];
  h += '<div class="tf"><span>vs. planejado</span><b class="'+dcls(d)+'">'+scomp(d)+'</b></div>';
  tip.innerHTML = h;
  tip.style.opacity = 1;
  tip.style.left = clamp((moGeom.X(i)/sx) + 14, 4, r.width - 200) + 'px';
  tip.style.top  = '14px';
}
function moLeave(){
  const tip = document.getElementById('tipMo'), c = document.getElementById('moCross');
  if (tip) tip.style.opacity = 0;
  if (c) c.setAttribute('opacity','0');
}

/* ═══ Painel de Rampa do DRH ═══════════════════════════════════════════════
   Vem inteiro do painel que já existe (Painel_Rampa_DRH), com os ids
   prefixados e o CSS escopado em #pane-drh. Roda sobre outra base — planilha
   de rampa e entrevistas de desligamento — e por isso tem data própria. */
window.RAMPA_DADOS = __RAMPA_DADOS__;
__RAMPA_JS__

/* ═══ Planejamento Estratégico 2027–2031 ═══════════════════════════════════
   O PLANO é estático (gen_pe.py, rodado à mão — a fonte não muda e mora fora
   da pasta da semana); a SÉRIE do ano vigente é rederivada das pastas de
   semana pelo gen_pe_hist.py, que a rotina roda todo dia. A execução é medida
   contra `FAT` e `NN`, que já estão declarados acima. */
__PE_JS__
