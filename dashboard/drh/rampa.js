/* ==================================================================
   Painel de Rampa DRH — módulo para ser embutido como aba de outro
   dashboard.  Gerado por build_rampa_js.py a partir do painel original.

   Pré-requisitos, nesta ordem:
     1. window.RAMPA_DADOS = <conteúdo de rampa_dados.json>
     2. este arquivo
     3. o CSS escopado (rampa_estilo.css) e um container #pane-drh

   Uso:
     const alvo = document.querySelector('#pane-drh .conteudo');
     alvo.innerHTML = RAMPA.html('geral');   // markup da subaba
     RAMPA.montar('geral');                  // liga eventos e desenha

   Não há auto-inicialização: nada acontece até montar() ser chamado, e
   montar() pode ser chamado de novo depois de o container ser recriado.
   ================================================================== */
(function () {
'use strict';

/* Os dados chegam de fora; os nomes internos seguem os do painel original. */
const DADOS = RAMPA_DADOS.vagas;
const DESL  = RAMPA_DADOS.desl;

/* ⚠️ VAGA "CANCELADA" NA GUPY SAI DA BASE INTEIRA (Fábio, 14/10/2026: "o que
   estiver como cancelada na coluna N não deve ser contado ou considerado de
   nenhuma forma"). O corte é AQUI, na origem do módulo, e não em cada bloco:
   vinte lugares lembrando de filtrar é vinte lugares para um deles esquecer.

   ⚠️ ISSO REVERTE A LEITURA DE 25/09/2026, e a reversão é do dono da regra.
   Até hoje valia: "Status Gupy NÃO define situação — quem define é a cor da
   coluna Rampa, e há vaga Cancelada que a cor diz estar sendo trabalhada; o
   painel mostra as duas em vez de escolher". O Fábio decidiu o contrário, e
   quem decide classificação de negócio é ele (regra 3).

   ℹ️ O estrago é pequeno e conferido: as 20 canceladas estão TODAS com situação
   `Encerrada`, nenhuma fechada e só 2 com mês planejado. Ou seja, nenhum
   cartão de contratação ou de processo muda — o que muda é o total, de 321
   para 301, e `META.cancEx` leva o número para o rodapé dizer isso em voz alta
   (regra 4: parcela que sai da conta não sai calada). */
const CANCELADA = /cancel/i;
const VAGAS_TODAS = DADOS.vagas;
const VAGAS = VAGAS_TODAS.filter(v => !CANCELADA.test(String(v.gupy || '')));
const META = DADOS.meta;
META.cancEx = VAGAS_TODAS.length - VAGAS.length;

/* ------------------------------------------------------------------ util */
/* raiz = container da subaba montada; todas as buscas de elemento passam por
   ela, então dois painéis nunca disputam o mesmo id. */
let raiz = null;
const $ = s => (raiz || document).querySelector(s);
const el = (t, cls, html) => { const n = document.createElement(t); if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html; return n; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num = n => n.toLocaleString('pt-BR');
const plural = (n, s) => n + ' ' + s + (n === 1 ? '' : 's');
const pct = (a, b) => b ? (100 * a / b).toFixed(1).replace('.', ',') + '%' : '—';
const dbr = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—';
const mediana = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y),
  m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const media = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto',
               'Setembro','Outubro','Novembro','Dezembro'];
/* as quatro situações da regra de 25/09/2026: a cor da coluna Rampa separa o que
   está sendo trabalhado (branco) do resto, e a Requisição reparte o branco. */
const CLS = {'Fechada':'fechada','Em andamento':'andamento','Antecipada':'ante',
             'Encerrada':'encerrada'};
const SIT_CURTO = {'Em andamento':'Aberta'};
const CLSD = {'IN':'in','Out':'out','Declínio':'decl','Movido':'mov','Ativo':'ativo',
              'On hold':'onhold','Aceito':'aceito','Sem candidato':'mov','Sem status':'mov'};
const CLSC = {'Baixa':'baixa','Média':'media','Alta':'alta'};
/* aceito (linha verde sem IN) ainda é candidato vivo: aprovado, em admissão */
const VIVO = d => d === 'Ativo' || d === 'On hold' || d === 'Aceito';
// O ciclo acompanhado começa em janeiro de 2026; o que é anterior fica fora das séries mensais.
const CORTE = '2026-01';
// Matizes validadas para daltonismo + três degraus de ardósia para a cauda.
// ⚠️ Design System ORION (19/11/2026): as 5 primeiras vêm da paleta de
// marca+apoio, mesma família de matiz de antes — ver a mesma nota em
// modelo/tpl_script1.js (HUES). A cauda (ardósia + #C4B9AC) fica como estava.
const PALETA = ['#f18b21','#0f124a','#a4c496','#9597d3','#b0176b','#455A64','#6C8794','#93A9B3','#C4B9AC'];
// Ordem estável das recrutadoras: por total de contratações na base inteira, não no filtro.
const ORDEM_REC = (() => {
  const t = {};
  VAGAS.forEach(v => { if (v.recFechou && v.fechouEm >= CORTE) t[v.recFechou] = (t[v.recFechou] || 0) + 1; });
  VAGAS.forEach(v => v.cands.forEach(c => { if (c.rec && !(c.rec in t)) t[c.rec] = 0; }));
  return Object.keys(t).sort((a, b) => t[b] - t[a] || a.localeCompare(b, 'pt-BR'));
})();
const CORREC = {}; ORDEM_REC.forEach((r, i) => CORREC[r] = PALETA[i % PALETA.length]);

/* ------------------------------------------------------------- estado */
/* `cliAberto` e `tpAberto`: as gavetas do planejado são remontadas a cada
   filtro, então o estado precisa viver aqui — senão a linha aberta se fecharia
   sozinha na primeira troca de cliente, que é quando se está olhando para ela. */
/* ⚠️ `null` É "TODOS" E `[]` É "NENHUM" — a distinção entrou em 14/10/2026, e
   ela é o que faz o multiselect poder DESMARCAR (Fábio: "os filtros multiselects
   têm que permitir selecionar todos e desmarcar quantos quisermos").
   Até então "todos" e "nenhum" eram o mesmo valor, a lista vazia: o popover
   abria com TUDO desmarcado e não havia de onde desmarcar. Para excluir um
   cliente era preciso marcar os outros oito à mão.
   Hoje o popover abre com tudo MARCADO quando não há recorte, e desmarcar um
   item materializa a lista inteira menos ele. Desmarcar o último deixa `[]`, que
   não casa com valor nenhum — e aí o botão do filtro escreve "nenhum", em vez de
   a tela esvaziar sem explicação, que era o que a convenção antiga evitava. */
const est = {cli:null, sit:'', rec:'', cx:null, mod:null, fun:null, gupy:null,
             dep:null, card:'',
             /* um par por tabela — ver `caixasLocais` */
             fam_pl:null, proj_pl:null, fam_tp:null, proj_tp:null,
             fam_ct:null, proj_ct:null,
             mes:null, busca:'', pond:false, aba:'geral',
             /* qual popover de filtro estava aberto quando o render aconteceu —
                ver `msReabrir` */
             msAberto:'',
             ordC:'sit', ordD:1, cliAberto:{}, tpAberto:{}, pjAberto:{},
             plAberto:{}, ctAberto:{}, analiseAberta:false,
             /* "Vagas críticas" nasce FECHADA, como a análise que ela
                substituiu (Fábio, 22/10/2026). Estado próprio e não o
                `analiseAberta`: são dois recolhíveis diferentes, e abrir um não
                pode abrir o outro. */
             critAberta:false,
             /* ⚠️ `secPl` é a SEÇÃO "Vagas planejadas" recolhida (Fábio,
                13/10/2026), e não tem nada a ver com `plAberto`, que é a gaveta
                de cliente DENTRO da tabela dela. Nasce fechada, que é o pedido.
                ⚠️ DEIXOU DE SER USADA em 14/10/2026, quando as três tabelas
                viraram passos do workflow: quem mostra e esconde a seção agora é
                `wfVagas`. O campo fica porque `cabFold` continua servindo a
                qualquer seção que queira ser recolhível. */
             secPl:false,
             /* o passo aberto no workflow da subaba Vagas — 'plan', 'abertas'
                ou 'contr'. Nasce em "abertas", que é o pedido do Fábio */
             wfVagas:'abertas',
             /* o rodapé metodológico (~10 parágrafos) nasce RECOLHIDO — fica
                visível só "Fonte: ... Base dd/mm/aaaa", que é o que toda outra
                nota de rodapé do painel mostra sem precisar abrir nada (regra 5).
                O resto é metodologia, não procedência, e repetido sempre aberto
                em 6 subabas competia com o conteúdo. Separado de `secPl`/`wfVagas`
                porque não é parte do `render()` — ver a nota em
                `ligarCabecalhoRodape`. */
             rodapeAberto:false,
             /* o período da seção de contratações, em ISO. Vazio = sem período */
             ctDe:'', ctAte:''};

/* ⚠️ O CARTÃO É UM FILTRO, e ele NÃO é o seletor "Situação" (Fábio,
   08/10/2026). "Em processo" junta duas situações (Em andamento + Antecipada) e
   "Prováveis Fechamentos" é a coluna Funil, não situação nenhuma. Guardar isso
   no `est.sit` obrigaria a inventar um valor de situação que a planilha não tem
   — e seria a regra 3 de novo. Daí um campo próprio, com os quatro recortes que
   os cartões oferecem. */
const CARDS = {
  proc: {teste: v => v.sit === 'Em andamento' || v.sit === 'Antecipada'},
  gol:  {teste: v => v.funil === CARA_GOL &&
                     (v.sit === 'Em andamento' || v.sit === 'Antecipada')},
  fech: {teste: v => v.sit === 'Fechada'},
};

/* ⚠️ TODO FILTRO É UMA LISTA desde 08/10/2026 (Fábio: "transforma todos os
   filtros para o formato multiselect"). `est.sit` e `est.rec` continuam
   strings: saíram da barra em 08/10 e estão inertes.

   ⚠️ `null` = TODOS · `[]` = NENHUM (14/10/2026). Eram a mesma coisa — a lista
   vazia —, e era por isso que não dava para desmarcar nada: o popover abria com
   tudo em branco e desmarcar um item de "todos" não tinha o que tirar. Agora há
   dois estados, e `temF` é a ÚNICA forma de testar: `[]` não casa com valor
   nenhum, de propósito. */
const temF = (lista, valor) => !lista || lista.indexOf(valor) >= 0;

function filtrar() {
  const card = CARDS[est.card];
  return VAGAS.filter(v =>
    temF(est.cli, v.cli) &&
    (!est.sit || v.sit === est.sit) &&
    temF(est.cx, v.cx) &&
    temF(est.mod, v.mod) &&
    temF(est.fun, v.funil) &&
    temF(est.gupy, v.gupy) &&
    /* ⚠️ `fam` e `proj` NÃO entram aqui desde 08/10/2026: eles viraram filtros
       de TABELA (`fam_pl`, `proj_tp`, …), aplicados pelo próprio bloco. Pôr um
       deles de volta nesta lista faz a caixa de uma seção recortar a página. */
    temF(est.dep, v.dep) &&
    (!card || card.teste(v)) &&
    /* ⚠️ O FILTRO DE MÊS MUDOU DE COLUNA em 07/10/2026, a pedido do Fábio: era
       "Mês da rampa" (coluna E, `v.mes`, um nome de mês sem ano) e virou
       "Mês de fechamento" — a coluna B, `v.mesOut`, que é quando o DRH espera
       hoje que a vaga feche. O valor guardado é `AAAA-MM`, não mais o nome do
       mês, então o seletor é montado da base e não da lista fixa `MESES`.
       `v.mes` continua existindo e aparece na ficha com o nome certo: são
       colunas diferentes, e misturá-las é o que a regra 1 proíbe. */
    temF(est.mes, (v.mesOut || '').slice(0, 7)) &&
    (!est.rec || v.cands.some(c => c.rec === est.rec))
  );
}

/* --------------------------------------------------------- componentes */
/* Colunas verticais, com o valor no topo e o rótulo na diagonal embaixo.

   ⚠️ O nome é `colunasVerticais` e não `colunas` porque JÁ EXISTE um `colunas`
   neste arquivo, mais abaixo, com outra assinatura. Declaração de função não
   avisa colisão: a última vence e TODAS as chamadas vão para ela. O sintoma foi
   um `querySelector` reclamando de "[object Object],[object Object],…" — o array
   de itens chegando onde se esperava um seletor.

   Existe porque "Skills que estamos perdendo" virou o bloco de largura inteira
   da subaba (pedido do Fábio, 23/09/2026) e barra horizontal desperdiça uma
   tela larga: com 2.000px de card, cada barra ficava com 150px de rótulo e um
   filete. Na vertical cabem todas as skills lado a lado.

   O rótulo vai a −45°: nome de skill não cabe na horizontal sob uma coluna
   estreita, e cortar o nome esconde justamente o que se quer ler. A altura
   reservada embaixo sai do rótulo mais longo — girado 45°, o que ele ocupa na
   vertical é proporcional ao comprimento dele. */
function colunasVerticais(alvo, itens) {
  const box = $(alvo); box.innerHTML = '';
  if (!itens.length) { box.appendChild(el('div', 'vazio', 'Nada no filtro atual.')); return; }
  const max = Math.max(...itens.map(i => i.v), 1);
  const maiorRot = Math.max(...itens.map(i => String(i.rot).length));
  /* Xem por caractere na diagonal, com piso e teto para o gráfico não virar
     só rótulo nem cortar o nome mais longo */
  const hRot = Math.min(150, Math.max(58, Math.round(maiorRot * 5.2)));
  const g = el('div', 'cols-v');
  g.style.setProperty('--hrot', hRot + 'px');
  itens.forEach(it => {
    const c = el('div', 'cv');
    c.title = it.tit || it.rot;
    const v = el('div', 'cv-v', String(it.v));
    const t = el('div', 'cv-trilho');
    /* ⚠️ COLUNA EMPILHADA quando quem chama manda `segs` (14/10/2026, para o
       gráfico de skills mostrar demitido × demissionário × término). A altura
       de cada pedaço é relativa ao MAIOR TOTAL do gráfico, não ao total da
       própria coluna: é o empilhamento que tem de somar a coluna inteira, senão
       todas as colunas teriam a mesma altura e o gráfico deixaria de comparar.
       Sem `segs`, o desenho é o de sempre — uma barra só. */
    if (it.segs && it.segs.length) {
      it.segs.forEach(s => {
        if (!(s.v > 0)) return;
        const i = el('i');
        i.style.height = (100 * s.v / max) + '%';
        if (s.cor) i.style.background = s.cor;
        i.title = s.rot || '';
        t.appendChild(i);
      });
    } else {
      const b = el('i');
      b.style.height = (100 * it.v / max) + '%';
      t.appendChild(b);
    }
    const r = el('div', 'cv-rot', esc(it.rot));
    c.appendChild(v); c.appendChild(t); c.appendChild(r);
    g.appendChild(c);
  });
  box.appendChild(g);
}

function barras(alvo, itens, opc) {
  opc = opc || {};
  const box = $(alvo); box.innerHTML = '';
  if (!itens.length) { box.appendChild(el('div', 'vazio', 'Nada no filtro atual.')); return; }
  const max = opc.max || Math.max(...itens.map(i => i.segs.reduce((s, g) => s + g.v, 0)), 1);
  itens.forEach(it => {
    const l = el('div', 'linha');
    if (opc.rot) l.style.setProperty('--rot', opc.rot);
    const r = el('div', 'rot' + (it.acao ? ' clic' : ''), esc(it.rot));
    if (it.acao) { r.tabIndex = 0; r.role = 'button';
      r.onclick = it.acao; r.onkeydown = e => { if (e.key === 'Enter') it.acao(); }; }
    if (it.titulo) r.title = it.titulo;
    l.appendChild(r);
    const b = el('div', 'barra');
    it.segs.forEach(g => { if (g.v > 0) { const i = el('i', 'c-' + g.cls);
      i.style.width = (100 * g.v / max) + '%'; i.title = g.rot || '';
      // `txt` escreve o valor DENTRO da fatia; quem chama só manda quando ela
      // é larga o bastante para caber, senão o número sai cortado
      if (g.txt) { i.textContent = g.txt; i.classList.add('comtxt'); }
      b.appendChild(i); } });
    l.appendChild(b);
    l.appendChild(el('div', 'val', it.val));
    box.appendChild(l);
  });
}

/* colunas verticais: cada grupo é um mês (ou uma recrutadora) com 1..n segmentos.
   modo 'pilha' empilha os segmentos; modo 'lado' põe um ao lado do outro. */
function colunas(alvoBarras, alvoRot, grupos, opc) {
  opc = opc || {};
  const cx = $(alvoBarras), cr = $(alvoRot);
  cx.innerHTML = ''; cr.innerHTML = '';
  if (!grupos.length) { cx.innerHTML = '<div class="vazio">Nada no filtro atual.</div>'; return; }
  const totais = grupos.map(g => opc.lado ? Math.max(...g.segs.map(s => s.v), 0)
                                          : g.segs.reduce((a, s) => a + s.v, 0));
  const max = Math.max(...totais, 1);
  grupos.forEach((g, i) => {
    const box = el('div', 'g');
    if (totais[i] > 0 && opc.rotuloTotal !== false)
      box.appendChild(el('span', 'tot', g.total != null ? g.total : totais[i]));
    if (opc.lado) {
      g.segs.forEach(sg => { const b = el('div', 'dupla');
        b.style.height = (100 * sg.v / max) + '%'; b.style.background = sg.cor;
        b.title = sg.rot || ''; box.appendChild(b); });
    } else {
      const p = el('div', 'pilha');
      [...g.segs].reverse().forEach(sg => { if (sg.v > 0) { const b = el('i');
        b.style.height = (100 * sg.v / max) + '%'; b.style.background = sg.cor;
        b.title = sg.rot || ''; p.appendChild(b); } });
      box.appendChild(p);
    }
    cx.appendChild(box);
    cr.appendChild(el('div', null, g.rot));
  });
}

/* fatias de pizza como donut em SVG */
function pizza(alvo, fatias, centroRot) {
  const box = $(alvo); box.innerHTML = '';
  const tot = fatias.reduce((a, f) => a + f.v, 0);
  if (!tot) { box.innerHTML = '<div class="vazio">Nada no filtro atual.</div>'; return; }
  const R = 82, r = 50, C = 96;
  let ang = -Math.PI / 2, caminhos = '';
  fatias.forEach(f => {
    const a = 2 * Math.PI * f.v / tot, fim = ang + a;
    const gr = a > Math.PI ? 1 : 0;
    const pt = (raio, t) => (C + raio * Math.cos(t)).toFixed(2) + ' ' + (C + raio * Math.sin(t)).toFixed(2);
    caminhos += `<path d="M ${pt(R, ang)} A ${R} ${R} 0 ${gr} 1 ${pt(R, fim)} L ${pt(r, fim)} ` +
      `A ${r} ${r} 0 ${gr} 0 ${pt(r, ang)} Z" fill="${f.cor}" stroke="#fff" stroke-width="1.5">` +
      `<title>${esc(f.rot)}: ${f.v} (${pct(f.v, tot)})</title></path>`;
    ang = fim;
  });
  box.innerHTML =
    `<svg width="192" height="192" viewBox="0 0 192 192" role="img" aria-label="Distribuição por origem">
       ${caminhos}
       <text class="cenN" x="96" y="93">${tot}</text>
       <text class="cen" x="96" y="110">${esc(centroRot || '')}</text>
     </svg>
     <div class="pleg">${fatias.map(f =>
       `<div><i style="background:${f.cor}"></i><span class="r" title="${esc(f.rot)}">${esc(f.rot)}</span>
        <span class="v">${f.v} · ${pct(f.v, tot)}</span></div>`).join('')}</div>`;
}

/* ------------------------------------------------------------ métricas */
function metricas(vs) {
  /* ⚠️ As três contagens saem da SITUAÇÃO, não da marca `ante`. Uma antecipação
     que já foi preenchida deixou de ser antecipação: ela é fechada. Contando
     pela marca, ela apareceria como antecipação e sumiria das fechadas — em
     24/09/2026 era 1 vaga, e as duas contas discordariam em silêncio.
     As três somam o total, que é o número de linhas com Quant.=1 na planilha. */
  const of = vs.filter(v => !v.ante);
  const ant = vs.filter(v => v.sit === 'Antecipada');
  const fech = vs.filter(v => v.sit === 'Fechada');
  const and = vs.filter(v => v.sit === 'Em andamento');
  /* saíram do radar sem ninguém contratado: a coluna Rampa não está branca e
     não há IN. Não são "sendo trabalhadas" nem contratação. */
  const enc = vs.filter(v => v.sit === 'Encerrada');
  const cands = vs.flatMap(v => v.cands);
  const candsOf = of.flatMap(v => v.cands);
  return {of, ant, fech, and, enc, cands, candsOf,
    /* o que a gestão chama de "vagas em aberto": as abertas mais as
       antecipadas, que ainda não têm requisição mas já são necessidade
       acordada com o cliente */
    abertas: and.concat(ant),
    dias: fech.map(v => v.dias).filter(d => d != null)};
}
function render() {
  /* A aba de desligamentos vem de outra planilha: os filtros de vaga não têm
     significado nela. Até 14/10/2026 a barra global era escondida aqui e a
     subaba desenhava a sua — só que o `hidden` nunca pegou (o `display:flex` da
     classe ganha dele) e as duas apareciam empilhadas. Hoje a barra é UMA, e
     quem escolhe os campos dela é o `barraFiltros(id)`, na montagem. */
  if (est.aba === 'desl') { renderDesl(); return; }
  const vs = filtrar(), m = metricas(vs);
  /* ⚠️ A LINHA DE CONTAGEM SAIU DA BARRA (Fábio, 08/10/2026). Ela repetia, em
     texto corrido, os mesmos números dos cartões logo abaixo — "72 sendo
     trabalhadas · 220 fechadas · 29 encerradas". O `if` fica porque a barra é
     compartilhada com as outras subabas e a div pode voltar. */
  const cg = $('#drh-contagem');
  if (cg) cg.innerHTML = '<b>' + num(m.and.length + m.ant.length) +
    '</b> sendo trabalhadas (' + num(m.and.length) + ' abertas + ' + num(m.ant.length) +
    ' antecipações) · <b>' + num(m.fech.length) + '</b> fechadas · <b>' +
    num(m.enc.length) + '</b> encerradas · <b>' + num(m.cands.length) + '</b> linhas de candidato';
  if (est.aba === 'geral') renderGeral(vs, m);
  if (est.aba === 'clientes') renderClientes(vs, m);
  if (est.aba === 'recs') renderRecs(vs, m);
  if (est.aba === 'vagas') renderVagas(vs, m);
  if (est.aba === 'desl') renderDesl();
  /* o traço do "Todos" é `indeterminate`, que não existe como atributo de HTML:
     tem de ser reposto depois de cada remontagem do markup */
  msIndet();
}
/* ═══════════════════════════════════════════════════ FUNIL DA RAMPA
   Funil de verdade: cada nível é "quantos candidatos CHEGARAM até aqui", então
   as barras só podem encolher de cima para baixo.

   Como sai da planilha. Cada linha é um candidato numa vaga (as vagas vêm
   separadas por gradil, e dentro do gradil todas as linhas têm a mesma
   requisição — é assim que se sabe quantas pessoas concorreram à mesma vaga).
   A coluna `Status Processo Seletivo` guarda a etapa MAIS AVANÇADA que o
   candidato alcançou; o desfecho (out, on hold, aceito, em processo) vem da COR
   da faixa. Como a etapa fica registrada mesmo em quem saiu, dá para contar
   quem passou por cada degrau: quem parou em "Out Entrevista Técnica" chegou à
   etapa técnica e não chegou à entrevista com o cliente.

   Os cinco degraus agrupam as 21 etapas da régua — sem agrupar, metade delas
   tem zero ou dois candidatos e o gráfico vira um pente. O corte de cada degrau
   é POR RÓTULO da etapa, nunca por índice: se a planilha ganhar uma etapa nova
   no meio, o corte continua no lugar certo.
   O prazo usa a `Data de Recebimento da Vaga - Gupy` como abertura da vaga. */
const ETP = {}; META.etapas.forEach((e, i) => ETP[e] = i);
/* Rótulo da etapa em que cada degrau começa. Os nomes e as descrições são os que
   o Fábio ditou em 02/10/2026; o que mudou de fato foi o recorte: "Proposta e
   admissão" saiu como degrau e virou a descrição de "Contratados", deixando o
   funil com cinco níveis em vez de seis.

   ⚠️ A ORDEM É A DA PLANILHA, NÃO A DA LISTA QUE RECEBI — e a diferença é real.
   A lista pedia Etapa RH antes de Etapa Cliente, mas na régua de etapas a
   entrevista com o cliente vem ANTES da entrevista de RH, e os números provam:
   268 candidatos chegaram ao cliente e 242 ao RH. Como cada degrau conta quem
   chegou PELO MENOS até ali, inverter os dois faria a barra de baixo ficar mais
   larga que a de cima — um funil que alarga, com "111% de quem chegou ao nível
   acima". Se o processo de fato mudou, quem muda é a régua da planilha (regra
   3): o funil segue sozinho.

   ⚠️ "Análise Prévia do Cliente" é etapa de CLIENTE mas fica no índice 2 da
   régua, antes do desafio técnico — é a triagem que o cliente faz no começo, não
   a entrevista. Por isso o degrau Cliente começa em "Preparação para Entrevista
   Northwind" e a análise prévia continua dentro de "Candidatos avaliados". Só 4
   candidatos pararam nela. */
/* ⚠️ OS NOMES SÃO OS DO DRH (Fábio, 14/10/2026): candidatos avaliados → etapa
   técnica → etapa cliente → etapa RH → contratados. É o mesmo vocabulário do
   agrupamento que eles usam no e-mail semanal de vagas, já reproduzido no
   `GRUPO_ETAPA` do `report_rs.js` — e o único que mudou de fato foi
   "Entrevista Orion", que virou "Etapa técnica"; os outros três já estavam
   assim. Nomear os degraus como o DRH os nomeia não é inventar classificação:
   o que define cada nível continua sendo o `Status Processo Seletivo` da
   planilha, listado no `e` de cada degrau. */
const DEGRAUS = [
  {l: 'Etapa técnica', e: 'Entrevista Técnica',
   d: 'entrevista com a área técnica'},
  {l: 'Etapa cliente',       e: 'Preparação para Entrevista Northwind',
   d: 'entrevista ou análise prévia do cliente'},
  {l: 'Etapa RH',            e: 'Entrevista RH',
   d: 'validação de pré-proposta, compliance, entrevista RH'},
];
/* o candidato sem nome é linha de vaga ainda sem ninguém: não é avaliado */
const AVALIADO = c => c.desfecho !== 'Sem candidato';

function funilNiveis(cs) {
  const av = cs.filter(AVALIADO);
  const ate = e => av.filter(c => ETP[e] != null && c.ordem >= ETP[e]).length;
  return [{l: 'Candidatos avaliados', v: av.length,
           d: 'análise de CV e desafio técnico'}]
    .concat(DEGRAUS.map(g => ({l: g.l, v: ate(g.e), d: g.d})))
    .concat([{l: 'Contratados', v: av.filter(c => c.desfecho === 'IN').length,
              d: 'exame admissional, entrega de docs, aguardando link admissional'}]);
}

/* barras do funil. A régua é o topo; a coluna da direita é a passagem do nível
   anterior para este, que é o que diz onde o funil aperta.

   ⚠️ OS SUBTÍTULOS SAÍRAM DA TELA (Fábio, 14/10/2026) — mas não do painel: a
   descrição de cada nível diz de que etapas da planilha ele é feito, e isso é a
   única coisa que explica por que um candidato está num degrau e não noutro.
   Ela desceu para o `title` da própria barra, junto com as duas porcentagens.
   O `curto`, que existia só para escondê-los na ficha da vaga, deixou de ter
   efeito no markup e ficou na classe, que o CSS da ficha usa. */
function funilHTML(niveis, curto) {
  const topo = niveis[0].v || 1;
  return niveis.map((n, i) => {
    const larg = Math.max(100 * n.v / topo, n.v ? 5 : 0);
    const ant = i ? niveis[i - 1].v : null;
    /* ⚠️ A DESCRIÇÃO VEM PRIMEIRO (Fábio, 15/10/2026): o hint existe para dizer
       o que é o degrau, e só depois quanta gente chegou nele. */
    const dica = esc(
      (n.d ? n.d.charAt(0).toUpperCase() + n.d.slice(1) + '.\n\n' : '') +
      n.l + ': ' + num(n.v) + ' — ' + pct(n.v, topo) + ' dos ' +
      num(topo) + ' avaliados' +
      (ant ? ', ' + pct(n.v, ant) + ' de quem chegou ao nível acima' : '') + '.');
    return `<div class="fn n${i}${curto ? ' curto' : ''}${n.v ? '' : ' vzero'}">
      <div class="fnr" title="${dica}"><b>${esc(n.l)}</b></div>
      <div class="fnb"><i style="width:${larg.toFixed(2)}%"
        title="${dica}"><span>${num(n.v)}</span></i></div>
      <div class="fnp">${i ? pct(n.v, ant) : '100%'}</div>
    </div>`;
  }).join('');
}

/* `sfx` existe porque o mesmo funil aparece em DUAS subabas desde 06/10/2026
   (Rampa e Vagas) e id repetido no DOM faz o `$()` achar sempre o primeiro: a
   segunda cópia ficaria em branco, sem erro nenhum. O sufixo é só do id — os
   números são os mesmos, calculados uma vez por chamada a partir do mesmo `m`. */
function funilRampa(m, sfx) {
  const q = s => $('#drh-' + s + (sfx || ''));
  const niveis = funilNiveis(m.candsOf);
  const tot = niveis[0].v || 1, contr = niveis[niveis.length - 1].v;
  if (!q('gFunil')) return;
  q('nFunil').textContent = num(tot) + ' candidatos → ' + num(contr) + ' contratações';
  q('gFunil').innerHTML = funilHTML(niveis, false);

  /* conversão sobre o que já encerrou: contratado ou fora. Quem segue em
     processo, on hold ou aceito ainda não decidiu e fica fora do denominador. */
  const av = m.candsOf.filter(AVALIADO);
  const fora = av.filter(c => ['Out', 'Declínio', 'Movido'].includes(c.desfecho)).length;
  const decid = contr + fora, andando = av.length - decid;
  const conv = decid ? contr / decid * 100 : null;
  /* um número por cartão: a média é o que se pede, e mediana/mínimo/máximo vão
     para o tooltip — dois números concorrendo no mesmo cartão confundem. */
  const md = media(m.dias), med = mediana(m.dias), ds = m.dias;
  const dicaPrazo = ds.length
    ? 'Quanto tempo o DRH leva para preencher uma vaga: da abertura dela na Gupy ' +
      'até a entrada do candidato.\n\n' +
      'Média de ' + md + ' dias em ' + num(ds.length) + ' vagas fechadas que têm as duas datas.\n' +
      'Mediana: ' + med + ' d · mais rápida: ' + Math.min(...ds) + ' d · mais lenta: ' + Math.max(...ds) + ' d.\n' +
      'A média fica acima da mediana porque poucas vagas muito longas puxam o total.'
    : 'Quanto tempo o DRH leva para preencher uma vaga, da abertura na Gupy à ' +
      'entrada do candidato.\n\nNenhuma vaga fechada do filtro atual tem as duas ' +
      'datas, então não há média a calcular.';
  q('kFunil').innerHTML = [
    {n: conv == null ? '—' : conv.toFixed(1).replace('.', ',') + '%', l: 'Taxa de conversão',
     d: 'contratados ÷ processos encerrados · ' + num(contr) + ' de ' + num(decid), c: 'f',
     t: 'De cada cem candidatos cujo processo já teve desfecho, quantos acabaram '
        + 'contratados.\n\n'
        + num(contr) + ' contratados em ' + num(decid) + ' candidatos com o processo já encerrado.\n'
        + num(andando) + ' seguem em processo, on hold ou aceitos — ainda não têm '
        + 'desfecho, então ficam fora da conta.'},
    {n: md == null ? '—' : md + ' d', l: 'Tempo médio de fechamento',
     d: 'da abertura da vaga na Gupy ao IN · ' + num(ds.length) + ' vagas', c: 'o', t: dicaPrazo},
  ].map(k => `<div class="kpi ${k.c}" title="${esc(k.t)}"><div class="n">${k.n}</div>` +
             `<div class="l">${k.l}</div><div class="d">${k.d}</div></div>`).join('');
}

/* ═══════════════════════════════════════ OS CARTÕES DE VAGAS
   ⚠️ UM JOGO SÓ, para as subabas Rampa e Vagas (Fábio, 06/10/2026). Ele pediu os
   cartões da Rampa também no alto de Vagas, com renomeações — e duas listas com
   os mesmos números sob nomes diferentes ("Sendo trabalhadas" de um lado, "Em
   processo" do outro) é precisamente o que a regra 4 existe para impedir: quem
   abre as duas telas conclui que medem coisas diferentes. Por isso a definição é
   única e as duas subabas a imprimem.

   O que mudou: "Sendo trabalhadas" virou **Em processo** e absorveu no subtítulo
   os cartões "Vagas abertas" e "Antecipações", que saíram; "Fechadas" virou
   **Contratações**; "Encerradas" saiu (o número continua no subtítulo do total,
   senão as parcelas deixariam de fechar).

   ⚠️ As parcelas precisam FECHAR entre si, e já não fechavam: o primeiro cartão
   contava só as requisições da Gupy (`of`), outro somava as antecipadas, e o
   leitor via "22 vagas" seguido de "26 abertas". O total inclui as antecipadas —
   necessidade acordada com o cliente, ainda sem requisição — e a conta fica à
   vista: total = em processo + contratações + encerradas.

   Desde 25/09/2026 quem diz se a vaga está viva é a COR da coluna Rampa, não o
   Status Gupy: branca = sendo trabalhada. O cartão que lidera é esse — é o
   número que a gestão pede —, e abertas e antecipações são a repartição dele
   pela Requisição. O que não está branco é contratação (alguém entrou) ou
   encerrada (saiu do radar sem ninguém). */
/* o valor da coluna Funil que significa "quase fechando". Mora numa constante
   porque é o único texto de classificação do DRH que este arquivo compara: se
   eles trocarem a grafia, muda-se aqui e no gerador, e os dois gritam. */
const CARA_GOL = 'Prováveis Fechamentos';
const naCaraDoGol = m => ({
  dentro: m.abertas.filter(v => v.funil === CARA_GOL).length,
  fora: m.fech.concat(m.enc).filter(v => v.funil === CARA_GOL).length,
});

/* ⚠️ DESATIVADA no mesmo dia em que nasceu (25/11/2026): "Candidatos em
   pipeline" juntava "Tempo médio de fechamento" e "Currículos/contratação"
   numa célula só da grade, e o Fábio pediu para eliminar. Fica no arquivo
   pela convenção de sempre — código desativado existe para voltar —, mas os
   dois cartões originais não voltaram no lugar dela: ninguém chama nenhum
   dos dois hoje. */
function cardPipelineDesativada(mdFech, m) {
  const tTempo = m.dias.length
    ? 'Quanto tempo o DRH leva para preencher uma vaga: da abertura dela na ' +
      'Gupy até a entrada do candidato.\n\n' +
      'Média de ' + mdFech + ' dias em ' + num(m.dias.length) + ' vagas fechadas ' +
      'que têm as duas datas.\nMediana: ' + mediana(m.dias) + ' d · mais rápida: ' +
      Math.min(...m.dias) + ' d · mais lenta: ' + Math.max(...m.dias) + ' d.\n' +
      'A média fica acima da mediana porque poucas vagas muito longas puxam o total.'
    : 'Quanto tempo o DRH leva para preencher uma vaga, da abertura na Gupy à ' +
      'entrada do candidato.\n\nNenhuma vaga fechada do filtro atual tem as ' +
      'duas datas, então não há média a calcular.';
  const tCurr = 'Quantos candidatos o DRH avalia, em média, para cada vaga que ' +
    'termina em contratação — é a medida do esforço de triagem por posição ' +
    'preenchida.\n\n' + num(m.candsOf.length) + ' candidatos avaliados ÷ ' +
    num(m.fech.length) + ' contratações.';
  const curr = m.fech.length ? (m.candsOf.length / m.fech.length).toFixed(1).replace('.', ',') : '—';
  /* ⚠️ EMPILHADAS, NÃO LADO A LADO (25/11/2026). A primeira versão punha as
     duas colunas uma do lado da outra, dividindo a célula ao meio — com
     ~100px por metade, "TEMPO MÉDIO DE FECHAMENTO" quebrava em duas linhas e
     o cartão ficava mais alto que os vizinhos, desalinhando a fileira
     inteira. Empilhada, cada linha usa a largura inteira do cartão. */
  return '<div class="kpi-pipe">' +
    '<div class="kpi-pipe-i" title="' + esc(tTempo) + '">' +
      '<div class="kpi-pipe-n o">' + (mdFech == null ? '—' : mdFech + ' d') + '</div>' +
      '<div class="kpi-pipe-txt"><div class="kpi-pipe-l">Tempo médio de fechamento</div>' +
      '<div class="kpi-pipe-d">' + num(m.dias.length) + ' vagas com as 2 datas</div></div>' +
    '</div>' +
    '<div class="kpi-pipe-i" title="' + esc(tCurr) + '">' +
      '<div class="kpi-pipe-n">' + curr + '</div>' +
      '<div class="kpi-pipe-txt"><div class="kpi-pipe-l">Currículos / contratação</div>' +
      '<div class="kpi-pipe-d">' + num(m.candsOf.length) + ' avaliados</div></div>' +
    '</div></div>';
}

function kpisVagas(m) {
  const trab = m.and.length + m.ant.length;
  const total = trab + m.fech.length + m.enc.length;
  const cara = naCaraDoGol(m);
  return [
    /* ⚠️ O SUBTÍTULO SAIU DE VEZ (Fábio, 08/10/2026). Primeiro ele trazia as
       parcelas — que os três cartões ao lado já mostram —, depois a definição do
       que a população é. As duas versões caíram: o cartão fica só com o número e
       o nome. A definição continua no `title`, para quem passar o mouse.
       ⚠️ `card:'todas'`, NÃO `card:''` (25/11/2026). Era `''`, e por isso
       "Vagas totais" e "nenhum cartão escolhido" eram o MESMO estado — não
       dava para a tabela de baixo saber se a pessoa clicou em "Vagas totais"
       de propósito ou se é só o estado inicial. `CARDS` não tem entrada
       'todas' (de propósito: cai no `!card` de `filtrar()`, que já é "sem
       recorte") — só precisava virar DISTINGUÍVEL de `''`, não mudar de
       efeito. Ver `tabelaAlarga` em `blocoAbertas`. */
    {n: num(total), l: 'Vagas totais', card: 'todas',
     t: 'Toda posição que passou pela rampa no ano, em qualquer situação: ainda '
        + 'sendo trabalhada, já preenchida ou encerrada sem ninguém.\n\n'
        + num(trab) + ' em processo · ' + num(m.fech.length) + ' contratações · '
        + num(m.enc.length) + ' encerradas.\n\n'
        + 'Na planilha: as linhas com Quant.=1 — cada uma é uma vaga, e as de baixo '
        + 'são os candidatos dela.',
     c: ''},
    {n: num(trab), l: 'Em processo', card: 'proc',
     d: pct(trab, total) + ' do total · ' + num(m.and.length) + ' abertas + ' +
        num(m.ant.length) + ' antecipações', c: 'a',
     t: 'As vagas que o DRH está trabalhando agora — ninguém contratado ainda, e '
        + 'a posição não foi encerrada.\n\n'
        + 'Dividem-se em dois casos: ' + num(m.and.length) + ' já com requisição '
        + 'aberta na Gupy e ' + num(m.ant.length) + ' antecipações, que são '
        + 'necessidades acordadas com o cliente antes de a requisição existir.'},
    /* ⚠️ "NA CARA DO GOL" É A COLUNA C DA PLANILHA, e nada além dela (Fábio,
       07/10/2026): as vagas que o DRH marca como `Prováveis Fechamentos` no
       Funil. Era o cartão que ficou hachurado esperando a fonte — e a tentação
       então era deduzir o número da etapa mais avançada do candidato ou de um
       desfecho "Aceito". Teria dado outro número, e teria sido uma
       classificação de negócio inventada por nós (regra 3).
       O denominador é "em processo", porque é de lá que sai quem está perto de
       fechar; marcada fora desse conjunto é dado velho, e o cartão diz quantas
       são em vez de somá-las calado. */
    /* o rótulo é o VALOR DA PLANILHA (Fábio, 08/10/2026): o cartão nasceu como
       "Na cara do gol" e passou a se chamar como o DRH chama na coluna Funil.
       Um nome só, dos dois lados, é uma pergunta a menos na reunião. */
    {n: num(cara.dentro), l: CARA_GOL, card: 'gol',
     d: pct(cara.dentro, trab) + ' das em processo' +
        (cara.fora ? ' · ' + num(cara.fora) + ' marcada' + (cara.fora === 1 ? '' : 's') +
         ' fora do processo' : ''), c: 'o',
     t: 'Candidatos em fase avançada do processo seletivo, com alta probabilidade '
        + 'de contratação: o DRH marca a vaga assim quando ela chega perto de fechar.\n\n'
        + 'Percentual sobre as vagas em processo, que é de onde sai quem está perto '
        + 'de fechar.'
        + (cara.fora ? '\n\n' + cara.fora + ' vaga(s) com essa marca já estão fechadas ou '
          + 'encerradas — ficam fora do número e provavelmente são marca que o DRH '
          + 'não limpou.' : '')
        + '\n\nNa planilha: coluna "Funil", valor "' + CARA_GOL + '".'},
    {n: num(m.fech.length), l: 'Contratações', card: 'fech',
     d: pct(m.fech.length, total) + ' do total', c: 'f',
     t: 'Vagas que terminaram com alguém contratado: há candidato com data de '
        + 'entrada (IN) registrada.\n\n'
        + 'É o ano inteiro, não só o horizonte das vagas abertas.'},
    /* ⚠️ "Candidatos em pipeline" (25/11/2026) — NÃO é o cartão mesclado de
       mais cedo (esse saiu, de propósito, e fica `cardPipelineDesativada`
       inerte). É um cartão novo: quantos candidatos estão listados na coluna
       "Candidato" (AB) das vagas que estão abertas AGORA — `m.abertas`, que é
       o mesmo `and.concat(ant)` de sempre.
       ⚠️ CONTA TODO MUNDO LISTADO, não só quem ainda está vivo no processo —
       foi o que o Fábio pediu ("contar os candidatos listados na coluna
       AB"), e filtrar por `vivos`/desfecho seria uma classificação a mais que
       ele não pediu (regra 3). Quem não tem nome na coluna (linha de vaga
       ainda sem candidato, desfecho "Sem candidato") não é candidato nenhum,
       e por isso `c.nome` tem de estar preenchido.
       Não é clicável: candidato não é vaga, não há o que recortar com ele. */
    {n: num(m.abertas.reduce((s, v) => s + v.cands.filter(c => c.nome).length, 0)),
     l: 'Candidatos em pipeline', c: '',
     t: 'Quantas pessoas estão na coluna "Candidato" das vagas abertas (em '
        + 'processo) agora — inclui todo mundo que já passou pela triagem '
        + 'dessas vagas, independente da etapa ou do desfecho.\n\n'
        + num(m.abertas.reduce((s, v) => s + v.cands.filter(c => c.nome).length, 0))
        + ' candidatos em ' + num(m.abertas.length) + ' vagas abertas.'},
  ];
}

/* ⚠️ O CARTÃO QUE FILTRA É UM <button>, não uma `div` com `onclick`: ele entra
   na ordem de tabulação, responde a Enter e a Espaço e se anuncia como botão
   para quem usa leitor de tela. Cartão sem recorte (`card` ausente) continua
   sendo `div` — fingir que é clicável e não filtrar nada é pior que não
   oferecer. */
const htmlKpis = ks => ks.map(k => {
  const t = k.t ? ' title="' + esc(k.t) + '"' : '';
  /* ⚠️ CARTÃO SEM SUBTÍTULO NÃO DESENHA A LINHA. Com `${k.d}` cru, o cartão
     "Vagas totais" passou a imprimir a palavra **undefined** no instante em que
     o subtítulo dele saiu (08/10/2026) — o template literal não distingue
     ausente de vazio. */
  const corpo = `<div class="n">${k.n}</div><div class="l">${k.l}</div>` +
    (k.d ? `<div class="d">${k.d}</div>` : '');
  if (k.card === undefined) return `<div class="kpi ${k.c}"${t}>${corpo}</div>`;
  const on = est.card === k.card;
  return `<button type="button" class="kpi clic ${k.c}${on ? ' sel' : ''}"` +
    ` data-card="${esc(k.card)}" aria-pressed="${on}"${t}>${corpo}</button>`;
}).join('');

/* delegado, como os demais: os cartões são refeitos a cada render */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button.kpi[data-card]');
  if (!b) return;
  const v = b.dataset.card;
  /* clicar no cartão já escolhido desliga o recorte — é o mesmo gesto para ir e
     para voltar, e evita a tela presa num filtro que ninguém lembra de ter
     ligado. "Vagas totais" (card vazio) sempre limpa. */
  est.card = (est.card === v || !v) ? '' : v;
  render();
});

/* ===================================================== VISÃO GERAL */
function renderGeral(vs, m) {
  $('#drh-kpis').innerHTML = htmlKpis(kpisVagas(m));

  funilRampa(m);

  // ---- contratações por mês (a partir de janeiro/2026)
  // Com uma recrutadora filtrada, as curvas contam só o que foi creditado a ela —
  // senão apareceriam vagas em que ela atuou mas quem fechou foi outra pessoa.
  const noCiclo = m.fech.filter(v => v.fechouEm && v.fechouEm.slice(0, 7) >= CORTE
    && (!est.rec || v.recFechou === est.rec));
  const porMes = {};
  noCiclo.forEach(v => { const k = v.fechouEm.slice(0, 7); porMes[k] = (porMes[k] || 0) + 1; });
  const chaves = Object.keys(porMes).sort();
  const maxM = Math.max(...Object.values(porMes), 1);
  const rotMes = k => { const [a, mm] = k.split('-');
    return `${MESES[+mm - 1].slice(0, 3)}<br><span style="color:var(--fraco)">${a.slice(2)}</span>`; };
  $('#drh-gMeses').innerHTML = chaves.map(k =>
    `<div class="col"><span class="q">${porMes[k]}</span><div class="b" style="height:${100 * porMes[k] / maxM}%"></div></div>`).join('')
    || '<div class="vazio">Nada no filtro atual.</div>';
  $('#drh-gMesesRot').innerHTML = chaves.map(k => `<div>${rotMes(k)}</div>`).join('');

  // ---- contratações por recrutadora, mês a mês (coluna S nas duas abas)
  const recsAtivas = ORDEM_REC.filter(r => noCiclo.some(v => v.recFechou === r));
  colunas('#drh-gRecMes', '#drh-gRecMesRot', chaves.map(k => ({
    rot: rotMes(k),
    segs: recsAtivas.map(r => { const v = noCiclo.filter(x => x.fechouEm.slice(0, 7) === k && x.recFechou === r).length;
      return {v, cor: CORREC[r], rot: r + ': ' + v + (v === 1 ? ' contratação' : ' contratações')}; }),
  })));
  $('#drh-nRecMes').textContent = num(noCiclo.length) + ' contratações';
  $('#drh-gRecMesLeg').innerHTML = recsAtivas.map(r => {
    const n = noCiclo.filter(v => v.recFechou === r).length;
    return `<span><i style="background:${CORREC[r]}"></i>${esc(r)} <b style="color:var(--tinta)">${n}</b></span>`;
  }).join('');

  // ---- abertas por cliente
  const ab = {};
  vs.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada').forEach(v => {
    ab[v.cli] = ab[v.cli] || {a: 0, x: 0};
    ab[v.cli][v.sit === 'Antecipada' ? 'x' : 'a']++;
  });
  barras('#drh-gAbertas', Object.entries(ab).sort((a, b) => (b[1].a + b[1].x) - (a[1].a + a[1].x)).map(([c, o]) => ({
    rot: c, segs: [{v: o.a, cls: 'andamento', rot: o.a + ' em andamento'}, {v: o.x, cls: 'ante', rot: o.x + ' antecipadas'}],
    val: (o.a + o.x) + (o.x ? ' (' + o.x + ' ant.)' : ''), acao: () => setFiltro('cli', c),
  })), {rot: '150px', val: '104px'});

  // ---- origem e fonte dos contratados
  const ins = m.cands.filter(c => c.desfecho === 'IN');
  const org = {}; ins.forEach(c => { const k = c.origem || 'Não informado'; org[k] = (org[k] || 0) + 1; });
  const ord = Object.entries(org).sort((a, b) => b[1] - a[1]);
  // 7 maiores nomeadas + o resto agrupado: acima disso as fatias viram fios indistinguíveis.
  const fatias = ord.slice(0, 7).map(([k, v], i) => ({rot: k, v, cor: PALETA[i]}));
  const resto = ord.slice(7).reduce((a, [, v]) => a + v, 0);
  if (resto) fatias.push({rot: 'Outras ' + (ord.length - 7) + ' origens', v: resto, cor: '#C4B9AC'});
  pizza('#drh-gOrigem', fatias, 'contratações');
  const fon = {Interno: 0, Externo: 0, 'Não informado': 0};
  ins.forEach(c => { fon[c.fonte === 'Interno' ? 'Interno' : c.fonte === 'Externo' ? 'Externo' : 'Não informado']++; });
  barras('#drh-gFonte', Object.entries(fon).map(([k, v]) => ({rot: k,
    segs: [{v, cls: k === 'Não informado' ? 'cancelada' : 'baixa'}], val: v + ' · ' + pct(v, ins.length)})),
    {rot: '200px', val: '96px'});

  renderContratacoes(m);
}

/* ═══ Contratações: quem entrou, em que modalidade ═════════════════════════
   Pedido do Fábio (02/10/2026), no fim da subaba Rampa. Os três primeiros
   cartões repartem as contratações do filtro pela MODALIDADE da vaga; o quarto
   é outra pergunta e tem outro denominador — ver abaixo.

   ⚠️ CONTRATAÇÃO É VAGA FECHADA, não candidato. Uma vaga pode ter vários
   candidatos com IN ao longo do processo (substituição que não vingou, por
   exemplo); contar candidatos infla o número. `m.fech` já é a lista de vagas
   com alguém contratado. */
const EFETIVACAO = 'Efetivação de Estagiário';
const APROVEITA_BOLSA = 'Aproveitamento de Bolsista';
/* ⚠️ A planilha tem OUTRAS origens que falam de estagiário ou bolsa, e elas se
   dividem em dois grupos que não podem ser contados juntos:

     ENTRADA no estágio — "Aproveitamento Estágio Elas no Orion" (14),
       "Aproveitamento Estágio de Verão" (7), "Aproveitamento Aprendiz" (1).
       Todas as 22 entraram como Estagiário Regular: é o oposto de efetivar.

     SAÍDA do estágio para outro vínculo — "Ex – Estagiário" (8) e
       "Aproveitamento de Bolsista" (11). Dessas, 10 entraram como CLT, e só
       essas são candidatas a efetivação sob outra definição.

   Nenhuma entra na conta: o rótulo que diz efetivação é um só, e agrupar os
   demais seria decidir no lugar do DRH (regra 3). O cartão imprime as 10, para
   a escolha não passar calada (regra 4).

   ⚠️ O ACENTO IMPORTA no filtro. `/estagi/` não casa com "Estágio" — era por
   isso que a conta anterior dava 19 e deixava de fora, sem dizer, justamente as
   22 linhas de entrada em estágio. O que separa os dois grupos não é a palavra,
   é a MODALIDADE com que a pessoa entrou. */
const ORIGEM_ESTAGIO = /est[áa]gi|bolsist/i;

/* ⚠️ A CONTA ESTÁ SEPARADA DO DESENHO porque ela tem DOIS lugares (02/10/2026).
   Aqui ela sai do filtro da subaba Rampa; na Visão geral do DRH, que não tem
   filtro, o `tpl_script2.js` chama esta mesma função com a base inteira. Dois
   cálculos de "contratação" escritos em arquivos diferentes divergem no dia em
   que um for corrigido e o outro não — e o painel passaria a mostrar dois totais
   de contratação sem nada acusar. Por isso ela é exportada em `RAMPA`. */
function contarContratacoes(fech) {
  const ehEstagio = v => /estag|está/i.test(v.mod || '');
  const ehClt = v => /^clt$/i.test((v.mod || '').trim());
  /* a origem mora no CANDIDATO contratado, não na vaga */
  const origemDe = v => ((v.cands || []).find(c => c.desfecho === 'IN') || {}).origem || '';
  const ehBolsista = v => /bolsist/i.test(v.mod || '');
  const clt = fech.filter(ehClt).length;
  const est = fech.filter(ehEstagio).length;
  const bol = fech.filter(ehBolsista).length;
  const efet = fech.filter(v => origemDe(v) === EFETIVACAO).length;
  /* ex-estagiário/bolsista que entrou COMO CLT — ver o comentário acima */
  const quaseEfet = fech.filter(v => { const o = origemDe(v);
    return o && o !== EFETIVACAO && ORIGEM_ESTAGIO.test(o) && ehClt(v); }).length;

  /* ⚠️ A EFETIVAÇÃO DE BOLSISTA TEM OUTRO DENOMINADOR, e não por capricho: a
     base de RH NÃO TEM BOLSISTAS. Nenhum cargo e nenhuma senioridade do quadro
     de pessoal menciona bolsa — os 562 são CLTs e estagiários. Então não existe
     o "estoque de bolsistas" que seria o espelho dos 90 estagiários.
     O que existe, e é fechado e conferível, é o conjunto dos APROVEITAMENTOS de
     bolsista: 11 contratações cuja origem é "Aproveitamento de Bolsista", das
     quais 5 entraram como CLT e 6 seguiram como bolsista. A taxa é essa — de
     cada aproveitamento, quantos viraram outro vínculo —, e o cartão diz isso.
     Inventar um denominador que a base não sustenta seria pior que não ter. */
  const bolApr = fech.filter(v => origemDe(v) === APROVEITA_BOLSA).length;
  const bolEfet = fech.filter(v => origemDe(v) === APROVEITA_BOLSA && ehClt(v)).length;
  /* ⚠️ OS DOIS CONJUNTOS NÃO SE CONTÊM, e é por isso que `bolApr` (11) pode ser
     maior que `bol` (8). `bol` conta por MODALIDADE — quem entrou COMO bolsista;
     `bolApr` conta por ORIGEM — quem VEIO de bolsa. A interseção é quem veio de
     bolsa e continuou bolsista. O painel imprime a conta inteira porque, sem
     ela, um denominador maior que o cartão de cima se lê como erro (regra 4). */
  const bolAmbos = fech.filter(v => origemDe(v) === APROVEITA_BOLSA && ehBolsista(v)).length;

  const totEst = (typeof RH !== 'undefined' && RH && RH.meta) ? RH.meta.estagiarios : null;
  return {tot: fech.length, clt: clt, est: est, bol: bol, efet: efet, quaseEfet: quaseEfet,
          bolApr: bolApr, bolEfet: bolEfet, bolAmbos: bolAmbos,
          totEst: totEst, resto: fech.length - clt - est - bol};
}

/* todas as contratações da base, sem filtro nenhum — é o que a Visão geral usa */
function fechadasTodas() { return VAGAS.filter(v => v.sit === 'Fechada'); }

function renderContratacoes(m) {
  const fech = m.fech;
  const C = contarContratacoes(fech);
  const clt = C.clt, est = C.est, efet = C.efet, quaseEfet = C.quaseEfet;

  /* ⚠️ O DENOMINADOR DO 4º CARTÃO É OUTRO, e por isso ele diz qual é.
     Os três primeiros são % das contratações; a taxa de efetivação é sobre o
     total de estagiários do QUADRO DE PESSOAL (base de RH). É um fluxo (quem foi
     efetivado no período) sobre um estoque (quantos estagiários há hoje), e a
     escolha é do Fábio, com o motivo dele (02/10/2026): o estágio dura DOIS
     ANOS na quase totalidade dos casos, então quem é contratado no ano vigente
     não é efetivado no mesmo ano. Fechar a coorte nos 81 estagiários
     contratados neste filtro mediria uma turma que ainda nem podia ser
     efetivada — o estoque é o denominador que responde à pergunta. */
  const totEst = C.totEst;

  /* ⚠️ A NOTA DE RODAPÉ VIROU TOOLTIP (Fábio, 03/10/2026) — eram 610 caracteres
     embaixo de quatro cartões, num painel que ele lê em reunião. O conteúdo não
     sumiu: quem estranhar o número acha a conta no `title`, que é o que a regra
     4 pede. O mesmo foi feito na Visão geral. */
  const kpis = [
    {n: num(fech.length), l: 'Total de contratações',
     d: 'vagas fechadas no filtro', c: 'f',
     t: C.bol ? C.bol + ' contratações foram de bolsista, que não é CLT nem estágio — '
                + 'por isso os dois cartões do meio não somam o total.' : ''},
    {n: num(clt), l: 'CLTs contratados',
     d: pct(clt, fech.length) + ' das contratações', c: ''},
    {n: num(est), l: 'Estagiários contratados',
     d: pct(est, fech.length) + ' das contratações', c: ''},
    {n: num(efet), l: 'Estagiários efetivados',
     d: totEst ? pct(efet, totEst) + ' dos ' + num(totEst) + ' estagiários do quadro'
               : 'base de RH não carregada', c: 'a',
     t: 'Estagiários da casa que, ao fim do estágio, foram contratados como CLT.\n\n'
        + 'A taxa é sobre o ESTOQUE de estagiários do quadro, não sobre quem entrou no período: '
        + 'o estágio dura dois anos, então quem entra num ano não é efetivado nesse mesmo ano.'
        + (quaseEfet ? '\n\nOutras ' + quaseEfet + ' contratações vieram de origem que cita '
          + 'estágio ou bolsa e entraram como CLT; não entram, porque o rótulo de efetivação é '
          + 'um só e agrupar os demais seria decidir pelo DRH.' : '')
        + '\n\nNa planilha: origem "' + EFETIVACAO + '".'},
  ];
  $('#drh-kContrat').innerHTML = kpis.map(k =>
    `<div class="kpi ${k.c}"${k.t ? ` title="${esc(k.t)}"` : ''}><div class="n">${k.n}</div><div class="l">${k.l}</div>` +
    `<div class="d">${k.d}</div></div>`).join('');

  /* a repartição por modalidade, em números e não em frase: é o que a nota de
     610 caracteres vinha dizer, e cabe numa linha */
  const partes = [];
  if (C.bol) partes.push(`<b>${C.bol}</b> bolsista${C.bol === 1 ? '' : 's'}`);
  if (C.resto) partes.push(`<b>${C.resto}</b> de outra modalidade`);
  $('#drh-nContrat').innerHTML = partes.length
    ? `Fora CLT e estágio: ${partes.join(' · ')}.`
    : 'CLT, estágio e bolsa somam o total.';
}

/* ===================================================== CLIENTES */
function renderClientes(vs, m) {
  const porCli = {};
  vs.forEach(v => {
    /* três situações desde 25/09/2026: suspensa, encerrada e cancelada saíram
       junto com a leitura pelo Status Gupy. Segmento que não existe mais não
       fica no gráfico valendo zero — vira faixa invisível com legenda morta. */
    porCli[v.cli] = porCli[v.cli] || {tot: 0, 'Fechada': 0, 'Em andamento': 0, 'Antecipada': 0};
    porCli[v.cli][v.sit]++; porCli[v.cli].tot++;
  });
  const ord = Object.entries(porCli).sort((a, b) => b[1].tot - a[1].tot);
  $('#drh-nCli').textContent = ord.length + ' clientes';
  barras('#drh-gClientes', ord.map(([c, o]) => ({
    rot: c, acao: () => setFiltro('cli', c),
    segs: [{v: o['Fechada'], cls: 'fechada', rot: o['Fechada'] + ' fechadas'},
           {v: o['Em andamento'], cls: 'andamento', rot: o['Em andamento'] + ' abertas'},
           {v: o['Antecipada'], cls: 'ante', rot: o['Antecipada'] + ' antecipações'}],
    val: plural(o.tot, 'vaga'),
  })), {rot: '178px', val: '82px'});

  const agrupa = (campo, alvo, rot) => {
    const g = {};
    vs.forEach(v => { const k = v[campo] || '—'; g[k] = g[k] || {f: 0, o: 0};
      g[k][v.sit === 'Fechada' ? 'f' : 'o']++; });
    barras(alvo, Object.entries(g).sort((a, b) => (b[1].f + b[1].o) - (a[1].f + a[1].o)).slice(0, 12)
      .map(([k, o]) => ({rot: k, titulo: k,
        segs: [{v: o.f, cls: 'fechada', rot: o.f + ' fechadas'}, {v: o.o, cls: 'cancelada', rot: o.o + ' demais'}],
        val: plural(o.f + o.o, 'vaga')})), {rot: rot || '150px', val: '82px'});
  };
  agrupa('dep', '#drh-gDep');
  agrupa('sen', '#drh-gSen');
  agrupa('mod', '#drh-gMod', '178px');

  // complexidade + esforço
  const g = {};
  vs.filter(v => v.cx).forEach(v => { g[v.cx] = g[v.cx] || {n: 0, cands: 0, dias: []};
    g[v.cx].n++; g[v.cx].cands += v.cands.length; if (v.dias != null) g[v.cx].dias.push(v.dias); });
  barras('#drh-gCx', ['Baixa', 'Média', 'Alta'].filter(k => g[k]).map(k => ({
    rot: k, segs: [{v: g[k].n, cls: CLSC[k]}],
    val: plural(g[k].n, 'vaga'),
    titulo: (g[k].cands / g[k].n).toFixed(1) + ' currículos por vaga',
  })), {rot: '90px', val: '82px'});
  $('#drh-cxNota').innerHTML = ['Baixa', 'Média', 'Alta'].filter(k => g[k]).map(k =>
    `<b>${k}</b>: ${(g[k].cands / g[k].n).toFixed(1).replace('.', ',')} currículos por vaga` +
    (mediana(g[k].dias) != null ? ` · ${mediana(g[k].dias)} d de mediana` : '')).join(' &nbsp;·&nbsp; ');
}

/* ===================================================== RECRUTADORAS */
function renderRecs(vs, m) {
  const R = {};
  const pega = k => (R[k] = R[k] || {fech: 0, peso: 0, cx: {Baixa: 0, 'Média': 0, Alta: 0},
    dias: [], vagas: new Set(), vivos: 0});
  m.fech.forEach(v => { const k = v.recFechou || '(sem recrutadora)'; const o = pega(k);
    o.fech++; o.peso += v.peso; if (v.cx) o.cx[v.cx]++; if (v.dias != null) o.dias.push(v.dias); });
  vs.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada').forEach(v => {
    v.cands.filter(c => VIVO(c.desfecho)).forEach(c => {
      const o = pega(c.rec || '(sem recrutadora)'); o.vagas.add(v.req); o.vivos++; });
  });
  const chave = est.pond ? 'peso' : 'fech';
  const ord = Object.entries(R).sort((a, b) => b[1][chave] - a[1][chave] || b[1].fech - a[1].fech);
  $('#drh-nRec').textContent = ord.length + ' recrutadoras';

  const tot = {fech: 0, peso: 0, Baixa: 0, 'Média': 0, Alta: 0, vivos: 0};
  ord.forEach(([, o]) => { tot.fech += o.fech; tot.peso += o.peso; tot.vivos += o.vivos;
    ['Baixa', 'Média', 'Alta'].forEach(c => tot[c] += o.cx[c]); });
  const vagasVivas = vs.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada').length;
  const maxCx = Math.max(...ord.map(([, o]) => o.fech), 1);

  $('#drh-tRecs').innerHTML =
    `<thead><tr><th>Recrutadora</th><th class="n">${est.pond ? 'Pontos' : 'Fechadas no ano'}</th>
      <th style="width:190px">Complexidade das fechadas</th><th class="n">Mediana</th>
      <th class="n">Vagas hoje</th><th class="n">Candidatos vivos</th></tr></thead><tbody>` +
    ord.map(([k, o]) => {
      const t = o.fech || 1;
      return `<tr><td class="vg">${esc(k)}</td>
        <td class="n">${o.fech ? `<b>${est.pond ? o.peso : o.fech}</b>${est.pond ? ` <span class="sm">(${o.fech})</span>` : ''}` : '—'}</td>
        <td>${o.fech ? `<div class="barra" style="width:${Math.max(14, 100 * o.fech / maxCx)}%">
            <i class="c-baixa" style="width:${100 * o.cx.Baixa / t}%" title="${o.cx.Baixa} baixa"></i>
            <i class="c-media" style="width:${100 * o.cx['Média'] / t}%" title="${o.cx['Média']} média"></i>
            <i class="c-alta" style="width:${100 * o.cx.Alta / t}%" title="${o.cx.Alta} alta"></i></div>
          <span class="sm">${o.cx.Baixa} B · ${o.cx['Média']} M · ${o.cx.Alta} A</span>`
          : '<span class="sm">sem fechamento no período</span>'}</td>
        <td class="n">${mediana(o.dias) != null ? mediana(o.dias) + ' d' : '—'}</td>
        <td class="n">${o.vagas.size || '—'}</td><td class="n">${o.vivos || '—'}</td></tr>`;
    }).join('') +
    `<tr class="tot"><td>Total</td><td class="n">${est.pond ? tot.peso : tot.fech}</td>
      <td><span class="sm">${tot.Baixa} B · ${tot['Média']} M · ${tot.Alta} A</span></td>
      <td class="n">${mediana(m.dias) != null ? mediana(m.dias) + ' d' : '—'}</td>
      <td class="n">${vagasVivas}</td><td class="n">${tot.vivos}</td></tr></tbody>`;
  $('#drh-legRec').innerHTML = '<span style="color:var(--fraco)">O total de vagas hoje é ' + vagasVivas +
    ', não a soma da coluna: uma vaga com candidatos de duas recrutadoras conta nas duas.</span>';

  const comCarga = ord.filter(([, o]) => o.vagas.size)
    .sort((a, b) => b[1].vagas.size - a[1].vagas.size || b[1].vivos - a[1].vivos);
  colunas('#drh-gCarga', '#drh-gCargaRot', comCarga.map(([k, o]) => ({
    rot: `<b>${esc(k)}</b>${o.vagas.size} / ${o.vivos}`,
    total: o.vagas.size,
    segs: [{v: o.vagas.size, cor: 'var(--laranja)', rot: o.vagas.size + ' vagas abertas'},
           {v: o.vivos, cor: 'var(--andamento)', rot: o.vivos + ' candidatos em processo'}],
  })), {lado: true, rotuloTotal: false});

  const maxT = Math.max(...ord.map(([, o]) => mediana(o.dias) || 0), 1);
  barras('#drh-gTempo', ord.filter(([, o]) => o.dias.length).map(([k, o]) => ({
    rot: k, segs: [{v: mediana(o.dias), cls: 'media'}],
    val: mediana(o.dias) + ' d <span class="sm">(' + media(o.dias) + ')</span>',
    titulo: 'mediana ' + mediana(o.dias) + ' d · média ' + media(o.dias) + ' d · ' + o.dias.length + ' vagas'})),
    {rot: '132px', val: '92px', max: maxT});
}

/* ===================================================== VAGAS */
/* ordem semântica das colunas categóricas: ordenar "Situação" ou "Complexidade"
   em ordem alfabética não diz nada — o que interessa é alta > média > baixa e
   o que ainda está de pé antes do que já encerrou. */
const R_SIT = {'Em andamento':0, 'Antecipada':1, 'Fechada':2, 'Encerrada':3};
const R_CX  = {'Baixa':0, 'Média':1, 'Alta':2};
const recDe = v => v.recFechou || (v.cands.find(c => VIVO(c.desfecho)) || {}).rec || v.resp || '';

/* cada coluna declara o valor que ordena, o tipo e a direção do primeiro clique.
   `desc:true` = o primeiro clique traz o extremo alto primeiro (Alta, mais
   currículos, mais dias), que é o que se procura ao clicar nessas colunas. */
/* ⚠️ "AUMENTO DE QUADRO × APROVEITAMENTO INTERNO" NÃO É UMA COLUNA DA PLANILHA.
   O Fábio pediu, na vaga, se ela é contratação externa ou será preenchida com
   gente de casa (06/10/2026). O que a rampa carrega é outra coisa, e são duas:
     · `Motivo da Contratação`, na VAGA — Aumento de Quadro, Substituição ou
       Contratação Temporária. "Aumento de Quadro" é o motivo da posição existir,
       não diz por onde ela será preenchida: uma vaga de aumento de quadro pode
       muito bem ser ocupada por alguém de dentro.
     · `Fonte de Captação`, no CANDIDATO — Externo ou Interno. Diz o que
       aconteceu com quem se candidatou, não o que foi planejado para a vaga.
   A coluna "Origem" imprime as duas, cada uma com o nome do que é, e NÃO deriva
   uma terceira classificação por cima delas (regra 3): quem define isso é o DRH.
   Quando eles criarem a coluna, ela entra aqui e a segunda linha some. */
/* devolve {r, t}: `r` é o rótulo curto que cabe numa linha da tabela, `t` o
   detalhe com a contagem, que vai para o tooltip — uma vaga com 4 externos e 1
   interno quebrava a célula em três linhas e esticava a tabela inteira. */
/* ⚠️ DESATIVADA em 08/10/2026, não apagada: a coluna "Origem" da tabela de
   todas as vagas, que era a única a chamar isto, virou a "Fonte de Captação" da
   própria VAGA. Esta aqui lê a dos CANDIDATOS — outra pergunta, que pode voltar
   a ser pedida; o nome diz que ninguém a chama. */
const captDeDesativado = v => {
  const f = {};
  v.cands.forEach(c => { if (c.fonte && c.fonte !== 'N/A') f[c.fonte] = (f[c.fonte] || 0) + 1; });
  const ks = Object.keys(f).sort((a, b) => f[b] - f[a]);
  if (!ks.length) return null;
  return {
    r: ks.join(' e '),
    t: 'Fonte de Captação dos candidatos: ' + ks.map(k => k + ' ' + f[k]).join(' · '),
  };
};

/* ⚠️ CADA COLUNA SABE DESENHAR A PRÓPRIA CÉLULA (`c`), desde 22/10/2026. Antes
   o `<td>` de cada uma estava escrito à mão dentro do `renderVagas`, na ordem
   do array — e isso só funcionava enquanto houvesse UMA tabela. "Vagas
   críticas" usa o mesmo formato sem a coluna Complexidade, e com os `<td>`
   soltos tirar uma coluna do cabeçalho deslocaria todas as células seguintes:
   a Recrutadora apareceria sob "Situação" e ninguém veria erro nenhum. */
const COLS_V = [
  {k:'vaga', r:'Vaga',         v:x => (x.vaga || '').toLowerCase(), t:'txt',
   c:v => `<span class="vg">${esc(v.vaga || '—')}</span><br><span class="sm">${esc(v.req)}${v.sen ? ' · ' + esc(v.sen) : ''}</span>`},
  {k:'cli',  r:'Cliente',      v:x => (x.cli  || '').toLowerCase(), t:'txt',
   c:v => `${esc(v.cli)}<br><span class="sm">${esc(v.dep)}</span>`},
  {k:'proj', r:'Projeto',      v:x => (x.proj || '').toLowerCase(), t:'txt',
   cl:'proj', c:v => v.proj ? esc(v.proj) : '<span class="sm">—</span>'},
  /* ⚠️ "ORIGEM" VIROU "FONTE DE CAPTAÇÃO" (Fábio, 08/10/2026), e trocou de
     coluna junto: era o `Motivo da Contratação` da vaga com a captação dos
     CANDIDATOS embaixo, e passou a ser a coluna **X da própria vaga** — a mesma
     que alimenta os minis de interno/externo das vagas planejadas. O motivo da
     contratação não sumiu da tela: continua na ficha da vaga, em "Motivo".
     Vaga sem a coluna preenchida sai como "—", nunca empurrada para um dos dois
     lados (regra 3). */
  {k:'org',  r:'Fonte de Captação', v:x => (x.fonte || '').toLowerCase(), t:'txt',
   cl:'org', c:v => v.fonte ? esc(v.fonte) : '<span class="sm">—</span>',
   h:'Se a vaga será preenchida com alguém de casa (interno) ou com alguém vindo ' +
     'do mercado (externo).\nO motivo de a posição existir — aumento de quadro, ' +
     'substituição, contratação temporária — está na ficha da vaga, em "Motivo".'},
  {k:'sit',  r:'Situação',     v:x => R_SIT[x.sit], t:'num',
   c:v => `<span class="pill p-${CLS[v.sit]}">${SIT_CURTO[v.sit] || v.sit}</span>`,
   h:'Em que pé está a vaga: sendo trabalhada (em andamento ou antecipada), ' +
     'fechada com alguém contratado, ou encerrada sem ninguém.'},
  /* ⚠️ O HINT PRECISOU SEPARAR AS DUAS COLUNAS VIZINHAS quando "Vagas críticas"
     entrou na tela (22/10/2026): uma tabela com esse nome e uma coluna de
     pastilhas "Alta" que NÃO é a criticidade é a confusão mais fácil de fazer
     ali. E elas de fato divergem — 21 vagas de criticidade Baixa têm
     complexidade Alta, e 2 das 18 críticas têm complexidade Baixa ou Média. */
  {k:'cx',   r:'Complexidade', v:x => R_CX[x.cx],   t:'num', desc:true,
   c:v => v.cx ? `<span class="pill p-${CLSC[v.cx]}">${v.cx}</span>` : '<span class="sm">—</span>',
   h:'O quanto o DRH considera difícil preencher esta posição — quanto mais ' +
     'alta, mais raro o perfil no mercado.\n⚠️ Não é a CRITICIDADE (coluna Q), ' +
     'que é o quanto dói não preencher a posição.'},
  {k:'rec',  r:'Recrutadora',  v:x => recDe(x).toLowerCase(), t:'txt',
   c:v => esc(recDe(v) || '—'),
   h:'Quem do DRH conduz o processo desta vaga.'},
  /* a coluna "Currículos" saiu a pedido do Fábio (08/10/2026). O número segue
     na ficha da vaga ("Currículos avaliados") e no cartão do topo. */
  {k:'dias', r:'Dias',         v:x => x.dias, t:'num', desc:true, n:true,
   cl:'n', c:v => v.dias != null ? v.dias : '—',
   h:'Quanto a vaga levou para ser preenchida: da abertura na Gupy até a entrada ' +
     'do candidato. Só existe para vaga fechada.'},
];

/* ⚠️ A TABELA DE "VAGAS CRÍTICAS" NÃO LEVA A COLUNA COMPLEXIDADE (Fábio,
   22/10/2026): "o leitor pode confundir complexidade com crítica, e se tivermos
   que ficar dando explicações, então o dashboard não está alcançando seu
   objetivo". A régua que fica, e que vale para o painel inteiro: **quando a
   saída para um mal-entendido é um texto explicando, o certo é tirar o que
   confunde** — o hint existe para aprofundar, não para desfazer um tropeço que
   o próprio desenho causou. Ali as duas pastilhas "Alta" eram de colunas
   diferentes, e nenhuma explicação deixa isso evidente de relance. */
const COLS_CRIT = COLS_V.filter(c => c.k !== 'cx');

function ordenarVagas(lista) {
  const c = COLS_V.find(x => x.k === est.ordC) || COLS_V[2];
  const d = est.ordD;
  /* desempate estável: o mais recente primeiro, como era antes de a tabela
     ganhar ordenação por coluna */
  const rec = x => x.fechouEm || x.receb || '';
  return [...lista].sort((x, y) => {
    const a = c.v(x), b = c.v(y);
    const va = a == null || a === '' , vb = b == null || b === '';
    if (va && vb) return rec(y).localeCompare(rec(x));
    if (va) return 1;                    // vazio sempre no fim, nas duas direções
    if (vb) return -1;
    const cmp = c.t === 'txt' ? String(a).localeCompare(String(b), 'pt-BR') : a - b;
    return cmp ? cmp * d : rec(y).localeCompare(rec(x));
  });
}

/* ⚠️ AS LINHAS DA TABELA DE VAGAS SAEM DAQUI, e não de dentro do `renderVagas`,
   desde que "Vagas críticas" passou a usar o mesmo formato (22/10/2026). Duas
   cópias do mesmo `<tr>` divergiriam no dia da primeira coluna nova — e o
   pedido era literalmente "no mesmo formato da tabela Todas as vagas", que é
   uma promessa que só se cumpre se houver um desenho só.
   ⚠️ O `data-req` é o que liga a linha à ficha; quem liga o clique é quem
   monta a tabela, porque os dois blocos vivem em nós diferentes. */
function linhasVagas(lista, cols, grupo) {
  const cs = cols || COLS_V;
  let ant = null;
  return lista.map(v => {
    /* ⚠️ A MARCA DE GRUPO É UM FIO, não uma linha de cabeçalho. Com a coluna
       Cliente na tabela, um `<tr>` repetindo o nome do cliente diria duas vezes
       a mesma coisa em cada bloco; o fio separa os grupos sem repetir nada e
       sem inventar uma linha que não é vaga nenhuma — e, de quebra, não entra
       no caminho do clique que abre a ficha. */
    const g = grupo ? grupo(v) : null;
    const novo = g != null && g !== ant;
    ant = g;
    return '<tr class="clic' + (novo && lista[0] !== v ? ' gi' : '') +
      '" data-req="' + esc(v.req) + '">' +
      cs.map(c => '<td' + (c.cl ? ' class="' + c.cl + '"' : '') + '>' +
        c.c(v) + '</td>').join('') + '</tr>';
  }).join('');
}

/* ═══ Vagas abertas: por cliente e ao longo do tempo ════════════════════════
   ⚠️ ESTE BLOCO MORA AQUI, E NÃO NO tpl_script2.js, POR CAUSA DO FILTRO. Ele
   aparece em duas telas — na Visão geral (sem filtro) e na subaba Vagas — e na
   segunda tem de responder aos seletores de cliente, situação, recrutadora e
   companhia (Fábio, 04/10/2026: "quando eu filtrar por empresa, as linhas das
   outras empresas somem"). Quem já tem o estado do filtro e redesenha a cada
   mudança é este módulo; o painel hospedeiro não tem como saber que o filtro
   mexeu. Então a função recebe a LISTA de vagas e o chamador decide se ela vem
   filtrada ou inteira.

   As classes do markup (`sec-title`, `card`, `vagas-tbl`, `tempo-tbl`…) são do
   CSS do painel, escopado em #pane-drh — o mesmo container onde este módulo
   desenha. Por isso funcionam dos dois lados sem duplicar folha de estilo. */
const VZR = '<span class="cel-vazia">—</span>';
const MES_CURTO_R = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const famVagaR = m => /bolsista/i.test(m) ? 'bol' : /estag|está/i.test(m) ? 'est' : 'clt';

function rotuloMesR(k) {
  if (k === '—') return 'Sem previsão';
  const p = k.split('-');
  return MES_CURTO_R[(+p[1]) - 1] + '/' + p[0].slice(2);
}
function chaveMesR(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

/* ═══════════════════════════════════════ A CURVA MENSAL
   Três séries sobre a mesma régua de meses, no formato da curva do SG&A:

   | série | de onde | o que é |
   |---|---|---|
   | Planejado | coluna A, `v.plan` | o mês orçado |
   | Outlook (YTD+YTG) | coluna B, `v.mesOut` | quando o DRH espera HOJE que feche |
   | Realizado | `v.fechouEm` | o mês em que de fato fechou |

   ⚠️ A JANELA É A UNIÃO DOS MESES DE A E B, não a de `fechouEm`. Vagas fechadas
   existem desde dez/2025, e esticar o eixo até lá deixaria dez meses com
   planejado zero — um gráfico que começa com duas linhas no chão e sugere que
   não se planejou nada. O que estas três séries comparam é o horizonte do
   orçamento; o realizado fora dele é assunto do bloco "Contratações mês a mês",
   que existe na subaba Rampa. */
function serieMensal(base) {
  const mes = s => (s || '').slice(0, 7);
  /* ⚠️ A JANELA É O ANO INTEIRO (Fábio, 08/10/2026), não só os meses em que há
     plano. Começando em out/26 o gráfico dava a impressão de que o ano começou
     ali; com jan…dez à vista, um mês planejado e não entregue aparece como
     buraco em vez de não existir. O ano sai do CALENDÁRIO e a janela se estica
     para cobrir qualquer mês de plano ou outlook fora dele — dez/26 planejado
     em 2027 não pode cair para fora do eixo. */
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const kHoje = chaveMesR(hoje);
  const vistos = {};
  for (let i = 0; i < 12; i++) vistos[ano + '-' + String(i + 1).padStart(2, '0')] = 1;
  base.forEach(v => {
    if (v.plan) vistos[mes(v.plan)] = 1;
    if (v.mesOut) vistos[mes(v.mesOut)] = 1;
    if (v.sit === 'Fechada' && v.fechouEm) vistos[mes(v.fechouEm)] = 1;
  });
  const meses = Object.keys(vistos).filter(Boolean).sort();
  const conta = f => meses.map(m => base.filter(v => f(v) === m).length);

  const real = conta(v => v.sit === 'Fechada' ? mes(v.fechouEm) : '');
  const out = conta(v => mes(v.mesOut));
  /* ⚠️ REALIZADO E OUTLOOK SÃO UMA LINHA SÓ (Fábio, 08/10/2026): até o mês
     vigente vale o que de fato fechou; de novembro em diante, o que o DRH
     espera. Duas linhas sobrepostas no passado — uma delas sempre igual à
     outra — faziam o gráfico parecer ter um erro de leitura.
     E a vaga de novembro que fechou em outubro entra em OUTUBRO: o realizado é
     pelo `fechouEm`, nunca pelo mês que estava previsto. Por isso o outlook do
     futuro não pode somar o que já fechou — seria contar a mesma vaga duas
     vezes, uma em cada ponta da linha. */
  const iHoje = meses.indexOf(kHoje);
  const fechadoAte = meses.map((m, i) => (iHoje < 0 || i <= iHoje) ? real[i] : null);
  const esperado = meses.map((m, i) => {
    if (iHoje >= 0 && i < iHoje) return null;
    if (i === iHoje) return real[i];          // o ponto em que as duas se encontram
    return base.filter(v => mes(v.mesOut) === m && v.sit !== 'Fechada').length;
  });
  return {
    meses: meses,
    plan: conta(v => mes(v.plan)),
    real: fechadoAte,
    out: esperado,
    outBruto: out,
    iHoje: iHoje,
    /* ⚠️ sem a coluna B o outlook sai todo zerado, e uma linha no chão se lê
       como "o DRH não espera fechar nada" em vez de "o dado não chegou".
       Quem desenha confere isto antes de traçar a linha. */
    temOut: base.some(v => v.mesOut),
  };
}

/* ═══════════════════════════════════════ A ANÁLISE POR CLIENTE
   ⚠️ O REMANEJAMENTO SAI DA PLANILHA, NÃO DE UM HISTÓRICO NOSSO. O Fábio pediu
   "tantas foram remanejadas para o mês seguinte (vaga e modalidade)", e isso
   parecia exigir comparar a planilha de duas semanas. Não exige: a coluna A
   guarda o mês ORÇADO e a coluna B o esperado HOJE, então a diferença entre as
   duas é o remanejamento, vaga a vaga, dentro do mesmo arquivo.

   As observações são geradas e só saem as que se aplicam — cliente sem atraso
   não ganha frase de atraso. Texto fixo aqui viraria mentira na semana seguinte. */
function analiseClientes(base, linhas, kHoje) {
  const mes = s => (s || '').slice(0, 7);
  return linhas.map(c => {
    const doCli = base.filter(v => v.cli === c.cli);
    const plan = doCli.filter(v => v.plan);
    const janela = plan.map(v => mes(v.plan)).sort();
    const remanej = doCli.filter(v => v.plan && v.mesOut && mes(v.plan) !== mes(v.mesOut))
      .map(v => ({vaga: v.vaga, mod: v.mod, de: mes(v.plan), para: mes(v.mesOut),
                  frente: v.sit === 'Fechada' ? 'fechada' : v.sit.toLowerCase()}))
      .sort((a, b) => a.de.localeCompare(b.de) || a.para.localeCompare(b.para));
    return {
      cli: c.cli,
      abertas: c.tot,
      planTot: plan.length,
      de: janela[0] || null, ate: janela[janela.length - 1] || null,
      fech: plan.filter(v => v.sit === 'Fechada').length,
      proc: plan.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada').length,
      enc: plan.filter(v => v.sit !== 'Fechada' && v.sit !== 'Em andamento'
        && v.sit !== 'Antecipada').length,
      semPlano: c.tot - plan.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada').length,
      fechNoMes: doCli.filter(v => v.sit === 'Fechada' && mes(v.fechouEm) === kHoje).length,
      /* atrasada = planejada para um mês que já passou e ainda em processo */
      atrasadas: doCli.filter(v => v.plan && mes(v.plan) < kHoje &&
        (v.sit === 'Em andamento' || v.sit === 'Antecipada')).length,
      /* o que o DRH marcou como provável fechamento (coluna Funil) e ainda
         está em processo — o mesmo conjunto do cartão "Na cara do gol" */
      cara: doCli.filter(v => v.funil === CARA_GOL &&
        (v.sit === 'Em andamento' || v.sit === 'Antecipada'))
        .map(v => ({vaga: v.vaga, mod: v.mod})),
      remanej: remanej,
    };
  });
}

/* A agregação. `vs` ausente = a base inteira (é o que a Visão geral usa). */
/* ⚠️ COMPARTILHADA COM `painelCliente` — a mesma régua nos dois lugares, de
   propósito (25/11/2026). `abertas()` usa esta função para montar as colunas
   de mês (`A.colsMes`) e `painelCliente()` para repartir por modalidade
   DENTRO da gaveta de um cliente; se cada um tivesse a própria cópia, uma
   vaga Contratada cairia num mês nas colunas de fora e noutro na gaveta — as
   parcelas deixariam de fechar com o total (regra 4).
   Sem `todos`, é sempre o outlook (coluna B) — o comportamento de sempre.
   Com `todos`, quem já tem `funil === 'Contratado'` (coluna C) usa `fechouEm`,
   pedido do Fábio: "para avaliar o status da vaga, avalie a coluna C". */
function mesDeVaga(v, todos) {
  if (todos && (v.funil || '').trim() === 'Contratado')
    return (v.fechouEm || '').slice(0, 7) || '—';
  return (v.mesOut || '').slice(0, 7) || '—';
}

/* ⚠️ `opc.todas` (25/11/2026, Fábio: "quando clico em Vagas totais elas não
   aparecem no quadro de vagas abaixo"). Sem a flag, a função sempre restringe
   a EM_PROCESSO — correto para a Visão geral, que só fala de "o que está
   sendo trabalhado". Com ela, a população é a que chegou (`vs`), sem
   restrição: o cartão "Vagas totais"/"Contratações" já filtrou lá em cima
   (`filtrar()`), e esta função deixa de refiltrar por cima. */
function abertas(vs, opc) {
  opc = opc || {};
  const base = vs || VAGAS;
  const todas = opc.todas ? base
    : base.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada');
  /* vaga sem cliente fica fora da tabela (Fábio, 02/10/2026); quantas são
     continua dito no tooltip, senão o total daqui diverge dos cartões calado */
  const V = todas.filter(v => String(v.cli || '').trim());
  const mesDe = v => mesDeVaga(v, opc.todas);
  const porCli = {};
  V.forEach(v => {
    const c = porCli[v.cli] || (porCli[v.cli] = {cli: v.cli, clt: 0, est: 0, bol: 0, tot: 0, ante: 0});
    c[famVagaR(v.mod)]++; c.tot++;
    if (v.ante) c.ante++;
  });
  const linhas = Object.values(porCli)
    .sort((a, b) => b.tot - a.tot || a.cli.localeCompare(b.cli, 'pt-BR'));
  const som = k => linhas.reduce((s, c) => s + c[k], 0);

  /* ⚠️ O PLANEJADO SAI DA LISTA INTEIRA, NÃO DAS ABERTAS — e tem de ser assim.
     A tabela acima conta o que está aberto HOJE; o plano é o que o orçamento
     previu, e boa parte dele já fechou (06/10/2026: 28 das 82). Calculá-lo
     sobre `V` mostraria "0 de 0 fechadas" em todo cliente que entregou o que
     tinha planejado — o oposto do que a barra existe para dizer.
     `fech` conta as PLANEJADAS que já fecharam, nunca as fechadas do cliente:
     o denominador da barra é o plano, e numerador fora do denominador daria
     percentual acima de 100 sem ninguém entender por quê. */
  /* ⚠️ E ELE SAI DO MESMO RECORTE DA TABELA "Vagas planejadas" (14/10/2026):
     só os projetos que têm vaga em processo. Sem isso os dois números do painel
     discordavam na cara do leitor — o Orion aparecia como "(16)" na linha de
     Vagas abertas e como "14" na tabela de Vagas planejadas, porque a primeira
     contava o plano INTEIRO do cliente e a segunda só o dos projetos vivos.
     Foi o render do slide do report que expôs isso: ele usa o recorte desde o
     primeiro dia, e os dois deixaram de bater. Dois números da mesma coisa em
     telas vizinhas é o que a regra 4 existe para impedir. */
  /* ⚠️ A COMPARAÇÃO COM O PLANO SÓ EXISTE para a leitura "o que está sendo
     trabalhado" (opc.todas ausente). Com `opc.todas`, a população passa a
     incluir vaga já fechada ou encerrada de projeto que não tem mais nada em
     processo — e `_ps` (projsEmProcesso) só conhece projeto COM vaga em
     processo. Construir o plano mesmo assim deixaria clientes com vaga na
     tabela e "(0)" de planejado ao lado, parecendo que nada foi orçado
     (regra 4). Mais seguro não afirmar a conta do que afirmar uma errada. */
  const plano = {};
  if (!opc.todas) {
    const _ps = projsEmProcesso(base);
    base.forEach(v => {
      if (!v.plan || !String(v.cli || '').trim()) return;
      if (!_ps.has(chaveCliProj(v))) return;
      const c = plano[v.cli] || (plano[v.cli] =
        {clt: 0, est: 0, bol: 0, tot: 0, fech: 0, proc: 0, enc: 0, projs: {}, meses: {}});
      c[famVagaR(v.mod)]++; c.tot++;
      c.meses[v.plan.slice(0, 7)] = (c.meses[v.plan.slice(0, 7)] || 0) + 1;
      /* ⚠️ O QUE FALTA DO PLANO TEM DUAS METADES, E ELAS NÃO SÃO A MESMA COISA:
         o que ainda está em processo pode ser entregue; o que foi encerrado sem
         contratação não vai ser. Somar as duas num "faltam N" fez o número brigar
         com o total de vagas abertas da tabela de cima, e o Fábio pegou
         (07/10/2026: Northwind com 15 abertas e "faltam 17"). */
      if (v.sit === 'Fechada') c.fech++;
      else if (v.sit === 'Em andamento' || v.sit === 'Antecipada') c.proc++;
      else c.enc++;
      /* por projeto, com a MESMA chave do bloco "Planejado por projeto": a origem
         escreve "KPM FABRIKAM" e "KPM Fabrikam" para a mesma frente, e pelo texto cru
         o cliente apareceria com dois projetos onde há um (ver `chaveProj`). */
      const nome = (v.proj || '').trim() || '(sem projeto)';
      const k = chaveProj(nome) || '(sem projeto)';
      const p = c.projs[k] || (c.projs[k] = {tot: 0, fech: 0, grafias: {}, meses: {}, vagas: []});
      p.grafias[nome] = (p.grafias[nome] || 0) + 1;
      p.meses[v.plan.slice(0, 7)] = (p.meses[v.plan.slice(0, 7)] || 0) + 1;
      p.tot++; if (v.sit === 'Fechada') p.fech++;
      p.vagas.push(v);
    });
    Object.keys(plano).forEach(cli => {
      const c = plano[cli];
      c.lista = Object.keys(c.projs).map(k => {
        const p = c.projs[k];
        const gs = Object.keys(p.grafias).sort((a, b) => p.grafias[b] - p.grafias[a]);
        p.proj = gs[0]; p.variantes = gs.length > 1 ? gs : null;
        return p;
      }).sort((a, b) => b.tot - a.tot || a.proj.localeCompare(b.proj, 'pt'));
    });
  }
  linhas.forEach(c => { c.plano = plano[c.cli] || null; });
  /* cliente que tem plano mas nenhuma vaga aberta não aparece na tabela — o
     número vai para o rodapé em vez de sumir calado (regra 4) */
  const foraDaTabela = Object.keys(plano).filter(k => !porCli[k]);

  /* ⚠️ OS PROJETOS DAS VAGAS ABERTAS SÃO OUTRO CONJUNTO, não um recorte do
     plano (Fábio, 07/10/2026). Um projeto pode ter vaga aberta sem estar no
     orçamento — é o caso das 9 do Orion sem mês planejado — e outro pode
     estar no plano com tudo já fechado. Por isso duas agregações, e as duas
     usam a mesma `chaveProj` para não repartir um projeto em dois pela grafia. */
  const abertoPorProj = {};
  V.forEach(v => {
    const nome = (v.proj || '').trim() || '(sem projeto)';
    const k = chaveProj(nome) || '(sem projeto)';
    const c = abertoPorProj[v.cli] || (abertoPorProj[v.cli] = {});
    const p = c[k] || (c[k] = {tot: 0, grafias: {}, meses: {}, vagas: []});
    p.grafias[nome] = (p.grafias[nome] || 0) + 1;
    /* mesma leitura da linha do cliente — `mesDe`, declarado no topo da função —
       para a repartição por projeto nunca discordar do total logo acima */
    const mk = mesDe(v);
    p.meses[mk] = (p.meses[mk] || 0) + 1;
    p.tot++; p.vagas.push(v);
  });
  const listaProjs = mapa => Object.keys(mapa || {}).map(k => {
    const p = mapa[k];
    const gs = Object.keys(p.grafias).sort((a, b) => p.grafias[b] - p.grafias[a]);
    p.proj = gs[0]; p.variantes = gs.length > 1 ? gs : null;
    return p;
  }).sort((a, b) => b.tot - a.tot || a.proj.localeCompare(b.proj, 'pt'));

  /* ⚠️ A VAGA ABERTA É CONTADA PELA COLUNA B, O PLANEJADO PELA A (Fábio,
     08/10/2026). São duas perguntas diferentes na mesma tabela:

       linha do cliente e dos projetos dela → "quando esta vaga fecha?"
                                              = `v.mesOut`, o outlook (coluna B)
       linha PLANEJADO e os projetos dela   → "quando o orçamento previu?"
                                              = `v.plan` (coluna A)

     Até aqui as duas metades liam a coluna A, e a de cima mostrava o plano com
     cara de realidade: a Northwind aparecia com 9 em out/26 quando o DRH já
     esperava fechar outro número. As colunas da tabela saem desta leitura, logo
     são os meses do OUTLOOK — é neles que o planejado é projetado.
     (`mesDe` já foi declarado no topo da função — com `opc.todas`, vaga
     Contratada usa `fechouEm`, coluna C decidindo.) */
  const vistos = {};
  V.forEach(v => { vistos[mesDe(v)] = 1; });
  const colsMes = Object.keys(vistos)
    .sort((a, b) => a === '—' ? 1 : b === '—' ? -1 : a.localeCompare(b));
  /* ⚠️ AS COLUNAS SÃO AS DAS VAGAS ABERTAS, e o planejado pode ter mês fora
     delas — um mês em que tudo já fechou não aparece entre as abertas. Esse
     resto não é descartado: vai para `planFora`, que a linha do planejado
     imprime ao lado do rótulo. Somar o que não cabe na coluna e não dizer é
     exatamente o que a regra 4 proíbe. */
  const fora = mapa => Object.keys(mapa).filter(k => colsMes.indexOf(k) < 0)
    .sort().map(k => ({mes: k, n: mapa[k]}));
  const tempo = linhas.map(c => {
    const pm = (c.plano && c.plano.meses) || null;
    return {
      cli: c.cli, tot: c.tot,
      /* as vagas abertas deste cliente: é delas que a gaveta é feita desde
         08/10/2026, e tê-las aqui evita refiltrar `V` em cada bloco do painel */
      vagas: V.filter(v => v.cli === c.cli),
      por: colsMes.map(m => V.filter(v => v.cli === c.cli && mesDe(v) === m).length),
      plan: pm ? colsMes.map(m => pm[m] || 0) : null,
      planTot: c.plano ? c.plano.tot : 0,
      planFora: pm ? fora(pm) : [],
      /* os projetos das vagas ABERTAS, logo abaixo da linha do cliente */
      projsAb: listaProjs(abertoPorProj[c.cli]).map(x => ({
        proj: x.proj, variantes: x.variantes, tot: x.tot, vagas: x.vagas,
        por: colsMes.map(m => x.meses[m] || 0),
        fora: fora(x.meses),
      })),
      /* o planejado repartido por projeto, na mesma régua de meses: é a linha
         "Planejado" aberta mais um degrau (Fábio, 07/10/2026). As parcelas
         fecham com ela por construção — saem do mesmo laço. */
      projs: ((c.plano && c.plano.lista) || []).map(x => ({
        proj: x.proj, variantes: x.variantes, tot: x.tot, vagas: x.vagas,
        por: colsMes.map(m => x.meses[m] || 0),
        fora: fora(x.meses),
      })),
    };
  });
  /* ⚠️ QUANTAS DO MÊS VIGENTE JÁ TÊM CANDIDATO (Fábio, 04/10/2026). A coluna
     vermelha sozinha faz a gestão ler "23 vagas para começar do zero", e não é
     isso: a maioria já está com gente em processo. `vivos` é o candidato ainda
     em jogo — Ativo, On hold ou Aceito —, e não o total de candidatos, que
     incluiria quem já saiu. */
  const kHoje = chaveMesR(new Date());
  const doMes = V.filter(v => mesDe(v) === kHoje);

  return {
    linhas: linhas, clt: som('clt'), est: som('est'), bol: som('bol'), tot: som('tot'),
    ante: som('ante'), vagas: V.length, semCliente: todas.length - V.length,
    colsMes: colsMes, tempo: tempo,
    totMes: colsMes.map(m => V.filter(v => mesDe(v) === m).length),
    mesHoje: kHoje, nMes: doMes.length,
    nMesComCand: doMes.filter(v => v.vivos > 0).length,
    planoFora: foraDaTabela,
    /* o total planejado de quem está na tabela — é o denominador do delta da
       linha de Total, e tem de ser a soma das MESMAS linhas, não o plano
       inteiro: cliente sem vaga aberta não aparece ali (ver `planoFora`) */
    planTotGeral: linhas.reduce((s, c) => s + (c.plano ? c.plano.tot : 0), 0),
    /* ⚠️ A CURVA (serieMensal) CONTINUA SÓ SOBRE EM PROCESSO, mesmo com
       `opc.todas`: ela soma `v.mesOut` de TODO mundo em `base`, e uma vaga já
       fechada mantém o próprio `mesOut` de quando ainda estava em aberto — iria
       inflar o "outlook" de meses passados contando a mesma vaga que o
       "realizado" já conta. Widening só a tabela, nunca a série. */
    serie: serieMensal(opc.todas
      ? base.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada') : base),
    analise: analiseClientes(base, linhas, kHoje),
    /* as vagas abertas COM cliente — é a população da tabela, e é dela que a
       faixa de números da seção tem de sair. ⚠️ Não confundir com `base`, que é
       a DATA da planilha (`META.dataBase`) e já existia com esse nome. */
    lista: V,
    base: META.dataBase,
    /* `painelCliente` precisa saber qual régua de mês usar na própria
       repartição por modalidade — ver `mesDeVaga` */
    todos: !!opc.todas,
  };
}

/* O nome do cliente como botão. `grupo` separa as duas tabelas que têm essa
   gaveta — `cli` em "Vagas abertas", `tp` em "Vagas abertas ao longo do tempo" —
   para que abrir uma não mexa na outra: o que cada uma revela é diferente. */
function botaoCli(cli, grupo, aberto, dica) {
  return '<button type="button" class="cli-btn" data-exp="' + grupo + '"' +
    ' data-cli="' + esc(cli) + '" aria-expanded="' + !!aberto + '"' +
    ' title="' + esc(dica) + '">' + esc(cli) + '</button>';
}

/* ═══════════════════════════════════════ O CUBO CLIENTE × MÊS
   Três tabelas desta subaba têm a MESMA forma — planejadas, abertas e
   contratações — e mudam só em duas coisas: que vagas entram e de que coluna
   sai o mês. Em vez de três laços quase iguais (que divergem na primeira
   manutenção), uma função monta o cubo e as três a chamam.

   | tabela                | população            | mês de     |
   |-----------------------|----------------------|------------|
   | Vagas planejadas      | tem coluna A         | coluna A   |
   | Abertas ao longo do tempo | em processo      | coluna B   |
   | Indicadores de contratações | sit = Fechada  | `fechouEm` |

   O projeto é agrupado pela `chaveProj` em todas, pelo mesmo motivo de sempre:
   a origem varia a grafia e o texto cru reparte um projeto em dois. */
function cuboMes(lista, mesDe) {
  const V = lista.filter(v => String(v.cli || '').trim());
  const porCli = {};
  V.forEach(v => {
    const c = porCli[v.cli] ||
      (porCli[v.cli] = {cli: v.cli, tot: 0, meses: {}, projs: {}, mods: {}});
    const mk = mesDe(v);
    c.meses[mk] = (c.meses[mk] || 0) + 1; c.tot++;
    const nome = (v.proj || '').trim() || '(sem projeto)';
    const k = chaveProj(nome) || '(sem projeto)';
    const p = c.projs[k] || (c.projs[k] = {tot: 0, grafias: {}, meses: {}, vagas: []});
    p.grafias[nome] = (p.grafias[nome] || 0) + 1;
    p.meses[mk] = (p.meses[mk] || 0) + 1;
    p.tot++; p.vagas.push(v);
    /* ⚠️ A GAVETA DO CLIENTE PASSOU A SER POR MODALIDADE (Fábio, 08/10/2026):
       CLT, Estagiário Regular, Bolsista… nas mesmas colunas de mês. É a coluna
       I **crua**, não a família de três — o desenho que ele mandou mostra
       "Estagiário Regular", que é o que a planilha escreve. */
    const mn = (v.mod || '').trim() || '(sem modalidade)';
    const m = c.mods[mn] || (c.mods[mn] = {mod: mn, tot: 0, meses: {}, vagas: []});
    m.meses[mk] = (m.meses[mk] || 0) + 1;
    m.tot++; m.vagas.push(v);
  });
  const vistos = {};
  V.forEach(v => { vistos[mesDe(v)] = 1; });
  const colsMes = Object.keys(vistos)
    .sort((a, b) => a === '—' ? 1 : b === '—' ? -1 : a.localeCompare(b));
  const linhas = Object.keys(porCli).map(k => porCli[k])
    .sort((a, b) => b.tot - a.tot || a.cli.localeCompare(b.cli, 'pt-BR'));
  linhas.forEach(c => {
    c.por = colsMes.map(m => c.meses[m] || 0);
    c.lista = Object.keys(c.projs).map(k => {
      const p = c.projs[k];
      const gs = Object.keys(p.grafias).sort((a, b) => p.grafias[b] - p.grafias[a]);
      p.proj = gs[0]; p.variantes = gs.length > 1 ? gs : null;
      p.por = colsMes.map(m => p.meses[m] || 0);
      return p;
    }).sort((a, b) => b.tot - a.tot || a.proj.localeCompare(b.proj, 'pt'));
    c.listaMod = Object.keys(c.mods).map(k => {
      const m = c.mods[k];
      m.por = colsMes.map(x => m.meses[x] || 0);
      return m;
    }).sort((a, b) => b.tot - a.tot || a.mod.localeCompare(b.mod, 'pt'));
  });
  return {
    linhas: linhas, colsMes: colsMes,
    totMes: colsMes.map(m => V.filter(v => mesDe(v) === m).length),
    tot: V.length,
  };
}

/* o semáforo do mês, compartilhado pelas três tabelas: o mês vigente sai do
   CALENDÁRIO, nunca de um índice — em novembro a coluna vermelha tem de ser
   outra sem ninguém mexer aqui. */
function semaforoMes() {
  const hoje = new Date();
  const kHoje = chaveMesR(hoje);
  const kProx = chaveMesR(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1));
  return {
    kHoje: kHoje, kProx: kProx,
    cls: m => m === '—' ? 'm-sem' : m === kHoje ? 'm-hoje' : m === kProx ? 'm-prox' : '',
  };
}

/* A tabela genérica. `grupo` separa as gavetas de uma tabela das da outra —
   sem isso, abrir a Fabrikam em "planejadas" abriria a Fabrikam nas três. */
function tabelaMes(C, cfg) {
  if (!C.colsMes.length) return '<div class="vazio" style="padding:10px 2px">' +
    esc(cfg.vazio || 'Nada no filtro atual.') + '</div>';
  /* ⚠️ O SEMÁFORO SÓ FAZ SENTIDO SOBRE O QUE AINDA VAI ACONTECER. Ele pinta o
     mês vigente de vermelho e o seguinte de âmbar — "vence agora". Sobre
     contratações já feitas isso se lê como atraso, e out/26 aparecia em
     vermelho num mês em que o DRH fechou 24 vagas. Por isso `semaforo:false`
     na tabela de contratações; a coluna "—" continua marcada, que é dado. */
  const sf = cfg.semaforo === false
    ? {cls: m => m === '—' ? 'm-sem' : ''}
    : semaforoMes();
  const cel = (n, m) => '<td class="' + sf.cls(m) + '">' + (n || VZR) + '</td>';
  const gr = cfg.grupo;
  return '<div class="card"><div class="tblwrap">' +
    '<table class="narrow vagas-tbl tempo-tbl"><thead><tr><th class="l">Cliente</th>' +
      C.colsMes.map(m => '<th class="' + sf.cls(m) + '">' + esc(rotuloMesR(m)) + '</th>').join('') +
      '<th>Total</th></tr></thead><tbody>' +
    C.linhas.map(c => {
      const on = !!est[cfg.estado][c.cli];
      const abre = ' data-exp="' + gr + '" data-cli="' + esc(c.cli) + '"' + (on ? '' : ' hidden');
      return '<tr class="cli-lin"><td class="l">' + botaoCli(c.cli, gr, on,
          'Ver os projetos deste cliente') + '</td>' +
        c.por.map((n, j) => cel(n, C.colsMes[j])).join('') +
        '<td>' + c.tot + '</td></tr>' +
        /* a gaveta é por MODALIDADE (Fábio, 08/10/2026) — antes eram os
           projetos. Cada modalidade continua abrindo a lista de vagas dela, que
           é o degrau que levava à ficha. */
        c.listaMod.map(x => {
          const ch = gr + '|' + c.cli + '|' + x.mod;
          const aberta = !!est.pjAberto[ch];
          const atr = ' data-exp="pj" data-cli="' + esc(ch) + '" data-dono="' +
            esc(gr + '|' + c.cli) + '"';
          return '<tr class="tp-exp tp-proj"' + abre + '>' +
            '<td class="l"><button type="button" class="cli-btn pj-btn"' + atr +
              ' aria-expanded="' + aberta + '" title="' + esc('Ver as ' +
              x.vagas.length + (x.vagas.length === 1 ? ' vaga' : ' vagas') +
              ' desta modalidade') + '">' + esc(x.mod) + '</button></td>' +
            x.por.map((n, j) => cel(n, C.colsMes[j])).join('') +
            '<td>' + x.tot + '</td></tr>' +
            '<tr class="pj-exp"' + atr + (aberta && on ? '' : ' hidden') +
              '><td colspan="' + (C.colsMes.length + 2) + '">' + listaVagas(x.vagas) +
              '</td></tr>';
        }).join('');
    }).join('') +
    '<tr class="sumrow"><td class="l">Total</td>' +
      C.totMes.map((n, j) => cel(n, C.colsMes[j])).join('') +
      '<td>' + C.tot + '</td></tr>' +
    '</tbody></table></div>' + (cfg.rodape || '') + '</div>';
}

/* A lista que o projeto abre: uma linha por vaga, com o que identifica a vaga e
   o que a situa no tempo. Clicar numa delas abre a ficha, como na tabela grande
   — a requisição no `data-req` é o que o `abrirFicha` já espera. */
/* ⚠️ HÁ QUANTO TEMPO A VAGA ESTÁ ABERTA ≠ EM QUANTOS DIAS ELA FECHOU. O campo
   `v.dias` é o segundo — abertura na Gupy até o IN —, e só existe para vaga
   fechada. Para a que ainda está em processo a conta é contra HOJE, e a data de
   partida é a mesma: `Data de Recebimento da Vaga - Gupy` (`v.receb`). Usar
   `v.dias` aqui mostraria "—" em toda vaga aberta, que é justamente a população
   desta lista.
   Sem `receb` não se inventa idade: devolve `null` e a célula sai vazia. */
/* ⚠️ A CONTA É CONTRA A DATA-BASE DA PLANILHA, não contra hoje (14/10/2026).
   As duas coincidem no dia em que a rotina roda, e é por isso que a primeira
   versão usava `new Date()` sem ninguém notar. Mas quando a fonte não atualiza
   — e ela já falhou por Jira, por PEA e por falta de rota —, o "em aberto"
   cresce sozinho todo dia enquanto o resto do painel fica parado na data da
   extração: a vaga apareceria com 40 dias numa base que só sabe de 37.
   Número que anda sem a fonte andar é o oposto da regra 5. O rodapé do painel
   já diz de quando é a base; esta conta passou a falar a mesma data. */
function dataBaseR() {
  const d = new Date((META.dataBase || '') + 'T00:00:00');
  if (!isNaN(d)) return d;
  const h = new Date();
  return new Date(h.getFullYear(), h.getMonth(), h.getDate());
}

function diasEmAberto(v) {
  if (!v.receb) return null;
  const d = new Date(v.receb + 'T00:00:00');
  if (isNaN(d)) return null;
  return Math.max(0, Math.round((dataBaseR() - d) / 86400000));
}

function listaVagas(vagas) {
  if (!vagas.length) return '<div class="pj-vazia">Nenhuma vaga.</div>';
  const ord = [...vagas].sort((a, b) =>
    (a.plan || 'z').localeCompare(b.plan || 'z') || (a.vaga || '').localeCompare(b.vaga || '', 'pt'));
  /* ⚠️ FECHADA NÃO ESTÁ "ABERTA HÁ N DIAS". A mesma coluna muda de leitura
     conforme a situação da vaga, e o rótulo diz qual é — contar até hoje uma
     vaga que fechou em março daria uma idade que não quer dizer nada. */
  const idade = v => {
    if (v.sit === 'Fechada') return v.dias != null
      ? '<span class="pj-v-dias fe" title="' + esc('Quanto esta vaga levou para ' +
          'ser preenchida: da abertura na Gupy (' + dbr(v.receb) + ') à entrada ' +
          'do candidato (' + dbr(v.fechouEm) + ').') + '">' +
          v.dias + ' d <i>até o IN</i></span>'
      : '<span class="pj-v-dias">' + VZR + '</span>';
    const d = diasEmAberto(v);
    if (d == null) return '<span class="pj-v-dias" title="' + esc(
      'Há quanto tempo esta vaga está em processo. Não dá para dizer: a data em ' +
      'que ela foi aberta na Gupy está em branco na planilha.') +
      '">' + VZR + '</span>';
    return '<span class="pj-v-dias" title="' + esc('Há quanto tempo esta vaga ' +
      'está em processo: aberta na Gupy em ' + dbr(v.receb) + ', contada até ' +
      dbr(META.dataBase) + ' — a data da planilha, e não hoje, para o número não ' +
      'andar sem a fonte andar.') +
      '">' + d + ' d <i>em aberto</i></span>';
  };
  const fonte = v => {
    const f = (v.fonte || '').trim();
    if (!f) return '<span class="pj-v-fonte sem" title="' + esc(
      'Se a vaga será preenchida com alguém de casa ou com alguém do mercado. ' +
      'Esta ainda não foi classificada: a coluna está em branco na planilha.') +
      '">' + VZR + '</span>';
    return '<span class="pj-v-fonte ' + (chaveSen(f) === 'interno' ? 'i' : 'e') +
      '" title="' + esc(chaveSen(f) === 'interno'
        ? 'Vaga a ser preenchida com alguém de casa.'
        : 'Vaga a ser preenchida com alguém vindo do mercado.') + '">' +
      esc(f) + '</span>';
  };
  /* a etapa do funil (coluna C), pedida pelo Fábio em 22/10/2026 junto com as
     setas da gaveta. ⚠️ TEXTO NA COR DA ETAPA, e não uma pastilha: a coluna
     "Situação" ao lado já é pastilha, e duas lado a lado disputam o olho sem
     dizer qual é qual. A cor é a MESMA do `corFunil` que pinta as setas logo
     acima — é o que liga a linha da tabela ao chevron de onde ela saiu.
     ⚠️ E o valor vai CRU, como em todo o resto da subaba: etapa nova que o DRH
     invente aparece com o nome dela, em cinza de reserva, em vez de sumir. */
  const funilCel = v => {
    const f = (v.funil || '').trim();
    if (!f) return '<span class="pj-v-fun sem" title="' + esc('Em que etapa do ' +
      'processo seletivo a vaga está. Esta ainda não foi posicionada: a coluna ' +
      'está em branco na planilha.') + '">' + VZR + '</span>';
    return '<span class="pj-v-fun" style="color:' + corFunil(f) + '" title="' +
      esc((DICA_FUNIL[f] ? DICA_FUNIL[f] + '\n\n' : '') +
      'Etapa do funil desta vaga: ' + f + '.') + '">' + esc(f) + '</span>';
  };
  /* ⚠️ A LISTA GANHOU CABEÇALHO (Fábio, 14/10/2026: "o que são essas datas nas
     duas últimas colunas?"). Elas sempre foram o mês PLANEJADO (coluna A) e o
     do OUTLOOK (coluna B) — e a legenda dizia isso, só que no RODAPÉ da lista e
     em corpo 10: depois de ler as linhas, não antes. Sete colunas sem título é
     adivinhação, e duas delas com o mesmo formato (`out/26`, `nov/26`) são
     adivinhação com duas respostas plausíveis.
     O cabeçalho usa a MESMA grade das linhas (`.pj-vaga`), senão ele descola
     das colunas que nomeia na primeira mudança de largura. */
  const cab = '<div class="pj-vaga pj-cab" aria-hidden="true">' +
    '<span>Vaga</span><span>Modalidade</span>' +
    '<span title="' + esc('Se a vaga será preenchida com alguém de casa ' +
      '(interno) ou com alguém vindo do mercado (externo).') + '">Captação</span>' +
    '<span title="' + esc('Há quanto tempo a vaga está em processo, contado da ' +
      'abertura dela na Gupy. Na vaga já fechada, o número vira o prazo que ela ' +
      'levou até o candidato entrar.') + '">Em aberto</span>' +
    '<span>Situação</span>' +
    '<span title="' + esc('Em que etapa do processo seletivo a vaga está, na ' +
      'coluna "Funil" da planilha de rampa. É a mesma repartição das setas ' +
      'logo acima, e a cor é a delas.\n\n' +
      'Não confundir com Situação, ao lado: lá é o estado da vaga (aberta, ' +
      'antecipada, fechada); aqui é o quanto o processo já andou.') +
      '">Funil</span>' +
    '<span title="' + esc('O mês em que o orçamento previu que esta vaga fecharia.') +
      '">Planejado</span>' +
    '<span title="' + esc('O mês em que o DRH espera hoje que a vaga feche. A ' +
      'diferença para o planejado é o remanejamento.') +
      '">Outlook</span></div>';
  return '<div class="pj-lista">' + cab + ord.map(v =>
    '<div class="pj-vaga clic" data-req="' + esc(v.req) + '" title="Abrir a ficha da vaga">' +
      '<span class="pj-v-nome">' + esc(v.vaga || '—') +
        '<i>' + esc(v.req) + (v.sen ? ' · ' + esc(v.sen) : '') + '</i></span>' +
      '<span class="pj-v-mod">' + esc(v.mod || '—') + '</span>' +
      fonte(v) + idade(v) +
      '<span class="pill p-' + CLS[v.sit] + '">' + (SIT_CURTO[v.sit] || v.sit) + '</span>' +
      funilCel(v) +
      '<span class="pj-v-mes">' + (v.plan ? esc(rotuloMesR(v.plan.slice(0, 7)))
        : '<i class="sem">sem mês planejado</i>') + '</span>' +
      '<span class="pj-v-mes out">' + (v.mesOut ? esc(rotuloMesR(v.mesOut.slice(0, 7)))
        : VZR) + '</span>' +
    '</div>').join('') +
    /* a legenda de rodapé saiu: o cabeçalho diz a mesma coisa, e no lugar em
       que se lê antes das linhas em vez de depois delas */
    '</div>';
}

/* ⚠️ MODALIDADE AQUI É A FAMÍLIA, e não a coluna crua. A barra de filtros já
   tem "Modalidade" com os seis valores da planilha (CLT, Estagiário Regular,
   Estagiário Temporário, Bolsista, Estágio Obrigatório…); o Fábio pediu, nesta
   tabela, as três de que a gestão fala: CLT, Estágio e Bolsista. São perguntas
   diferentes, por isso dois filtros — e o daqui é `est.fam`, que vale para o
   painel inteiro, como qualquer outro.
   `onchange` delegado, porque este markup é refeito a cada render. */
const FAMILIAS = [{v: 'clt', r: 'CLT'}, {v: 'est', r: 'Estágio'}, {v: 'bol', r: 'Bolsista'}];

/* a lista de projetos do filtro: agrupada pela `chaveProj` (a origem varia a
   grafia) e rotulada pela grafia MAIS FREQUENTE, como no resto do painel. */
function projetosDaBase() {
  const g = {};
  VAGAS.forEach(v => {
    const nome = (v.proj || '').trim(); if (!nome) return;
    const k = chaveProj(nome);
    (g[k] = g[k] || {})[nome] = (g[k][nome] || 0) + 1;
  });
  return Object.keys(g).map(k => ({
    v: k,
    r: Object.keys(g[k]).sort((a, b) => g[k][b] - g[k][a])[0],
  })).sort((a, b) => a.r.localeCompare(b.r, 'pt-BR'));
}

/* ⚠️ "Departamento" SAIU DAQUI e foi para a barra principal (Fábio,
   08/10/2026): ele recorta o painel inteiro, não uma tabela — e repetido no
   título de três seções dava a impressão de ser três filtros diferentes.
   No lugar entrou "Projeto", que é a pergunta que se faz olhando a tabela.

   ⚠️ E ELES SÃO LOCAIS DE VERDADE DESDE 08/10/2026 (Fábio). Até então cada
   caixa escrevia no MESMO `est.fam`/`est.proj`, que passava pelo `filtrar()` e
   recortava a página inteira: escolher "Estágio" na tabela do plano mudava
   também as abertas, as contratações, as pizzas e a curva — e as três caixas
   mostravam o mesmo valor, porque eram uma só. Agora o estado leva o grupo da
   tabela no nome (`fam_pl`, `proj_tp`, …), e quem aplica é o próprio bloco,
   não o filtro global.

   A regra que fica: **o que está na barra do topo recorta o painel; o que está
   no título de uma seção recorta aquela seção.** */
const GRUPOS_TAB = ['pl', 'tp', 'ct'];
const campoLocal = (campo, g) => campo + '_' + g;

function caixasLocais(g, extra) {
  const cx = campo => '<span class="cx-loc"><label>' +
    esc(MS_DEF[campoLocal(campo, g)].rot) + '</label>' +
    msHTML(campoLocal(campo, g)) + '</span>';
  return '<span class="cx-locais">' + cx('fam') + cx('proj') +
    (extra || '') + '</span>';
}

/* o recorte de uma tabela: as duas caixas do título dela, e nada mais.
   ⚠️ `lista` PODE VIR INDEFINIDA: a Visão geral chama `RAMPA.blocoAbertas()`
   sem argumento, e o `abertas()` sempre tratou isso como "a base inteira". */
function filtroLocal(g, lista) {
  return (lista || VAGAS).filter(v =>
    temF(est[campoLocal('fam', g)], famVagaR(v.mod)) &&
    temF(est[campoLocal('proj', g)], chaveProj(v.proj)));
}

/* ═══════════════════════════════════════ O PERÍODO DAS CONTRATAÇÕES
   ⚠️ `<input type="date">` NATIVO, e não uma biblioteca de calendário. O
   navegador já abre o calendário suspenso que o Fábio pediu, entende o formato
   da máquina e é acessível pelo teclado — e este painel não pode carregar CDN
   nenhum (regra 6). O valor que ele devolve é sempre `AAAA-MM-DD`, que é o
   mesmo formato de `v.fechouEm`: a comparação é de string, sem fuso no meio.

   ⚠️ `change`, NUNCA `input`. Cada mudança remonta o HTML da subaba; com
   `input` o campo perderia o foco a cada dígito digitado, como aconteceu com a
   busca da subaba de departamentos. O `change` só dispara quando a data está
   fechada — ao escolher no calendário ou ao sair do campo. */
function caixasPeriodo(todas) {
  const ds = todas.map(v => (v.fechouEm || '').slice(0, 10)).filter(Boolean).sort();
  const min = ds[0] || '', max = ds[ds.length - 1] || '';
  const cx = (campo, rot) =>
    '<span class="cx-loc"><label>' + rot + '</label>' +
    '<input type="date" class="cx-data" data-per="' + campo + '" value="' +
      esc(est[campo] || '') + '"' +
      (min ? ' min="' + min + '"' : '') + (max ? ' max="' + max + '"' : '') +
      ' aria-label="' + esc(rot) + '"></span>';
  /* devolve só as caixas: elas entram no mesmo grupo de "Modalidade" e
     "Projeto", por `caixasLocais(extra)`, para não virarem uma segunda fileira
     de filtros no mesmo título */
  return cx('ctDe', 'De') + cx('ctAte', 'Até') +
    /* o "limpar" só existe quando há o que limpar: botão que nunca faz nada
       ensina a não clicar nos que fazem */
    ((est.ctDe || est.ctAte)
      ? '<button type="button" class="cx-limpa" data-per="limpar">limpar</button>' : '');
}

document.addEventListener('change', e => {
  const i = e.target.closest && e.target.closest('input[data-per]');
  if (!i) return;
  est[i.dataset.per] = i.value;
  render();
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-per="limpar"]');
  if (!b) return;
  est.ctDe = ''; est.ctAte = '';
  render();
});

/* ⚠️ O mês vigente sai do CALENDÁRIO, nunca de um índice: a janela anda sozinha
   e, em novembro, a coluna vermelha tem de ser outra sem ninguém mexer aqui.
   Amarelo puro sobre branco não se lê, então quem fica amarelo/vermelho é o
   FUNDO da célula e o número vai num tom escuro da mesma família. */
/* ⚠️ SEM COLUNAS, A SEÇÃO MANTÉM O LUGAR — e tem de manter (15/10/2026).
   Até aqui ela devolvia `''`, e com isso sumiam da tela o título E AS DUAS
   CAIXAS DE FILTRO que moram nele (`fam_tp`, `proj_tp`). Pondo "nenhum" numa
   delas, o recorte continuava valendo em `est.fam_tp` com **nada na tela para
   mostrá-lo nem desfazê-lo**: a seção simplesmente desaparecia, e a única saída
   era o "Limpar filtros" — que ninguém tem por que adivinhar.
   É o mesmo desenho que `blocoContratacoes` já usava: cabeçalho sempre, e um
   card dizendo por que está vazio. Controle que apaga a si mesmo é defeito,
   não estado. */
/* ⚠️ `opcTodos` (25/11/2026) ACOMPANHA `abertas(vs, {todas:true})`: quando a
   população vem sem o recorte a EM_PROCESSO, não há plano comparável (ver a
   nota em `abertas`) e o semáforo de vencimento não faz sentido sobre vaga já
   fechada — a mesma razão que já tirava o semáforo da extinta tabela de
   contratações. O título e a legenda avisam a mudança em vez de fingir que a
   tabela continua sendo só "o que está sendo trabalhado". */
function blocoTempo(A, opcTodos) {
  const rotuloSec = opcTodos ? 'Vagas' : 'Vagas abertas';
  if (!A.colsMes.length) {
    return '<div class="sec-title sp" style="margin-top:16px">' +
        '<span class="odot"></span>' + rotuloSec + caixasLocais('tp') + '</div>' +
      '<div class="card"><div class="vazio">Nenhuma vaga no recorte atual.</div></div>';
  }
  const hoje = new Date();
  const kHoje = chaveMesR(hoje);
  const kProx = chaveMesR(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1));
  const cls = opcTodos
    ? m => m === '—' ? 'm-sem' : ''
    : m => m === '—' ? 'm-sem' : m === kHoje ? 'm-hoje' : m === kProx ? 'm-prox' : '';
  const cel = (n, m) => '<td class="' + cls(m) + '">' + (n || VZR) + '</td>';
  const rots = META.rotulos || {};
  const iSem = A.colsMes.indexOf('—');
  const semPrev = iSem >= 0 ? A.totMes[iSem] : 0;

  /* o corpo é montado ANTES do cabeçalho porque a legenda do delta depende dele:
     a metade do ▼ só aparece se houver algum ▼ na tabela (ver `legendaDelta`).
     Perguntar ao HTML pronto é exato; refazer a conta das linhas aqui seria uma
     segunda definição do mesmo delta, pronta para divergir da primeira. */
  const corpo =
    /* o cliente abre uma linha IRMÃ desta, com a mesma estrutura de colunas e os
       números PLANEJADOS (Fábio, 07/10/2026). Mesmas colunas, DUAS leituras: em
       cima quando a vaga deve fechar (coluna B) e embaixo quando o orçamento
       previu (coluna A) — por isso as células repetem o semáforo do mês, senão
       as duas linhas não se leriam
       como a mesma régua. */
    A.tempo.map(c => {
      const on = !!est.tpAberto[c.cli];
      const abre = ' data-exp="tp" data-cli="' + esc(c.cli) + '"' + (on ? '' : ' hidden');
      /* "+N em outros meses": o planejado que caiu fora das colunas desta
         tabela. Vale para a linha do cliente e para a de cada projeto. */
      const marcaFora = lista => {
        if (!lista.length) return '';
        const n = lista.reduce((s, x) => s + x.n, 0);
        return '<span class="tp-fora" title="' + esc(
          'Meses fora das colunas desta tabela — nelas não há vaga aberta:\n· ' +
          lista.map(x => rotuloMesR(x.mes) + ': ' + x.n).join('\n· ')) +
          '">+' + n + ' em outro' + (lista.length === 1 ? ' mês' : 's meses') + '</span>';
      };
      /* ═══ uma linha de projeto, e a gaveta de vagas que ela abre ═══
         ⚠️ DESATIVADA em 08/10/2026: a gaveta do cliente virou o painel de
         `painelCliente()` (motivo · previsão de fechamento · funil de seleção ·
         captação), conforme o desenho que o Fábio mandou. O código fica porque
         a comparação projeto a projeto contra o plano pode voltar a ser pedida
         — e porque foi ela que respondeu "faltam 17 × 15 abertas" em 07/10.
         `lado` separava o projeto das vagas ABERTAS do mesmo projeto no PLANO:
         são listas diferentes, e com a mesma chave um clique abriria as duas
         mostrando conteúdos que não se explicam lado a lado. */
      const linhaProjDesativada = (x, lado, ehPlano, dlt) => {
        const ch = lado + '|' + c.cli + '|' + x.proj;
        const aberta = !!est.pjAberto[ch];
        /* `data-dono` existe para fechar junto: a gaveta da vaga mora DENTRO da
           do cliente, e sem isso ela ficaria órfã na tela quando o cliente
           fechasse — visível, sem o projeto a que pertence. */
        const atr = ' data-exp="pj" data-cli="' + esc(ch) + '" data-dono="' +
          esc('tp|' + c.cli) + '"';
        return '<tr class="tp-exp tp-proj' + (ehPlano ? ' pr-plan' : '') + '"' + abre + '>' +
          '<td class="l"><button type="button" class="cli-btn pj-btn"' + atr +
            ' aria-expanded="' + aberta + '" title="' + esc('Ver as ' + x.vagas.length +
            (x.vagas.length === 1 ? ' vaga' : ' vagas') + ' deste projeto') + '"' +
            (x.variantes ? ' data-junt="1"' : '') + '>' + esc(x.proj) +
            (ehPlano ? ' <i>(planejado)</i>' : '') + '</button>' +
            marcaFora(x.fora) + '</td>' +
          x.por.map((n, j) => cel(n, A.colsMes[j])).join('') +
          '<td>' + x.tot + (dlt || '') + '</td></tr>' +
          '<tr class="pj-exp"' + atr + (aberta && on ? '' : ' hidden') +
            '><td colspan="' + (A.colsMes.length + 2) + '">' +
            listaVagas(x.vagas) + '</td></tr>';
      };

      /* ⚠️ A GAVETA DO CLIENTE É UM PAINEL, NÃO MAIS LINHAS DE TABELA (Fábio,
         08/10/2026, com o desenho em mãos). Linha de tabela obriga tudo a caber
         nas colunas de mês; o que ele desenhou — motivo da contratação, previsão
         por modalidade, funil da seleção e captação — são quatro leituras com
         formas diferentes. Vai tudo numa célula de `colspan`.
         O `marcaFora` e o `linhaProjDesativada` ficam para o dia em que a
         comparação com o plano voltar; hoje quem a carrega é a flag do delta. */
      /* ⚠️ O NÚMERO ENTRE PARÊNTESES É O PLANEJADO DO CLIENTE (Fábio,
         08/10/2026) — o mesmo `c.planTot` de que o delta da linha subtrai o
         aberto. Tinha de ser esse e não uma leitura própria da tabela de cima:
         dois números na MESMA linha saídos de contas diferentes é o que a regra
         4 existe para impedir. Com os filtros de seção iguais (o estado em que
         a tela abre), ele bate célula a célula com a tabela "Vagas planejadas";
         o tooltip diz isso e diz o que muda quando os dois recortes divergem.
         Cliente sem plano sai com (0): some faria a coluna parecer irregular.
         ⚠️ COM `opcTodos` NÃO HÁ PLANO COMPARÁVEL (ver a nota em `abertas`):
         `c.planTot` vale 0 para todo mundo, e mostrar "(0)" e um ▼ em cada
         linha diria "nada planejado" onde a resposta certa é "não dá para
         comparar" — pior que omitir (regra 4). */
      const plan = c.planTot || 0;
      return '<tr class="cli-lin"><td class="l">' + botaoCli(c.cli, 'tp', on,
          'Abrir o detalhe deste cliente') +
        (opcTodos ? '' : '<span class="cli-plan" title="' + esc(plan +
          (plan === 1 ? ' vaga planejada' : ' vagas planejadas') + ' para ' + c.cli +
          '.\nÉ o mesmo número da tabela "Vagas planejadas" — e o mesmo de que a ' +
          'flag ▲ subtrai o que está aberto.\nSe os filtros das duas seções ' +
          'estiverem diferentes, cada tabela mostra o seu recorte.') + '">(' +
        plan + ')</span>') + '</td>' +
        c.por.map((n, j) => cel(n, A.colsMes[j])).join('') +
        '<td>' + c.tot + (opcTodos ? '' : bandDelta(c.planTot, c.tot)) + '</td></tr>' +
        '<tr class="tp-exp tp-painel"' + abre + '><td colspan="' +
          (A.colsMes.length + 2) + '">' + painelCliente(c, A) + '</td></tr>';
    }).join('') +
    '<tr class="sumrow"><td class="l">Total</td>' +
      A.totMes.map((n, j) => cel(n, A.colsMes[j])).join('') +
      '<td>' + A.tot + (opcTodos ? '' : bandDelta(A.planTotGeral, A.tot)) + '</td></tr>';

  /* ⚠️ A COLUNA DE MÊS MUDA DE SENTIDO COM `opcTodos`: deixa de ser só "quando
     o DRH espera que feche" (coluna B) e passa a valer `fechouEm` para quem já
     tem `funil === 'Contratado'` — é a mesma régua que a coluna de status de
     cada vaga usa na gaveta (`funilCel`, coluna C). Dito aqui, não só no
     tooltip da própria vaga, porque é o que explica por que a mesma pessoa
     pode aparecer num mês diferente do que ela via antes de contratar. */
  return '<div class="sec-title sp" style="margin-top:16px"><span class="odot"></span>' +
      rotuloSec +
      (opcTodos
        ? '<span class="nn-tag legenda-mes" title="' + esc(
            'Cada coluna é um mês: para quem ainda está em processo, o mês em ' +
            'que o DRH espera hoje que a vaga feche; para quem já foi ' +
            'contratado (coluna "Funil" da planilha), o mês em que ela de fato ' +
            'fechou.\n\nSem semáforo de vencimento aqui: ele faria vaga já ' +
            'fechada parecer atrasada.') + '">sem mês · em processo · contratado</span>'
        /* ⚠️ A LEGENDA NOMEIA AS DUAS COLUNAS, porque a tabela lê de duas: as
           linhas de vaga aberta saem do outlook e as de "Planejado" do orçado.
           Antes ela citava uma só, e quem lesse concluiria que a tabela inteira
           vinha daquela (regra 5). */
        : '<span class="nn-tag legenda-mes" title="' + esc(
            'Cada coluna é um mês de fechamento, e as cores marcam o que vence agora: ' +
            'vermelho é o mês vigente, âmbar o seguinte.\n\n' +
            'As linhas de vaga aberta mostram quando o DRH espera hoje que elas fechem; ' +
            'a linha "Planejado", quando o orçamento previu.\n' +
            'Na planilha: "' + (rots.mesOut || 'Mês de Fechamento') + '" e "' +
            (rots.plan || 'Mês de Fechamento Planejamento') + '", nessa ordem.' +
            (semPrev ? '\n\n' + semPrev + ' das ' + A.vagas + ' vagas abertas sem mês de fechamento.'
                     : '\n\nTodas as ' + A.vagas + ' vagas abertas têm mês de fechamento.')) + '">' +
            '<i class="pt-hoje"></i>mês vigente<i class="pt-prox"></i>mês seguinte</span>') +
      (opcTodos ? '' : legendaDelta(corpo.indexOf('dlt menos') >= 0)) +
      caixasLocais('tp') + '</div>' +
    minisPopulacao(A.lista || []) +
    '<div class="card"><div class="tblwrap">' +
    '<table class="narrow vagas-tbl tempo-tbl"><thead><tr>' +
    '<th class="l">Cliente' + (opcTodos ? '' : ' <i class="th-sub">(planejado)</i>') + '</th>' +
      A.colsMes.map(m => '<th class="' + cls(m) + '">' + esc(rotuloMesR(m)) + '</th>').join('') +
      '<th>Total</th></tr></thead><tbody>' + corpo +
    '</tbody></table></div>' + rodapeMes(A) + '</div>';
}

/* ═══════════════════════════════════════ O PAINEL DO CLIENTE (Fábio, 08/10/2026)
   O que a gaveta de "Vagas abertas" mostra, na ordem do desenho que ele mandou:

     1. os MOTIVOS DA CONTRATAÇÃO, em pastilhas, mais o total
     2. PREVISÃO DE FECHAMENTO — modalidade (as três famílias) × mês, nas mesmas
        colunas da tabela de fora
     3. EM PROCESSO DE SELEÇÃO — o funil da coluna C, com a repartição por
        modalidade embaixo de cada etapa
     4. CAPTAÇÃO — interno × externo, com barra e a mesma repartição

   ⚠️ OS NOMES DAS ETAPAS SÃO OS DA COLUNA C, não os do desenho. O rascunho
   trazia "Hunting" e "Etapa Técnica"; a planilha escreve "Em Etapa Inicial" e
   "Em Processo". Rebatizar aqui seria inventar uma classificação por cima da do
   DRH (regra 3) e, pior, faria o painel e o filtro "Funil" chamarem a mesma
   coisa por nomes diferentes. Se o DRH adotar os outros nomes, eles mudam na
   planilha e chegam aqui sozinhos.

   ⚠️ A CAPTAÇÃO É A DA VAGA (coluna X), não a dos candidatos. São duas colunas
   com o mesmo nome em lugares diferentes da rampa, e esta é a que o resto da
   subaba já usa — misturar as duas daria dois números "interno" diferentes na
   mesma tela. Vaga sem a coluna preenchida não é empurrada para nenhum lado:
   conta em "sem classificação", que aparece quando existe. */
function painelCliente(c, A) {
  const vs = c.vagas || [];
  if (!vs.length) return '<div class="pj-vazia">Nenhuma vaga aberta.</div>';
  const famR = {clt: 'CLT', est: 'Estágio', bol: 'Bolsista'};
  const porFam = lista => ['clt', 'est', 'bol']
    .map(k => ({k: k, r: famR[k], n: lista.filter(v => famVagaR(v.mod) === k).length}))
    .filter(x => x.n);
  const detFam = lista => porFam(lista).map(x => x.r + ' ' + x.n).join(' · ');

  /* 1. motivos */
  const mot = {};
  vs.forEach(v => { const k = (v.motivo || '').trim() || 'Sem motivo registrado';
    mot[k] = (mot[k] || 0) + 1; });
  const chips = Object.keys(mot).sort((a, b) => mot[b] - mot[a])
    .map(k => '<span class="pc-chip"><b>' + mot[k] + '</b>' + esc(k) + '</span>').join('') +
    '<span class="pc-chip tot"><b>' + vs.length + '</b>Total</span>';

  /* 2. captação da VAGA (coluna X), ao lado dos motivos — pedido do Fábio
     (14/10/2026), a partir do desenho: motivos · | · interno/externo · | · funil.
     ⚠️ É a captação da VAGA, não a dos candidatos: são duas colunas com o mesmo
     nome em lugares diferentes da rampa, e misturá-las daria dois números
     "interno" diferentes na mesma tela. */
  const grupo = alvo => vs.filter(v => chaveSen(v.fonte) === alvo);
  const int = grupo('interno'), ext = grupo('externo');
  const semCapt = vs.length - int.length - ext.length;
  const mini = (n, rot, cls, dica) => '<span class="pc-mini ' + cls + '" title="' +
    esc(dica) + '"><b>' + n + '</b>' + esc(rot) + '</span>';
  const capt = mini(int.length, 'Interno', 'i',
      'Vagas a serem preenchidas com gente de casa' +
      (detFam(int) ? ' — ' + detFam(int) : '') + '.') +
    mini(ext.length, 'Externo', 'e',
      'Vagas a serem preenchidas com alguém vindo do mercado' +
      (detFam(ext) ? ' — ' + detFam(ext) : '') + '.') +
    (semCapt ? mini(semCapt, 'sem captação', 'x',
      'Vagas que ainda não foram classificadas entre interna e externa.') : '');

  /* 3. o funil da coluna C, em SETAS — a etapa é um passo de um caminho, e é
     assim que ele é desenhado no resto do painel (workflow da subaba, Novos
     Negócios).

     ⚠️ E AGORA NO MESMO DESENHO DELAS (Fábio, 22/10/2026). Até aqui a seta da
     gaveta era um chevron próprio, de fundo creme sobre o papel da gaveta: o
     bico existia no clip-path e não se via, então os três passos liam-se como
     três números soltos. O desenho passou a ser o das classes globais
     (wf-fluxo / wf-item / wf-seta), as mesmas de Novos Negócios e do workflow
     logo acima — nos três lugares a seta é um passo de um caminho, e desenho
     diferente para a mesma ideia ensina que são coisas diferentes.
     Muda só o tamanho, que o CSS escopado ajusta: a gaveta é um quadro dentro
     de uma linha de tabela, não a subaba inteira.

     ⚠️ MAS ELAS NÃO SÃO BOTÃO, e isso tem de aparecer: span, cursor de ajuda e
     nenhuma reação no hover. A seta do workflow troca a tabela de baixo; esta
     só conta. Controle que não responde ensina a não clicar nos que respondem —
     a mesma razão de o cabeçalho de "Vagas críticas" não ser clicável.

     ⚠️ A ORDEM É rótulo → número, como no workflow: antes o número vinha em
     cima e a etapa embaixo, e o que se lia de relance era o número sem saber
     de quê.

     ⚠️ Os nomes são os da coluna C, nunca os do desenho: rebatizar faria o
     painel e o filtro "Funil" chamarem a mesma coisa por nomes diferentes
     (regra 3). Etapa zerada mantém o lugar — é o que diz que ela existe e está
     vazia.
     ⚠️ "Contratado" SÓ ENTRA COM `A.todos` (25/11/2026). Sem a flag, a
     população da gaveta é só em processo e Contratado estruturalmente não
     deveria aparecer nela; tirá-lo era decoração. Com a flag, a gaveta pode
     ter vaga já fechada — e escondê-la aqui faria a soma das setas ficar
     abaixo do total da gaveta, sem nada explicando a diferença (regra 4). */
  const etapas = (A.todos ? ORDEM_FUNIL : ORDEM_FUNIL.filter(e => e !== 'Contratado'))
    .map(e => ({r: e, l: vs.filter(v => v.funil === e)}));
  const semFunil = vs.filter(v => !v.funil).length;
  const funil = '<div class="wf-fluxo wf-funil">' +
    etapas.map(x => '<div class="wf-item" style="--wf:' + corFunil(x.r) + '">' +
      '<span class="wf-seta" title="' +
      esc((DICA_FUNIL[x.r] ? DICA_FUNIL[x.r] + '\n\n' : '') +
      x.r + ': ' + plural(x.l.length, 'vaga') +
      (detFam(x.l) ? '\n' + detFam(x.l) : '')) + '">' +
      '<span class="wf-rot">' + esc(x.r) + '</span>' +
      '<span class="wf-n">' + x.l.length + '</span></span></div>').join('') +
    (semFunil ? mini(semFunil, 'sem etapa', 'x',
      'Vagas que ainda não foram posicionadas em nenhuma etapa do funil.') : '') +
    '</div>';

  /* 4. previsão de fechamento: família × mês, nas colunas da tabela de fora.
     ⚠️ A MODALIDADE ABRE A LISTA DE VAGAS (Fábio, 14/10/2026) — é a mesma
     gaveta que "Vagas planejadas" e "Contratadas" já tinham, e faltava aqui.
     O mecanismo é o do `tabelaMes`: grupo `pj`, chave `tp|cliente|modalidade` e
     `data-dono` apontando para a linha do cliente, para fechar o cliente levar
     a lista junto. Reusar o delegado em vez de escrever outro é o que mantém as
     três gavetas abrindo igual. */
  const cols = A.colsMes;
  /* a MESMA leitura de mês da tabela de fora — `mesDeVaga`, compartilhada com
     `abertas()`. Repetir a definição aqui é o que faria as parcelas do painel
     não fecharem com a linha do cliente logo acima (regra 4). */
  const mesDoOut = v => mesDeVaga(v, A.todos);
  const linhasFam = ['clt', 'est', 'bol'].map(k => {
    const l = vs.filter(v => famVagaR(v.mod) === k);
    return {k: k, r: famR[k], n: l.length, vagas: l,
            por: cols.map(m => l.filter(v => mesDoOut(v) === m).length)};
  }).filter(x => x.n);
  const prev = '<div class="pc-bloco"><h4>Previsão de fechamento' +
      '<span>clique na modalidade para ver as vagas</span></h4>' +
    '<table class="pc-tab"><thead><tr><th class="l">Modalidade</th>' +
      cols.map(m => '<th>' + esc(rotuloMesR(m)) + '</th>').join('') +
      '<th>Total</th></tr></thead><tbody>' +
    linhasFam.map(x => {
      const ch = 'tp|' + c.cli + '|' + x.k;
      const aberta = !!est.pjAberto[ch];
      const atr = ' data-exp="pj" data-cli="' + esc(ch) + '" data-dono="' +
        esc('tp|' + c.cli) + '"';
      return '<tr><td class="l"><button type="button" class="cli-btn pj-btn"' + atr +
          ' aria-expanded="' + aberta + '" title="' + esc('Ver as ' +
          plural(x.n, 'vaga') + ' de ' + x.r) + '">' + esc(x.r) + '</button></td>' +
        x.por.map(n => '<td>' + (n || VZR) + '</td>').join('') +
        '<td>' + x.n + '</td></tr>' +
        '<tr class="pj-exp"' + atr + (aberta ? '' : ' hidden') +
          '><td colspan="' + (cols.length + 2) + '">' + listaVagas(x.vagas) +
          '</td></tr>';
    }).join('') +
    '</tbody></table></div>';

  /* ⚠️ O FUNIL GANHOU A LINHA INTEIRA (22/10/2026), e isso ajusta o arranjo de
     14/10 em vez de desfazê-lo. Lá os três blocos empilhados com moldura
     própria viraram uma linha só porque eram o mesmo conteúdo em três vezes a
     altura; o que sobe aqui é uma linha, não três, e as setas no tamanho do
     workflow não cabem ao lado das pastilhas sem espremer. Motivos e captação
     continuam juntos — são contagens da mesma forma, e é delas que o separador
     fala. O segundo separador saiu: sem vizinho à direita ele ficava pendurado
     no fim da linha. */
  return '<div class="pc-wrap"><div class="pc-linha">' + chips +
    '<span class="pc-sep"></span>' + capt + '</div>' + funil + prev + '</div>';
}

/* ⚠️ O DELTA É UMA FLAG, NÃO UMA COLUNA (Fábio, 08/10/2026). Coluna nova numa
   tabela que já tem um mês por coluna empurraria o mês mais distante para fora
   da tela; e o delta não é uma medida mensal, é o saldo da linha.
   Tailspin = o plano previa mais do que está aberto (sobra de plano); negativo
   = há mais vaga aberta do que o orçamento previu. Zero não desenha nada —
   flag que aparece sempre deixa de ser flag. */
function bandDelta(plan, aberto) {
  if (plan == null || !isFinite(plan)) return '';
  const d = plan - aberto;
  if (!d) return '';
  return '<span class="dlt ' + (d > 0 ? 'mais' : 'menos') + '" title="' + esc(
    'Planejado ' + plan + ' · aberto ' + aberto + ' · diferença ' +
    (d > 0 ? '+' : '') + d) + '">' + (d > 0 ? '▲' : '▼') + Math.abs(d) + '</span>';
}

/* ⚠️ FLAG SEM LEGENDA É ENIGMA. O ▲7 ao lado do total não diz, sozinho, de que
   subtração ele é — e o tooltip não conta para quem só passa os olhos. A
   legenda fica no título da seção, ao lado da do semáforo, e usa as duas
   próprias flags em vez de descrevê-las por extenso. */
/* ⚠️ A METADE DO ▼ SAIU DA LEGENDA (Fábio, 08/10/2026) — e a flag continua
   existindo na tabela. Ela já tinha virado condicional por ocupar espaço para
   explicar um símbolo que não estava na tela; agora não sai nem quando está. O
   que ela significa segue no `title` desta legenda e no tooltip da própria
   flag, que imprime a subtração inteira.
   `temMenos` continua chegando, inerte: devolver a metade é apagar o `false`. */
function legendaDelta(temMenos) {
  return '<span class="nn-tag legenda-dlt" title="' + esc(
    'Diferença entre o que o orçamento planejou e o que está aberto hoje, na ' +
    'mesma linha. Vale para o cliente, para cada projeto e para o total.\n' +
    '▼ em vermelho é o contrário: mais vaga aberta do que o orçamento previu.') + '">' +
    /* ⚠️ O RÓTULO É "FECHADAS" POR DECISÃO DO FÁBIO (08/10/2026), e o número
       continua sendo `planejado − aberto`. Nem toda vaga que saiu do "aberto"
       foi contratada: há as encerradas sem contratação, que entram aqui junto.
       O tooltip da flag imprime a subtração inteira, que é onde isso se
       confere — o rótulo é o nome que o negócio dá, não a definição. */
    '<span class="dlt mais">▲</span>Fechadas' +
    '</span>';
}

/* ⚠️ O RODAPÉ DESTA TABELA SAIU (Fábio, 08/10/2026). Ele trazia duas coisas: o
   "N das M já com candidato em processo" do mês vigente e a dica de clicar no
   cliente. A primeira é a mesma leitura do funil, que tem seção própria logo
   abaixo; a segunda já está no `title` do botão do cliente e no cursor. A
   função fica, vazia, porque é ela que o `blocoTempo` chama — e porque devolver
   a frase é escrever uma linha, não reescrever a tabela. */
function rodapeMes(A) {
  return '';
}

/* ═══════════════════════════════════════ O PLANEJADO DE UM CLIENTE
   A linha que abre embaixo do nome (Fábio, 07/10/2026): quantas vagas o
   orçamento previu para aquele cliente, repartidas por modalidade, e quanto do
   plano já foi fechado.

   ⚠️ A BARRA COMPARA PLANO COM PLANO, não plano com a tabela de cima. O
   denominador é o que foi planejado para o cliente; o numerador, as planejadas
   que já fecharam. Medir contra as vagas abertas de hoje misturaria duas
   contagens diferentes e daria percentual sem sentido — e a legenda escreve a
   fração por extenso para ninguém ter de adivinhar qual é qual (regra 4). */
/* ⚠️ A CONTA QUE FALTAVA — e ela é obrigatória, não enfeite (regra 4).
   "faltam 17" ao lado de uma linha que diz "15 vagas abertas" parece erro, e o
   Fábio leu como erro. Não era: os dois números medem coisas diferentes e
   divergem por DOIS motivos distintos, que precisam aparecer separados.

     Northwind · 22 planejadas = 5 fechadas + 15 em processo + 2 ENCERRADAS
                15 abertas hoje, todas no plano
       → "faltam 17" inclui 2 que não vão mais ser entregues.

     Orion ·  7 planejadas = 2 fechadas + 5 em processo
                14 abertas hoje, das quais só 5 estão no plano
       → as outras 9 nasceram fora do orçamento (sem mês planejado).

   Por isso o texto reparte o que falta e, na linha seguinte, reconcilia com o
   total de vagas abertas da tabela de cima. */
function contaPlano(c) {
  /* ⚠️ Só aparece quando há o que explicar. Com `faltam` igual ao Total da linha
     de cima, esta frase diria o óbvio — e ruído ao lado de um número é o que
     faz a gente parar de ler as notas que importam. */
  const p = c.plano, fora = c.tot - p.proc;
  if (!c.tot || !fora) return '';
  const b = n => '<b>' + n + '</b>';
  return 'Das ' + b(c.tot) + ' vagas abertas hoje, ' + b(p.proc) + ' ' +
    (p.proc === 1 ? 'está' : 'estão') + ' no plano e ' + b(fora) + ' não ' +
    (fora === 1 ? 'tem' : 'têm') + ' mês planejado.';
}

function painelPlano(c) {
  const p = c.plano;
  if (!p) return '<div class="pl-exp vazia">Nenhuma vaga de <b>' + esc(c.cli) +
    '</b> tem mês planejado na planilha — o orçamento não chega até aqui.</div>';
  const cel = (n, l) => '<span' + (l === 'Total' ? ' class="tot"' : '') + '><i>' +
    (n || 0) + '</i>' + l + '</span>';
  const feito = p.tot ? p.fech / p.tot * 100 : 0;
  /* a coluna da direita (Fábio, 07/10/2026): o espaço ao lado da barra estava
     vazio e é onde cabe a resposta seguinte — de que projetos é esse plano.
     Cada linha traz o nome, quantas vagas e, na barrinha, o quanto já fechou:
     é o mesmo par planejado/fechado do painel inteiro, só que repartido. */
  const projs = (p.lista || []).map(x =>
    '<div class="pl-proj"' + (x.variantes ? ' title="' + esc(
      'A planilha escreve este projeto de ' + x.variantes.length + ' jeitos; as ' +
      'linhas foram somadas numa só:\n· ' + x.variantes.join('\n· ')) + '"' : '') + '>' +
    '<span class="pl-proj-n"' + (x.variantes ? ' data-junt="1"' : '') + '>' +
      esc(x.proj) + '</span>' +
    '<span class="pl-proj-b"><i style="width:' +
      (x.tot ? Math.min(x.fech / x.tot * 100, 100) : 0).toFixed(1) + '%"></i></span>' +
    '<span class="pl-proj-q" title="' + esc(x.fech + ' de ' + x.tot + ' já ' +
      (x.tot === 1 ? 'fechada' : 'fechadas')) + '"><b>' + x.tot + '</b>' +
      (x.tot === 1 ? ' vaga' : ' vagas') + '</span></div>').join('');

  return '<div class="pl-exp">' +
    '<div class="pl-col">' +
      '<div class="pl-exp-t">Planejado para ' + esc(c.cli) + '</div>' +
      '<div class="pl-exp-nums">' + cel(p.clt, 'CLT') + cel(p.est, 'Estágio') +
        cel(p.bol, 'Bolsista') + cel(p.tot, 'Total') + '</div>' +
      /* a barra mostra a repartição inteira: fechadas, encerradas sem
         contratação e o trilho vazio, que é justamente o que falta */
      '<div class="pl-bar" role="img" aria-label="' + esc(p.fech + ' de ' + p.tot +
        ' planejadas já fechadas, ' + p.enc + ' encerradas sem contratação, ' +
        p.proc + ' ainda em processo') + '">' +
        '<i class="ok" style="width:' + Math.min(feito, 100).toFixed(1) + '%"></i>' +
        (p.enc ? '<i class="enc" style="width:' +
          (p.enc / p.tot * 100).toFixed(1) + '%"></i>' : '') + '</div>' +
      '<div class="pl-exp-leg"><b>' + p.fech + '</b> de <b>' + p.tot + '</b> ' +
        (p.tot === 1 ? 'planejada já fechada' : 'planejadas já fechadas') +
        ' <span>(' + pct(p.fech, p.tot) + ')</span>' +
        (p.enc ? ' e <b>' + p.enc + '</b> encerrada' + (p.enc === 1 ? '' : 's') +
          ' sem contratação' : '') + '</div>' +
      /* "faltam" conta SÓ o que ainda está em processo. Somando as encerradas,
         como fazia até 07/10/2026, o número brigava com o total de vagas
         abertas da linha de cima e era lido como erro — as encerradas não vão
         mais ser entregues, então não faltam: acabaram. */
      '<div class="pl-exp-falta">' + (p.proc
        ? (p.proc === 1 ? 'falta ' : 'faltam ') + '<b>' + p.proc + '</b>'
        : 'nada em aberto deste plano') + '</div>' +
      (contaPlano(c) ? '<div class="pl-exp-conta">' + contaPlano(c) + '</div>' : '') +
    '</div>' +
    '<div class="pl-col pl-projs">' +
      '<div class="pl-exp-t">Por projeto<span>barra = o que já fechou</span></div>' +
      projs + '</div>' +
  '</div>';
}

/* ═══════════════════════════════════════ A ANÁLISE
   Pedido do Fábio (07/10/2026): um quadro recolhido, abaixo da tabela do tempo,
   que ao abrir conta o que está acontecendo com as vagas de cada cliente — com
   o exemplo "a Fabrikam tem 26 vagas no total, com contratações até o mês X; no
   mês Y fecharam tantas e tantas foram remanejadas para o mês seguinte".

   ⚠️ O TEXTO É GERADO, NUNCA ESCRITO. Frase fixa aqui vira mentira na semana
   seguinte, e ninguém reabre um parágrafo para conferir se ainda vale. Cada
   observação só sai quando se aplica — ele próprio disse "cada caso é um caso":
   cliente sem atraso não ganha frase de atraso, e cliente fora do orçamento não
   ganha frase sobre o plano.

   ℹ️ O remanejamento sai da planilha, não de um histórico nosso: é a diferença
   entre a coluna A (mês orçado) e a B (mês esperado hoje), vaga a vaga. */
function frasesAnalise(a) {
  const b = n => '<b>' + n + '</b>';
  const f = [];
  if (a.planTot) {
    /* concordância: "0 já fecharam, 1 seguem em processo" soa a texto montado
       por máquina, e texto que soa automático deixa de ser lido */
    const fe = !a.fech ? 'Nenhuma fechou' : b(a.fech) + (a.fech === 1 ? ' já fechou' : ' já fecharam');
    const pr = !a.proc ? 'nenhuma segue em processo'
      : b(a.proc) + (a.proc === 1 ? ' segue' : ' seguem') + ' em processo';
    const en = !a.enc ? '' : ' e ' + b(a.enc) +
      (a.enc === 1 ? ' foi encerrada' : ' foram encerradas') + ' sem contratação';
    f.push('Tem ' + b(a.planTot) + ' vaga' + (a.planTot === 1 ? '' : 's') +
      ' no orçamento, com fechamento previsto ' +
      (a.de === a.ate ? 'em ' + b(rotuloMesR(a.de))
        : 'de ' + b(rotuloMesR(a.de)) + ' a ' + b(rotuloMesR(a.ate))) + '. ' +
      fe + ', ' + pr + en + '.');
  } else {
    f.push('Nenhuma vaga deste cliente tem mês planejado na planilha — ' +
      'o orçamento não chega até aqui, e as ' + b(a.abertas) +
      ' vagas abertas não têm contra o que ser comparadas.');
  }
  if (a.remanej.length) {
    /* agrupa por par de meses: "3 de out/26 para nov/26" lê melhor que três
       frases iguais, e a lista de vaga + modalidade é o que ele pediu */
    const por = {};
    a.remanej.forEach(r => { (por[r.de + '>' + r.para] = por[r.de + '>' + r.para] || []).push(r); });
    f.push(Object.keys(por).sort().map(k => {
      const g = por[k], de = k.split('>')[0], para = k.split('>')[1];
      const dir = de < para ? 'adiada' : 'antecipada';
      /* vaga + modalidade repetidas viram "2× Nome · CLT": o par se repete
         porque são requisições diferentes do mesmo cargo, e listar o mesmo
         texto duas vezes faz parecer erro de montagem */
      const c = {};
      g.forEach(r => { const t = (r.vaga || '—') + ' · ' + (r.mod || '—');
        c[t] = (c[t] || 0) + 1; });
      return b(g.length) + ' vaga' + (g.length === 1 ? '' : 's') + ' ' + dir +
        (g.length === 1 ? '' : 's') + ' de ' + b(rotuloMesR(de)) + ' para ' +
        b(rotuloMesR(para)) + ' <span class="an-lista">(' +
        Object.keys(c).sort().map(t => (c[t] > 1 ? c[t] + '× ' : '') + esc(t))
          .join(' · ') + ')</span>';
    }).join('; ') + '.');
  }
  if (a.atrasadas) {
    f.push(b(a.atrasadas) + ' vaga' + (a.atrasadas === 1 ? '' : 's') +
      ' passou' + (a.atrasadas === 1 ? '' : 'ram') + ' do mês planejado e segue' +
      (a.atrasadas === 1 ? '' : 'm') + ' em processo.');
  }
  if (a.cara.length) {
    const c = {};
    a.cara.forEach(r => { const t = (r.vaga || '—') + ' · ' + (r.mod || '—');
      c[t] = (c[t] || 0) + 1; });
    f.push(b(a.cara.length) + ' vaga' + (a.cara.length === 1 ? '' : 's') +
      ' marcada' + (a.cara.length === 1 ? '' : 's') + ' pelo DRH como <i>' +
      CARA_GOL + '</i> ' +
      '<span class="an-lista">(' + Object.keys(c).sort()
        .map(t => (c[t] > 1 ? c[t] + '× ' : '') + esc(t)).join(' · ') + ')</span>.');
  }
  if (a.fechNoMes) {
    f.push('No mês vigente ' + (a.fechNoMes === 1 ? 'fechou ' : 'fecharam ') +
      b(a.fechNoMes) + ' vaga' + (a.fechNoMes === 1 ? '' : 's') + '.');
  }
  if (a.planTot && a.semPlano > 0) {
    f.push(b(a.semPlano) + ' das ' + b(a.abertas) + ' vagas abertas hoje não ' +
      (a.semPlano === 1 ? 'tem' : 'têm') + ' mês planejado — nasceram fora do orçamento.');
  }
  return f;
}

/* ⚠️ A ANÁLISE POR CLIENTE SAIU DA TELA em 22/10/2026 — "substitui análise das
   vagas por cliente por Vagas Críticas". O código fica, com o nome dizendo que
   ninguém o chama, porque é ele que responde "faltam 17 × 15 abertas" e porque
   `analiseClientes()` continua sendo calculado em `abertas()`: devolvê-la é
   trocar uma chamada. Mesma convenção do `blocoModalidadeDesativado`. */
function blocoAnaliseDesativada(A) {
  if (!A.analise || !A.analise.length) return '';
  const on = est.analiseAberta;
  return '<div class="an-wrap">' +
    '<button type="button" class="an-btn" data-an="analiseAberta" aria-expanded="' + on + '">' +
      '<span class="odot"></span>Análise das vagas por cliente' +
      '<span class="nn-tag">' + A.analise.length + ' cliente' +
      (A.analise.length === 1 ? '' : 's') + ' no filtro</span></button>' +
    '<div class="card an-card"' + (on ? '' : ' hidden') + '>' +
      A.analise.map(a => '<div class="an-cli"><h4>' + esc(a.cli) + '</h4><ul>' +
        frasesAnalise(a).map(t => '<li>' + t + '</li>').join('') + '</ul></div>').join('') +
      '<p class="nota">Tudo aqui é calculado da planilha desta semana. ' +
      '<b>Adiada</b> ou <b>antecipada</b> é a vaga cujo mês esperado hoje ' +
      'mudou em relação ao que o orçamento previu.</p>' +
    '</div></div>';
}

/* ⚠️ A CHAVE DO ESTADO VEM DO PRÓPRIO BOTÃO, e isso não é zelo: até 22/10 o
   handler fazia `est.analiseAberta = !est.analiseAberta` para QUALQUER
   `.an-btn` da página. Com um segundo recolhível desse tipo — as Vagas críticas
   —, abrir um alternaria o estado do outro, e calado. É exatamente o defeito que
   o `[data-fold]` da carteira de Novos Negócios teve em 14/10. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button.an-btn');
  if (!b) return;
  const k = b.dataset.an || 'analiseAberta';
  est[k] = !est[k];
  b.setAttribute('aria-expanded', est[k]);
  const card = b.nextElementSibling;
  if (card) card.hidden = !est[k];
});

/* ═══════════════════════════════════════════════ VAGAS CRÍTICAS (coluna Q)
   Pedido do Fábio (22/10/2026): no lugar da análise por cliente, uma tabela no
   MESMO formato de "Todas as vagas", só com as vagas de criticidade `Alta`,
   recolhida e abrindo no clique como a análise abria.

   ⚠️ O VALOR COMPARADO MORA NUMA CONSTANTE DOS DOIS LADOS (`CRIT_ALTA`, aqui e
   no `gen_rampa.py`) e a comparação é por CHAVE NORMALIZADA, nunca por
   igualdade de texto. Se o DRH escrever "ALTA" num dia, a igualdade exata
   esvaziaria a tabela sem nada avisar — e o gerador grita no relatório em vez
   de o painel zerar em silêncio. É a mesma montagem do `FUNIL_CARA_GOL`.

   ⚠️ E A POPULAÇÃO É A DO FILTRO INTEIRO, não a das vagas abertas. "No mesmo
   formato da tabela Todas as vagas" é o que ele pediu, e aquela tabela mostra a
   base inteira; restringir às abertas esconderia a crítica que já foi encerrada
   sem contratação, que é justamente a que interessa a quem olha criticidade.
   Por isso o rótulo imprime as duas contagens: 18 de 308 não é o mesmo
   universo das tabelas acima, e número sem universo declarado se lê como erro
   (regra 4). */
const CRIT_ALTA = 'Alta';
const chaveCrit = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().trim();
const ehCritica = v => chaveCrit(v.crit) === chaveCrit(CRIT_ALTA);

function blocoCriticas(vs) {
  const base = vs || VAGAS;
  /* ⚠️ SÓ AS CRÍTICAS QUE AINDA ESTÃO EM JOGO (Fábio, 22/10/2026: "deve
     aparecer só o que for classificada como alta E estiver aberta"). A primeira
     versão mostrava as 18 da base, e as 3 que já saíram do radar — 1 fechada e
     2 encerradas — não são pergunta de quem olha criticidade: o bloco existe
     para dizer o que dói não preencher AGORA.

     ⚠️ "ABERTA" AQUI É `EM_PROCESSO`, a mesma definição da tabela logo acima, e
     não o rótulo da pastilha. A pastilha escreve "Aberta" só para
     `Em andamento`; a ANTECIPADA também está sendo trabalhada — é vaga
     acordada com o cliente que ainda não tem requisição —, e o passo do
     workflow chamado "Vagas abertas" conta as duas. Usar o predicado que já
     existe, em vez de escrever um segundo, é o que impede este bloco de
     discordar da tabela de cima por vocabulário. São 15, não 12. */
  const emProc = base.filter(EM_PROCESSO);
  /* ⚠️ ORDEM PRÓPRIA, POR CLIENTE (Fábio, 22/10/2026: "ordena/agrupa as vagas
     por cliente para ficar mais organizado"), e NÃO o `ordenarVagas` da tabela
     de baixo. São 15 linhas de três clientes: agrupadas, a leitura é "o que a
     Northwind tem de crítico"; na ordem global de "Todas as vagas" elas sairiam
     intercaladas e o bloco perderia o que ele tem de útil.
     O cliente com mais críticas vem primeiro — é por onde se começa a olhar —,
     e dentro dele a ordem é a do nome da vaga, que não muda de uma semana para
     a outra. */
  const crt = emProc.filter(ehCritica);
  const nCli = {};
  crt.forEach(v => { nCli[v.cli] = (nCli[v.cli] || 0) + 1; });
  const cr = crt.slice().sort((a, b) =>
    (nCli[b.cli] - nCli[a.cli]) ||
    String(a.cli || '').localeCompare(String(b.cli || ''), 'pt-BR') ||
    String(a.vaga || '').localeCompare(String(b.vaga || ''), 'pt-BR'));
  const fora = base.filter(v => ehCritica(v) && !EM_PROCESSO(v));
  const on = est.critAberta;
  const temCol = base.some(v => v.crit);
  return '<div class="an-wrap">' +
    '<button type="button" class="an-btn" data-an="critAberta" aria-expanded="' + on + '"' +
      /* ⚠️ A RESSALVA SOBRE A COMPLEXIDADE SAIU DAQUI JUNTO COM A COLUNA. Ela
         existia para desfazer uma confusão que o próprio desenho criava; sem a
         coluna, não há o que desfazer — e explicação que só serve para
         consertar o layout é sinal de que o layout é que estava errado. */
      ' title="' + esc('Vagas que o DRH marcou como criticidade ALTA na coluna Q '
        + 'da rampa E que ainda estão sendo trabalhadas (em andamento ou '
        + 'antecipadas), agrupadas por cliente.'
        + (fora.length ? '\n\n' + plural(fora.length, 'vaga') + ' crítica' +
            (fora.length === 1 ? '' : 's') + ' já fechada' +
            (fora.length === 1 ? '' : 's') + ' ou encerrada' +
            (fora.length === 1 ? '' : 's') + ' ficam de fora: ' +
            fora.map(v => v.vaga + ' (' + (SIT_CURTO[v.sit] || v.sit) + ')')
                .join(' · ') : '')) + '">' +
      '<span class="odot"></span>Vagas críticas' +
      '<span class="nn-tag">' + cr.length + ' de ' + emProc.length +
        ' em processo</span>' +
    '</button>' +
    '<div class="card an-card"' + (on ? '' : ' hidden') + '>' +
      (cr.length
        /* ⚠️ O CABEÇALHO AQUI NÃO É CLICÁVEL, e é de propósito: a ordenação de
           "Todas as vagas" mora num estado só (`est.ordC`/`est.ordD`), e dois
           cabeçalhos escrevendo nele fariam clicar num reordenar o outro — sem
           nada na tela explicando. Esta tabela segue a ordem escolhida lá, que
           é o que mantém as duas lendo-se uma contra a outra; o `↕` fica de
           fora porque controle que não responde ensina a não clicar nos que
           respondem. */
        ? '<div class="tw crit-tab"><table>' +
            '<thead><tr>' + COLS_CRIT.map(c =>
              '<th' + (c.n ? ' class="n"' : '') + (c.h ? ' title="' + esc(c.h) + '"' : '') +
              '>' + c.r + '</th>').join('') + '</tr></thead>' +
            '<tbody>' + linhasVagas(cr, COLS_CRIT, v => v.cli) +
            '</tbody></table></div>'
        : '<div class="vazio">' + (temCol
            ? 'Nenhuma vaga de criticidade ' + CRIT_ALTA + ' em processo neste '
              + 'filtro.' + (fora.length ? ' ' + plural(fora.length, 'crítica')
                + ' já fechada ou encerrada ficam de fora.' : '')
            : 'A coluna "Criticidade da Vaga" não veio preenchida nesta '
              + 'planilha.') + '</div>') +
    '</div></div>';
}

/* ⚠️ O CLIQUE DA LINHA CRÍTICA É DELEGADO, e RECORTADO em `.crit-tab`. Delegado
   porque o bloco é remontado a cada filtro, e um `onclick` por elemento morreria
   com ele; recortado porque "Todas as vagas" já liga o seu próprio `onclick` nas
   linhas dela — sem o recorte, clicar lá dispararia os dois e a ficha abriria
   duas vezes. */
document.addEventListener('click', e => {
  const tr = e.target.closest && e.target.closest('.crit-tab tr.clic');
  if (tr && tr.dataset.req) abrirFicha(tr.dataset.req);
});

/* ═══════════════════════════════════════════════ NUVEM DE TECNOLOGIAS (coluna T)
   Pedido do Fábio (22/10/2026), "similar ao que fizemos em desligamentos".

   ⚠️ MAS ELA É DE OUTRA NATUREZA, e isso muda o que ela precisa. A nuvem dos
   desligamentos lê TEXTO LIVRE: por isso ela tem lista de palavras vazias, mapa
   de temas e a regra de contar uma vez por depoimento — tudo para não acabar
   medindo o vocabulário de quem escreveu a entrevista. Aqui a origem é um
   CAMPO: cada vaga tem um valor, escolhido pelo DRH. Não há o que filtrar nem
   o que interpretar, e inventar agrupamento por cima seria a regra 3.

   ⚠️ POR ISSO "Teste" E "Testes" SAEM SEPARADOS. A chave da casa (sem acento,
   sem caixa, sem espaço sobrando) junta grafia, não junta singular com plural —
   e decidir que são a mesma tecnologia é do DRH. O gerador nomeia o par no
   relatório e a nota do bloco diz isso na tela, em vez de o painel juntar
   calado (regra 4).

   ⚠️ E A COR É UMA FAMÍLIA SÓ, com o tom valendo o peso. Verde e vermelho ali
   significam sentimento, que é o corte da outra nuvem; aqui não há corte
   nenhum, e duas famílias fariam a cor significar uma categoria que não
   existe. */
const TONS_TEC = ['#8a4b00', '#C0661A', '#F7941D', '#E8B57A'];

/* ⚠️ RECOLHIDA POR PADRÃO (avaliação de UX, 2026-11-13): no passo "abertas" ela
   empilhava com "Vagas críticas" e o gráfico de linhas, forçando três trocas de
   leitura em sequência. Usa o `cabFold` que já existia pronto para isto — nenhum
   estado novo, nenhum listener novo.
   ⚠️ MAS A CONTAGEM SAI MESMO FECHADA (ajuste de 13/11/2026, mesma avaliação de
   UX). A primeira versão só calculava `itens` depois do `if (!est[chave])`, e
   fechada a pastilha virava "clique para abrir" sem dizer quantas tecnologias
   tem — ao contrário de "Apostas de conversões", que mostra o resumo mesmo
   fechada. A tabulação (`cont`/`rot`/`itens`) é só um laço sobre `vs`/`VAGAS`;
   o que de fato é caro — montar os `<span>` da nuvem e a nota — continua
   só rodando com a seção aberta. */
function nuvemTec(vs) {
  const chave = 'secNuvemTec';
  const base = vs || VAGAS;
  const cont = {}, rot = {};
  let semTec = 0;
  base.forEach(v => {
    const t = String(v.tec || '').trim();
    if (!t) { semTec++; return; }
    const k = chaveProj(t);
    cont[k] = (cont[k] || 0) + 1;
    /* o rótulo exibido é a grafia MAIS FREQUENTE, como no agrupamento de
       projetos: a origem escreve a mesma tecnologia de jeitos diferentes */
    (rot[k] || (rot[k] = {}))[t] = (rot[k][t] || 0) + 1;
  });
  const itens = Object.keys(cont).map(k => {
    const gs = Object.keys(rot[k]).sort((a, b) => rot[k][b] - rot[k][a]);
    return {k: k, rot: gs[0], variantes: gs.length > 1 ? gs : null, n: cont[k]};
  }).sort((a, b) => b.n - a.n || a.rot.localeCompare(b.rot, 'pt-BR'));

  const tagTec = itens.length + (itens.length === 1 ? ' tecnologia' : ' tecnologias');
  if (!est[chave]) return cabFold(chave, 'Tecnologias das vagas', tagTec, '');

  const comTec = base.length - semTec;
  let corpo;
  if (!itens.length) {
    corpo = '<div class="vazio">Nenhuma vaga deste filtro tem a ' +
      '<b>Principal Tecnologia</b> preenchida.</div>';
  } else {
    const max = itens[0].n, min = itens[itens.length - 1].n;
    /* ⚠️ A ESCALA É PELA RAIZ, como a da outra nuvem: proporcional ao número,
       "Web" (45) sairia 45 vezes maior que a cauda de 1 e o resto viraria letra
       ilegível. 15 a 46px é a mesma régua do bloco de desligamentos. */
    const tam = n => {
      const t = max === min ? 1
        : (Math.sqrt(n) - Math.sqrt(min)) / (Math.sqrt(max) - Math.sqrt(min));
      return (15 + t * 31).toFixed(1);
    };
    const tomDe = n => TONS_TEC[Math.min(TONS_TEC.length - 1,
      Math.floor((1 - (n - min) / (max - min || 1)) * TONS_TEC.length))];
    /* ⚠️ O MAIOR NO MEIO — em ordem decrescente simples a nuvem vira uma escada
       do canto superior esquerdo e perde o aspecto de nuvem. */
    const aoCentro = arr => {
      const out = [];
      arr.forEach((x, i) => { if (i % 2) out.unshift(x); else out.push(x); });
      return out;
    };
    /* ⚠️ O HINT É "<tecnologia> — N vagas", E SÓ ISSO (Fábio, 22/10/2026). Ele
       dizia "45 vagas de 195 com a tecnologia preenchida": o denominador vinha
       responder uma pergunta que ninguém fez ali — quem passa o mouse numa
       palavra quer saber o tamanho dela, não a cobertura da coluna. É a regra
       de 15/10 outra vez: o hint explica a coisa, não a procedência. */
    corpo = '<div class="nv-nuvem">' + aoCentro(itens).map(x =>
      '<span class="nv" style="font-size:' + tam(x.n) + 'px;color:' + tomDe(x.n) +
      '" title="' + esc(x.rot + ' — ' + plural(x.n, 'vaga') +
        (x.variantes ? '\nGrafias na planilha: ' + x.variantes.join(' · ') : '')) +
      '">' + esc(x.rot) + '</span>').join('') + '</div>';
  }
  /* ⚠️ A NOTA DE RODAPÉ E O "N DE M VAGAS" DO RÓTULO SAÍRAM (Fábio,
     22/10/2026) — e o que eles diziam NÃO foi apagado: desceu para o `title`
     da seção. A cobertura da coluna e o par "Teste / Testes" continuam sendo
     procedência que a regra 4 pede, mas nenhum número na tela os contradiz: a
     nuvem não promete cobrir todas as vagas, ela mostra as tecnologias que
     existem. Era nota explicando o que ninguém tinha perguntado. */
  /* ⚠️ A EXPLICAÇÃO VIRA NOTA VISÍVEL, não tooltip — com a seção já atrás de um
     clique extra, escondê-la também atrás de hover a tornaria praticamente
     invisível. O conteúdo é o mesmo de antes, só o lugar que mudou. */
  const nota = '<p class="nota">Coluna T da RAMPA GERAL, "Principal Tecnologia". '
    + 'Cada vaga entra uma vez, com o valor que o DRH escreveu; o tamanho e o tom '
    + 'são o número de vagas. Não há recorte por situação: entram as de todo o '
    + 'filtro.'
    + (semTec ? ' ' + plural(semTec, 'vaga') + ' de ' + base.length +
        (semTec === 1 ? ' está sem a coluna preenchida e não entra'
                      : ' estão sem a coluna preenchida e não entram') +
        ' na nuvem.' : '')
    + ' Grafias que diferem só pelo plural aparecem separadas, como a planilha '
    + 'as escreve — juntá-las é decisão do DRH.</p>';
  return cabFold(chave, 'Tecnologias das vagas', tagTec,
    '<div class="card">' + corpo + nota + '</div>');
}

/* ⚠️ AQUI É `render()`, e não esconder o nó como faz a análise logo acima. O
   corpo da seção recolhível nem chega a ser montado quando ela está fechada —
   são três tabelas e um cubo —, então não há nó para esconder. Delegado no
   `document` pelo motivo de sempre: o markup é refeito a cada filtro. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-secfold]');
  if (!b) return;
  const k = b.dataset.secfold;
  est[k] = !est[k];
  render();
});

/* ⚠️ INERTE desde 25/11/2026: as setas do workflow (`wfVagasHTMLDesativada`)
   saíram da tela, então `[data-wfvaga]` nunca mais existe no DOM. O listener
   fica — delegado no `document`, ele não custa nada parado — para o dia em
   que o workflow voltar não precisar de um segundo. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-wfvaga]');
  if (!b) return;
  est.wfVagas = b.dataset.wfvaga;
  render();
});

/* ═══════════════════════════════════════ A CURVA MENSAL, EM LINHAS
   No formato do gráfico do SG&A, que é onde este desenho já se provou: uma
   linha tracejada para o planejado, uma cheia para o outlook e uma marcada com
   pontos para o realizado. Aqui a unidade é VAGA, não dinheiro.

   ⚠️ Nada de 12 meses fixos. O gráfico do SG&A divide o eixo por `iw/11` porque
   o exercício dele tem doze meses; a janela da rampa tem o tamanho que o
   orçamento tiver, e hoje são quatro. Dividir por um número escrito à mão aqui
   daria um eixo errado no dia em que o DRH planejar o mês seguinte. */
function graficoLinhas(A) {
  const S = A.serie;
  if (!S || S.meses.length < 2) return '';
  const id = 'drh-svgCurva';
  /* duas entradas, não três: realizado e outlook são a MESMA linha, cortada no
     mês vigente — verde até aqui, laranja tracejado daqui em diante */
  const leg = [['Planejado', '#1565C0', 'tracejada'],
               ['Realizado — meses fechados', '#2E7D32', ''],
               ['Outlook — daqui em diante', '#F7941D', 'tracejada']];
  /* ⚠️ O PARÁGRAFO DE RODAPÉ SAIU (Fábio, 14/10/2026). Ele dizia de que coluna
     sai cada série, qual é a janela do eixo e por que realizado e outlook são
     uma linha só — tudo verdade, e tudo em seis linhas de miudinho embaixo de
     um gráfico que a legenda acima já nomeia. O que ele explicava foi para o
     `title` da seção, que é onde a pergunta nasce: quem duvida da série passa o
     mouse no nome dela.
     É a mesma limpeza das notas de 08/10 — nota que repete o que já se lê vira
     ruído, e ruído ao lado de um número ensina a não ler as notas que importam. */
  const dica = 'Quantas vagas fecham em cada mês, comparando três leituras da ' +
    'mesma rampa:\n' +
    '· Planejado: quantas o orçamento previu para aquele mês.\n' +
    '· Outlook: quantas o DRH espera hoje que fechem ali.\n' +
    '· Realizado: quantas de fato fecharam.\n\n' +
    'A janela é o ano corrente, esticada para cobrir mês de plano ou de outlook ' +
    'que caia fora dele.\n' +
    'Realizado e outlook são a MESMA linha: até o mês vigente vale o que fechou, ' +
    'daí em diante o que o DRH espera — vaga prevista para novembro e fechada em ' +
    'outubro conta em outubro.';
  return '<div class="sec-title sp" style="margin-top:18px" title="' + esc(dica) +
      '"><span class="odot"></span>' +
      'Curva mensal — planejado, outlook e realizado' +
      (S.temOut ? '' : '<span class="nn-tag pend-tag">sem a coluna de outlook</span>') +
    '</div>' +
    '<div class="card"><div class="cv-leg">' +
      leg.map(l => '<span><i style="background:' + l[1] + '"' +
        (l[2] ? ' class="tracejada"' : '') + '></i>' + l[0] + '</span>').join('') +
    '</div><div class="cv-box"><svg id="' + id + '" role="img" aria-label="' + esc(
      'Vagas por mês: planejado, outlook e realizado') + '"></svg>' +
      '<div class="cv-tip" id="drh-cvTip"></div></div></div>';
}

/* desenha depois de o HTML estar no DOM: o SVG precisa da largura do container */
function pintarCurva(A) {
  const svg = $('#drh-svgCurva'); if (!svg || !A.serie) return;
  const S = A.serie, n = S.meses.length;
  const box = svg.parentElement;
  const W = Math.max(box.clientWidth || 760, 300), H = W < 560 ? 230 : 280;
  const m = {t: 24, r: W < 560 ? 14 : 22, b: 30, l: W < 560 ? 34 : 44};
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const nums = a => a.filter(v => v != null);
  const alto = Math.max(...S.plan, ...nums(S.out), ...nums(S.real), 1);
  const passo = alto <= 10 ? 2 : alto <= 25 ? 5 : alto <= 60 ? 10 : 20;
  const topo = Math.ceil(alto / passo) * passo;
  const ticks = []; for (let v = 0; v <= topo; v += passo) ticks.push(v);
  const X = i => m.l + (n > 1 ? (iw / (n - 1)) * i : iw / 2);
  const Y = v => m.t + ih - (v / topo) * ih;
  /* ⚠️ `null` INTERROMPE A LINHA, não vale zero. Realizado e outlook são a
     mesma linha cortada no mês vigente: cada metade é `null` na metade do
     outro, e desenhar null como 0 faria a linha mergulhar até o eixo antes de
     sumir — exatamente a leitura errada ("não fechamos nada"). */
  const path = a => {
    let d = '', anterior = false;
    a.forEach((v, i) => {
      if (v == null) { anterior = false; return; }
      d += (anterior ? ' L' : ' M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1);
      anterior = true;
    });
    return d.trim();
  };
  /* o mês vigente separa o que já aconteceu do que é projeção, e sai do
     calendário como em todo o resto deste painel */
  const kHoje = chaveMesR(new Date());
  const iHoje = S.meses.indexOf(kHoje);
  let s = '';
  if (iHoje >= 0 && iHoje < n - 1) {
    const div = (X(iHoje) + X(iHoje + 1)) / 2;
    s += '<rect x="' + div.toFixed(1) + '" y="' + m.t + '" width="' + (m.l + iw - div).toFixed(1) +
      '" height="' + ih + '" fill="#fafafa"/>' +
      '<text x="' + (div + 7).toFixed(1) + '" y="' + (m.t + 12) + '" font-size="10" fill="#b8b8b8">Projetado</text>';
  }
  ticks.forEach(v => {
    s += '<line x1="' + m.l + '" y1="' + Y(v).toFixed(1) + '" x2="' + (m.l + iw).toFixed(1) +
      '" y2="' + Y(v).toFixed(1) + '" stroke="' + (v === 0 ? '#dcdcdc' : '#f0f0f0') + '" stroke-width="1"/>' +
      '<text x="' + (m.l - 8) + '" y="' + (Y(v) + 4).toFixed(1) +
      '" text-anchor="end" font-size="10.5" fill="#999">' + v + '</text>';
  });
  S.meses.forEach((mm, i) => {
    s += '<text x="' + X(i).toFixed(1) + '" y="' + (m.t + ih + 18) + '" text-anchor="middle" font-size="10.5" fill="' +
      (i <= iHoje || iHoje < 0 ? '#777' : '#bbb') + '">' + esc(rotuloMesR(mm)) + '</text>';
  });
  s += '<path d="' + path(S.plan) + '" fill="none" stroke="#1565C0" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>';
  s += '<path d="' + path(S.real) + '" fill="none" stroke="#2E7D32" stroke-width="2.5" stroke-linejoin="round"/>';
  if (S.temOut) s += '<path d="' + path(S.out) + '" fill="none" stroke="#F7941D" stroke-width="2.5" stroke-dasharray="5 4" stroke-linejoin="round"/>';
  /* ponto em cada mês com valor: a leitura exata sai do tooltip, e o ponto é o
     que diz onde há dado. Mês sem valor na série não ganha ponto — um ponto no
     zero diria "fechamos zero" onde o certo é "ainda não é esta metade". */
  const pts = (a, cor) => a.forEach((v, i) => {
    if (v == null) return;
    s += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) +
      '" r="3.4" fill="' + cor + '" stroke="#fff" stroke-width="1.6"><title>' +
      esc(rotuloMesR(S.meses[i]) + ': ' + v) + '</title></circle>';
  });
  pts(S.plan, '#1565C0'); pts(S.real, '#2E7D32'); if (S.temOut) pts(S.out, '#F7941D');
  s += '<line id="drh-cvCross" x1="0" y1="' + m.t + '" x2="0" y2="' + (m.t + ih) +
    '" stroke="#ccc" stroke-width="1" opacity="0"/>';
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('height', H);
  svg.innerHTML = s;

  /* ⚠️ RÓTULO EM UMA SÉRIE SÓ ENGANA. A primeira versão escrevia o número
     acima da linha do planejado e deixava as outras duas mudas — quem lia
     tomava aquele número como "o" número do mês. Três rótulos por ponto
     entopem um gráfico de quatro meses, então a saída é a do SG&A: linha
     vertical seguindo o cursor e uma caixa com as três séries juntas. */
  const tip = $('#drh-cvTip'), cross = svg.querySelector('#drh-cvCross');
  const chave = ['Planejado', 'Outlook', 'Realizado'];
  const cores = ['#1565C0', '#F7941D', '#2E7D32'];
  const vzr = v => v == null ? '—' : v;
  svg.onpointermove = ev => {
    const r = svg.getBoundingClientRect(), sx = W / r.width;
    const i = Math.max(0, Math.min(n - 1,
      Math.round(((ev.clientX - r.left) * sx - m.l) / (n > 1 ? iw / (n - 1) : iw))));
    cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', '1');
    const vals = [S.plan[i], S.out[i], S.real[i]];
    /* a caixa mostra só as séries que EXISTEM naquele mês: no passado não há
       outlook e no futuro não há realizado, e imprimir "—" nas duas metades
       sugeriria dado faltando onde a leitura é outra */
    const dif = vals[1] == null ? null : vals[1] - vals[0];
    tip.innerHTML = '<div class="th">' + esc(rotuloMesR(S.meses[i])) +
      (iHoje >= 0 && i > iHoje ? ' · projeção' : '') + '</div>' +
      chave.map((k, j) => (vals[j] == null || (j === 1 && !S.temOut)) ? '' :
        '<div class="tr"><span><i style="background:' + cores[j] + '"></i>' + k +
        '</span><b>' + vzr(vals[j]) + '</b></div>').join('') +
      (dif == null ? '' : '<div class="tf"><span>outlook − planejado</span><b>' +
        ((dif > 0 ? '+' : '') + dif) + '</b></div>');
    tip.style.opacity = 1;
    tip.style.left = Math.max(4, Math.min(X(i) / sx + 14, r.width - 170)) + 'px';
  };
  svg.onpointerleave = () => { tip.style.opacity = 0; cross.setAttribute('opacity', '0'); };
}

/* ═══════════════════════════════════════ VAGAS PLANEJADAS
   A mesma tabela do tempo, com a população do ORÇAMENTO e o mês da coluna A.
   Entre o título e a tabela, três números pequenos: quanto foi planejado e como
   se reparte entre interno e externo.

   ⚠️ INTERNO E EXTERNO SAEM DA COLUNA X **DA VAGA**, não do candidato. O mesmo
   rótulo existe por candidato ("de onde veio quem se inscreveu") e por vaga
   ("como a vaga foi aberta"); são perguntas diferentes e o painel já usa a do
   candidato na coluna "Origem" da tabela de todas as vagas. Aqui é a da vaga.
   Vaga sem a coluna preenchida não é empurrada para nenhum dos dois: ela
   aparece como "sem classificação", porque chutar o lado seria inventar uma
   classificação do DRH (regra 3). */
/* o número pequeno de seção, usado pelas duas faixas de minis */
function mini(v, l, c, dica) {
  return '<div class="mini ' + (c || '') + '"' +
    (dica ? ' title="' + esc(dica) + '"' : '') +
    '><b>' + num(v) + '</b><span>' + esc(l) + '</span></div>';
}

/* ⚠️ A SEÇÃO NASCE RECOLHIDA (Fábio, 13/10/2026), com a seta à esquerda do
   título. É o mesmo desenho do "Fragmentação da alocação por pessoa" e do
   quadro de análise — `.sec-title.fold` + `.fold-h` + `.chev`, que já existem no
   CSS. Reusar em vez de inventar um terceiro recolhível é o que mantém os três
   abrindo do mesmo jeito.

   ⚠️ AS CAIXAS DE FILTRO DA SEÇÃO SÓ SAEM COM ELA ABERTA. Filtro visível sobre
   um conteúdo escondido é um controle que não mostra o que faz — e, pior, o
   recorte dele continuaria valendo sem nada na tela para denunciá-lo.
   O estado é `est.secPl`, separado do `est.plAberto`, que é a gaveta de cliente
   DENTRO da tabela: são duas aberturas diferentes e fechar uma não pode fechar
   a outra. */
/* ⚠️ AS CAIXAS DE FILTRO FICAM FORA DO `<button>`, como irmãs dele. Dentro
   seriam botões aninhados em botão: markup inválido, e qualquer clique numa
   caixa recolheria a seção em vez de abrir o popover. */
function cabFold(chave, titulo, tag, extra) {
  const on = !!est[chave];
  return '<div class="sec-title sp fold"><button class="fold-h" type="button" ' +
    'data-secfold="' + chave + '" aria-expanded="' + on + '" title="' +
    esc(on ? 'Recolher esta seção' : 'Expandir esta seção') + '">' +
    '<span class="chev">▶</span><span>' + esc(titulo) + '</span>' +
    (tag ? '<span class="nn-tag">' + tag + '</span>' : '') +
    (on ? '' : '<span class="dica">clique para abrir</span>') +
    '</button>' + (on ? (extra || '') : '') + '</div>';
}

/* ⚠️ DESATIVADA em 25/11/2026, junto com o workflow que a mostrava ("Rampa em
   andamento de projetos" saiu, pedido do Fábio). Fica no arquivo pela
   convenção de sempre — código desativado existe para voltar —, e ninguém a
   chama hoje. */
function blocoPlanejadasDesativada(vs) {
  /* ⚠️ SÓ OS PROJETOS EM PROCESSO (Fábio, 14/10/2026). O plano inteiro do ano
     (106 vagas) incluía projeto que já encerrou, e aí "planejadas × abertas ×
     contratadas" deixava de ser o status de uma coisa só. Com o recorte são 98,
     e as três tabelas passam a responder sobre o mesmo conjunto. */
  const plan = filtroLocal('pl', noProcesso(vs).filter(v => v.plan));
  const cab = '<div class="sec-title sp"><span class="odot"></span>Vagas planejadas' +
    (plan.length ? '<span class="nn-tag">' + num(plan.length) + ' vagas</span>' : '') +
    caixasLocais('pl') + '</div>';
  if (!plan.length) return cab +
    '<div class="card"><div class="vazio">Nenhuma vaga planejada neste recorte.</div></div>';
  const C = cuboMes(plan, v => (v.plan || '').slice(0, 7) || '—');
  return cab +
    minisPopulacao(plan) +
    /* ⚠️ SEM SEMÁFORO AQUI (Fábio, 08/10/2026). Esta tabela é o orçamento, e o
       orçamento não vence: pintar o mês vigente de vermelho num plano fazia a
       leitura ser "atrasado" onde só havia "previsto para agora". */
    /* sem rodapé (Fábio, 08/10/2026): o que ele dizia — a população da tabela e
       a origem de interno/externo — está nos próprios rótulos dos minis e no
       nome da seção. Nota que repete o que já se lê vira ruído, e ruído ao lado
       de um número ensina a não ler as notas que importam. */
    tabelaMes(C, {grupo: 'pl', estado: 'plAberto', semaforo: false});
}

/* ═══════════════════════════════════════ INDICADORES DE CONTRATAÇÕES
   Mesma estrutura, outra população: o que FECHOU, pelo mês em que fechou.

   ⚠️ RECORTADA PELAS VAGAS ABERTAS (Fábio, 08/10/2026): mesmos meses e mesmos
   clientes da tabela de cima. Sem o recorte ela ia a dez/2025 em treze colunas e
   trazia cliente que não tem mais nada aberto — era outra pergunta, e essa já
   tem lugar próprio ("Contratações mês a mês", na subaba Rampa). Com ele as
   três tabelas têm as MESMAS colunas e se leem uma contra a outra.

   ⚠️ O que o recorte tira é DITO em voz alta, nunca descontado em silêncio: o
   rótulo da seção imprime quantas das contratações do filtro sobraram. Caso
   contrário o total desta tabela brigaria com o cartão "Contratações" sem nada
   explicando a diferença (regra 4).

   ⚠️ E O PERÍODO ESCOLHIDO SUBSTITUI A JANELA DE MESES, não se soma a ela
   (Fábio, 08/10/2026). A janela herdada é out/26–nov/26, que são os meses das
   vagas abertas; somadas as duas, pedir "o ano de 2026" devolveria out e nov e
   mais nada — o oposto de "escolher um período". O recorte por CLIENTE fica,
   porque esse foi um pedido sobre quem aparece, não sobre quando.

   ⚠️ A JANELA É A DA BASE INTEIRA, NUNCA A DO FILTRO — e isto custou um número
   errado na tela (Fábio, 13/10/2026: "filtrei Fabrikam e só apareceram 2
   contratações, mas na planilha tem 14"). A janela saía do `abertas()` da lista
   JÁ FILTRADA: escolhendo a Fabrikam, ela encolhia para os meses em que a Fabrikam
   tem vaga aberta — nov/26, dez/26 e jan/27 — e out/26 saía junto, levando as
   12 contratações que a Fabrikam fez naquele mês. Sobravam 2, sem nada acusar.
   A janela é uma propriedade da UNIDADE ("até quando vai o que está aberto"),
   não do recorte que se está olhando; filtrar escolhe linhas, não colunas. Pelo
   mesmo motivo o recorte por cliente também é global: "cliente que tem vaga
   aberta" é característica do cliente, não do filtro da vez. */
/* ⚠️ DESATIVADA em 25/11/2026, junto com o workflow que a mostrava — ver a
   nota em `blocoPlanejadasDesativada`. */
function blocoContratacoesDesativada(vs, A) {
  /* o recorte desta tabela entra ANTES de tudo: dele saem o rótulo, os cartões,
     a tabela e as pizzas, que assim não têm como discordar entre si */
  const todas = filtroLocal('ct', vs.filter(v => v.sit === 'Fechada' && v.fechouEm));
  if (!todas.length) return '';
  const de = est.ctDe, ate = est.ctAte;
  const temPeriodo = !!(de || ate);
  /* comparação de string porque os dois lados são `AAAA-MM-DD`: sem `Date`, sem
     fuso, e os limites entram nos dois extremos */
  const noPeriodo = v => {
    const d = (v.fechouEm || '').slice(0, 10);
    return (!de || d >= de) && (!ate || d <= ate);
  };
  /* ⚠️ O RECORTE PASSOU A SER POR PROJETO (Fábio, 14/10/2026): o que já foi
     contratado NOS PROJETOS que estão em processo de rampa, e não o ano
     inteiro. A janela de meses e a lista de clientes saíram — a primeira
     escondia contratação de projeto vivo que fechou antes dela (foi o "2 de 14"
     da Fabrikam, em 13/10), e a segunda trazia projeto encerrado de cliente que
     ainda tem outra frente aberta.
     ℹ️ Os meses das colunas passam a ser simplesmente os meses em que esses
     projetos contrataram — jan a nov/26 hoje. É mais largo que a janela antiga,
     e é o que a pergunta pede: "quanto do plano deste projeto já virou gente". */
  /* ⚠️ E SÓ AS PLANEJADAS: contratada aqui é a vaga do ORÇAMENTO que fechou.
     Sem o `v.plan`, entravam 48 contratações destes mesmos projetos que nunca
     tiveram mês na coluna A — e a tabela dava 73 contra 98 planejadas e 72 em
     processo, três números que não cabem um no outro (Fábio, 14/10/2026). */
  const ps = projsEmProcesso(vs);
  const noTempo = temPeriodo ? noPeriodo : () => true;
  const fech = todas.filter(v => v.plan && noTempo(v) && ps.has(chaveCliProj(v)));
  /* as pizzas seguem o PERÍODO (é um filtro desta seção, e ignorá-lo deixaria
     um filtro sem efeito logo acima delas) mas não o recorte por projeto */
  const naJanela = temPeriodo ? todas.filter(noPeriodo) : todas;
  const cortadas = todas.length - fech.length;
  /* o rodapé que explicava o recorte saiu (Fábio, 08/10/2026): o rótulo da
     seção já diz "30 de 220", que é a mesma informação em duas palavras. */
  /* ⚠️ O "30 de 220 contratações" SAIU do título (Fábio, 08/10/2026). Era o
     único lugar que dizia em voz alta o tamanho do recorte, então a explicação
     desceu para o `title` da própria seção — some da tela, mas não do painel.
     Se um dia o total daqui for lido contra o cartão "Contratações" e a
     diferença parecer erro, é este parágrafo que diz onde a conta está. */
  const cab = '<div class="sec-title sp" style="margin-top:18px" title="' + esc(
      'As vagas que o orçamento previu para estes projetos e que já foram ' +
      'preenchidas — mês a mês, pela data de entrada do candidato.\n\n' +
      num(fech.length) + ' de ' + num(todas.length) + ' contratações do filtro.\n' +
      (temPeriodo
        ? 'Período: IN entre ' + (de ? dbr(de) : 'o início da base') + ' e ' +
          (ate ? dbr(ate) : 'hoje') + ', nos projetos que estão em processo.'
        : 'Só os projetos que estão em processo de rampa — é o status do que ' +
          'está em curso, não o ano inteiro de contratações. O resto continua ' +
          'em "Todas as vagas", no fim desta subaba, e no cartão "Contratações" ' +
          'do topo.')) + '"><span class="odot"></span>' +
    'Contratadas' +
    caixasLocais('ct', caixasPeriodo(todas)) + '</div>';
  if (!fech.length) return cab + '<div class="card"><div class="vazio">' +
    'Nenhuma das ' + num(todas.length) + ' contratações do filtro é ' +
    (temPeriodo ? 'do período escolhido' : 'de um projeto em processo de rampa') +
    '.</div></div>' + pizzasContratacao(naJanela);
  const C = cuboMes(fech, v => (v.fechouEm || '').slice(0, 7) || '—');
  /* ⚠️ AS PIZZAS LEEM `todas`, A TABELA LÊ `fech` (Fábio, 08/10/2026). A tabela
     e os cartões respondem "o que aconteceu dentro do horizonte das vagas
     abertas"; as pizzas respondem "como é a contratação desta unidade", e para
     isso o recorte por mês e cliente só estreitava a amostra — com 30 linhas,
     uma senioridade a mais virava 3 pontos percentuais.
     ⚠️ São DUAS POPULAÇÕES NA MESMA SEÇÃO, e é por isso que cada pizza carrega
     a própria contagem no título: sem ela, somar as fatias e não chegar aos 30
     da tabela se leria como erro (regra 4). */
  /* ⚠️ O QUE O RECORTE TIRA VOLTOU PARA A TELA — e só quando ele tira alguma
     coisa (13/10/2026). Em 08/10 o rótulo "30 de 220" e o rodapé saíram porque
     repetiam o que já se lia ao lado; a explicação desceu para o `title`, e
     tooltip não é lido por quem passa os olhos. Foi assim que "2 contratações"
     num cliente que fez 14 chegou à tela sem nada ao lado explicando.
     A redação é a mesma do `contaPlano()`: a frase só existe quando há o que
     explicar, porque nota que repete o óbvio ensina a não ler as que importam. */
  const nota = cortadas > 0
    ? '<p class="card-note" style="margin:8px 0 0;max-width:none">' +
      '<b>' + num(fech.length) + '</b> de <b>' + num(todas.length) + '</b> contratações ' +
      'do filtro são ' + (temPeriodo ? 'do período escolhido'
        : 'de <b>projetos que estão em processo</b> de rampa') +
      '. As outras <b>' + num(cortadas) + '</b> continuam no cartão ' +
      '<b>Contratações</b> do topo e em <b>Todas as vagas</b>, no fim desta subaba.</p>'
    : '';
  return cab + minisPopulacao(fech) +
    tabelaMes(C, {grupo: 'ct', estado: 'ctAberto', semaforo: false}) + nota +
    pizzasContratacao(naJanela);
}

/* ═══ As seis senioridades, como números de seção (Fábio, 08/10/2026) ═════════
   A pizza ao fim da seção já reparte a senioridade, mas ela responde "qual é a
   proporção"; o cartão responde "quantos", que é a pergunta de quem está
   acompanhando a contratação. São as duas leituras do mesmo dado, e o número
   sai do MESMO recorte da tabela — se divergissem, um dos dois estaria errado.

   ⚠️ A ORDEM É A DO PEDIDO, não a do volume: ela desce a senioridade, do sênior
   ao bolsista, e é assim que se lê uma régua de carreira. Reordenar por
   quantidade faria a fila mudar de forma toda semana.

   ⚠️ FAIXA ZERADA MANTÉM O LUGAR. Zero mês nenhum é dado — "não contratamos
   nenhum consultor" é informação, e um cartão que some faz a fila encolher sem
   dizer por quê.

   ⚠️ E O QUE NÃO É UMA DAS SEIS NÃO SOME: a planilha traz também Gestão,
   Auxiliar Técnico, Assistente, Líder e Trainee. Sem o cartão "outras", a soma
   dos seis não fecharia com o total da seção e quem conferisse acharia erro
   (regra 4). O tooltip nomeia cada uma, com a contagem.

   ⚠️ O CASAMENTO É POR CHAVE NORMALIZADA, nunca pelo texto cru: "Sênior" e
   "SENIOR" são a mesma senioridade, e casar por igualdade exata deixaria uma
   delas cair em "outras" sem nada avisar. O rótulo exibido é o nosso; o valor da
   origem continua inteiro na pizza e na ficha da vaga. */
/* ⚠️ UMA LISTA SÓ, dois públicos. A pizza mostra as SETE (o Fábio incluiu
   Gestão em 08/10/2026); os cartões mostram as SEIS que ele nomeou antes, sem
   Gestão — que cai no "outras" deles. São pedidos diferentes, feitos em momentos
   diferentes, mas a NORMALIZAÇÃO e a ORDEM têm de ser as mesmas nos dois: com
   duas listas, uma grafia nova entraria numa e não na outra, e os dois blocos
   passariam a discordar sobre o que é uma senioridade conhecida. */
const SENIORIDADES = [
  {k: 'gestao', r: 'Gestão', card: false},
  {k: 'senior', r: 'Sênior', card: true},
  {k: 'consultor', r: 'Consultor', card: true},
  {k: 'pleno', r: 'Pleno', card: true},
  {k: 'junior', r: 'Júnior', card: true},
  {k: 'estagiario', r: 'Estagiário', card: true},
  {k: 'bolsista', r: 'Bolsista', card: true},
];
const chaveSen = s => chaveProj(s).replace(/\s+/g, '');

/* reparte uma lista nas senioridades pedidas e no resto. `quais` escolhe o
   recorte (as sete da pizza ou as seis dos cartões); o resto nunca é jogado
   fora — vem nomeado, para a soma fechar com o total. */
function repartirSen(lista, quais) {
  const conhecidas = new Set(quais.map(x => x.k));
  const conta = {}, fora = {};
  lista.forEach(v => {
    const k = chaveSen(v.sen);
    if (conhecidas.has(k)) { conta[k] = (conta[k] || 0) + 1; return; }
    const rot = (v.sen || '').trim() || '(não informado)';
    fora[rot] = (fora[rot] || 0) + 1;
  });
  const nomes = Object.keys(fora).sort((a, b) => fora[b] - fora[a]);
  return {
    conta: conta,
    nomes: nomes,
    nFora: nomes.reduce((s, n) => s + fora[n], 0),
    detalhe: nomes.map(n => n + ': ' + fora[n]).join('\n· '),
  };
}

/* ⚠️ A MESMA FAIXA NAS TRÊS TABELAS (Fábio, 08/10/2026): CLT, as seis
   senioridades e "outros". Tabelas com a mesma forma e números diferentes
   explicam-se sozinhas; cada uma com a sua régua, não.

   ⚠️ E O PRIMEIRO CARTÃO É DE OUTRA DIMENSÃO. "CLT" é MODALIDADE (coluna I);
   os seis seguintes são SENIORIDADE (coluna S). Somar os oito daria uma conta
   sem significado — um CLT sênior está nos dois. Por isso o CLT fica separado
   por um traço, com o tooltip dizendo de que coluna ele vem; os sete da direita
   fecham com o total da tabela, que é o que se pode conferir. */
function minisPopulacao(lista, total) {
  const quais = SENIORIDADES.filter(x => x.card);
  const r = repartirSen(lista, quais);
  const clt = lista.filter(v => famVagaR(v.mod) === 'clt').length;
  return '<div class="minis">' +
    mini(clt, 'CLT', 'mod', 'Vagas de contratação efetiva, por oposição a ' +
      'estágio e bolsa.\n\nÉ o TIPO DE CONTRATO, uma dimensão diferente da ' +
      'senioridade ao lado: um CLT sênior está nos dois, então os dois lados ' +
      'não se somam.') +
    '<span class="minis-sep" aria-hidden="true"></span>' +
    quais.map(x => mini(r.conta[x.k] || 0, x.r, '',
      'Vagas de nível ' + x.r.toLowerCase() + '.\n\nÉ o NÍVEL DE CARREIRA ' +
      'pedido para a posição. Os sete cartões deste lado somam ' +
      num(lista.length) + ', o total da tabela.')).join('') +
    mini(r.nFora, 'outros', 'x', r.nFora
      ? 'Senioridades fora das seis acima:\n· ' + r.detalhe
      : 'Nenhuma senioridade fora das seis acima.') +
    '</div>';
}

/* as duas pizzas: coluna I (Modalidade de Contratação) e coluna S (Senioridade).
   ⚠️ Campo vazio vira "(não informado)" em vez de sumir — fatia que some faz a
   soma da pizza ficar menor que o total ao lado sem nada avisando.

   ⚠️ ELAS LEEM TODAS AS CONTRATAÇÕES DO FILTRO, não o recorte da tabela (Fábio,
   08/10/2026) — e por isso o número no título NÃO é o da tabela. A contagem vai
   no `h2` justamente para que ninguém some as fatias esperando o total de cima.

   ⚠️ A SENIORIDADE SAI NA ORDEM DA RÉGUA DE CARREIRA, não na do volume: a cor
   de cada faixa fica estável de uma semana para a outra. A modalidade continua
   por volume — ali não há régua, e a maior fatia primeiro é o que se lê. */
function pizzasContratacao(lista) {
  const porVolume = f => {
    const c = {};
    lista.forEach(v => { const k = (f(v) || '').trim() || '(não informado)';
      c[k] = (c[k] || 0) + 1; });
    return Object.keys(c).map(k => ({n: k, v: c[k]})).sort((a, b) => b.v - a.v);
  };
  const r = repartirSen(lista, SENIORIDADES);
  const sen = SENIORIDADES.map(x => ({n: x.r, v: r.conta[x.k] || 0}))
    .concat(r.nFora ? [{n: 'outros', v: r.nFora, d: 'Senioridades fora das sete:\n· ' +
      r.detalhe}] : []);
  const n = '<span class="pz-n">' + num(lista.length) + ' contratações</span>';
  /* ⚠️ SEÇÃO PRÓPRIA (Fábio, 08/10/2026): elas estavam encostadas no fim de
     "Indicadores de contratações" e passavam por parte dela — mas medem outra
     população (todas as contratações do filtro, não o recorte das vagas
     abertas). Separadas por um título, a diferença de número para a tabela de
     cima deixa de parecer erro. */
  return '<div class="sec-title sp" style="margin-top:22px"><span class="odot"></span>' +
      'Perfil das contratações</div>' +
    '<div class="duas pz-par">' +
    '<div class="bloco"><h2>Contratações por modalidade' + n + '</h2>' +
      pizzaSVG(porVolume(v => v.mod), 'drh-pzMod') + '</div>' +
    '<div class="bloco"><h2>Contratações por senioridade' + n + '</h2>' +
      pizzaSVG(sen, 'drh-pzSen') + '</div></div>';
}

/* Pizza em SVG, com a legenda ao lado. Desenhada à mão porque o painel não tem
   biblioteca de gráfico — e porque um `<path>` com `title` já dá o número exato
   no hover, que é o que falta numa pizza. */
// ⚠️ O primeiro valor era '#F18A21' — uma variante não normalizada do laranja
// da marca (o certo é '#f18b21'). Corrigido em 19/11/2026; os outros 9 tons
// ficam como estavam — são 10 categorias (modalidade × senioridade) contra 8
// tokens seguros de marca+apoio, e remapear todos sem ver o render arrisca
// fatias vizinhas ficando parecidas demais.
const PZ_CORES = ['#f18b21', '#1565C0', '#2E7D32', '#8E6BB5', '#C0392B',
                  '#00897B', '#A6761D', '#7F8C8D', '#546E7A', '#B0863A'];
function pizzaSVG(fatias, id) {
  const tot = fatias.reduce((s, f) => s + f.v, 0);
  if (!tot) return '<div class="vazio">Nada no filtro atual.</div>';
  const R = 62, cx = 70, cy = 70;
  let ang = -Math.PI / 2, s = '';
  fatias.forEach((f, i) => {
    const sweep = (f.v / tot) * Math.PI * 2, fim = ang + sweep;
    const cor = PZ_CORES[i % PZ_CORES.length];
    /* fatia única: o arco de 360° degenera e o `path` some. Um círculo resolve,
       e é o caso real de um filtro que sobrou com uma modalidade só. */
    if (fatias.length === 1) {
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="' + cor + '"/>';
    } else {
      const p = (a, r) => (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
      s += '<path d="M ' + cx + ' ' + cy + ' L ' + p(ang, R) + ' A ' + R + ' ' + R +
        ' 0 ' + (sweep > Math.PI ? 1 : 0) + ' 1 ' + p(fim, R) + ' Z" fill="' + cor +
        '" stroke="#fff" stroke-width="1.5"><title>' + esc(f.n + ': ' + f.v +
        ' (' + pct(f.v, tot) + ')') + '</title></path>';
    }
    ang = fim;
  });
  return '<div class="pz-wrap"><svg class="pz" viewBox="0 0 140 140" role="img" aria-label="' +
    esc(fatias.map(f => f.n + ' ' + f.v).join(', ')) + '">' + s + '</svg>' +
    '<div class="pz-leg">' + fatias.map((f, i) =>
      '<div' + (f.d ? ' title="' + esc(f.d) + '" class="dica"' : '') +
      '><i style="background:' + PZ_CORES[i % PZ_CORES.length] + '"></i>' +
      '<span>' + esc(f.n) + '</span><b>' + f.v + '</b>' +
      '<em>' + pct(f.v, tot) + '</em></div>').join('') + '</div></div>';
}

/* ⚠️ A TABELA "VAGAS ABERTAS" (cliente × modalidade) FOI OCULTADA, não apagada
   (Fábio, 08/10/2026). O que ela contava — a repartição CLT/Estágio/Bolsista —
   virou o filtro de Modalidade da tabela do tempo, e a gaveta do planejado que
   morava nela foi para lá também. O código fica porque o painel da Visão geral
   ainda pode querer a leitura por modalidade um dia; `blocoModalidade()` é o
   nome dela e ninguém a chama. */
function blocoModalidadeDesativado(A) {
  return '<div><div class="sec-title"><span class="odot"></span>Vagas abertas' +
      '<span class="nn-tag" style="color:var(--ink3)">' + A.vagas + ' vagas</span></div>' +
    '<div class="card"><div class="tblwrap"><table class="narrow vagas-tbl cli-tbl">' +
      '<thead><tr><th>Cliente</th><th>CLT</th><th>Estágio</th><th>Bolsista</th>' +
      '<th>Total</th><th class="barcell">Participação</th></tr></thead><tbody>' +
      A.linhas.map(c =>
        '<tr><td class="l">' + esc(c.cli) + '</td>' +
        '<td>' + (c.clt || VZR) + '</td><td>' + (c.est || VZR) + '</td><td>' + (c.bol || VZR) + '</td>' +
        '<td>' + c.tot + '</td>' +
        '<td class="barcell"><span class="bw"><span class="cellbar"><i style="width:' +
          (c.tot / A.tot * 100).toFixed(1) + '%"></i></span>' +
          '<b class="barpct">' + pct(c.tot, A.tot) + '</b></span></td></tr>').join('') +
    '</tbody></table></div></div></div>';
}

/* ═══════════════════════════════════════ O WORKFLOW DA VAGA
   Ideia do Fábio (14/10/2026): *"faz igual o workflow das oportunidades em
   Novos Negócios, setas/botões para vagas planejadas, vagas abertas e
   contratadas, mostrando por padrão as vagas abertas"*.

   É a mesma forma da aba de Novos Negócios — e de propósito a MESMA CLASSE de
   CSS (`.wf-fluxo`, `.wf-item`, `.wf-seta`), que é global e não escopada no
   `#pane-nn`. Duas setas com desenhos diferentes no mesmo painel ensinariam que
   elas são coisas diferentes, e não são: nos dois lugares a seta é um passo de
   um caminho, e clicar nela troca a tabela de baixo.

   ⚠️ AS TRÊS POPULAÇÕES SE SOBREPÕEM, e a linha embaixo das setas diz isso. Uma
   vaga planejada que já fechou está em "planejadas" E em "contratadas"; somar os
   três números não dá o total de vaga nenhuma. Sem a frase, três números em
   sequência convidam exatamente a essa soma (regra 4).

   ⚠️ O NÚMERO DA SETA NÃO SEGUE OS FILTROS DE SEÇÃO, só a barra do topo. É o
   tamanho do PASSO — quantas vagas existem naquela etapa —, e o filtro de seção
   recorta a tabela depois. Se seguisse, escolher "Estágio" no título da tabela
   mudaria o rótulo da própria seta que levou até ela. */
/* ⚠️ OS TRÊS PASSOS FALAM DOS MESMOS PROJETOS (Fábio, 14/10/2026). Antes cada
   tabela tinha a sua população e a de contratações mostrava o ano inteiro; o
   pedido foi outro: *"a intenção com essas tabelas e botões é dar um status do
   que está em processo — para o projeto A da empresa X foram planejadas 10
   vagas, dessas 10 temos 6 abertas e 4 contratações"*.

   O universo passou a ser **o projeto que tem vaga em processo de rampa**, e os
   três passos são leituras dele:

   ```
   05172 - KPM E (Fabrikam) · 10 planejadas → 2 abertas + 8 contratadas
   ```

   ⚠️ O RECORTE É POR PROJETO, não por cliente nem por janela de mês. Por
   cliente traria projeto já encerrado do mesmo cliente; pela janela de mês
   escondia contratação de projeto vivo que fechou antes dela — foi o que, em
   13/10, mostrou "2" num cliente que contratou 14. O projeto é a unidade de que
   a rampa fala, e é a que faz as três tabelas se lerem uma contra a outra.

   ⚠️ E AS TRÊS TÊM DE FECHAR UMA CONTA. A primeira versão contava, em
   "Contratadas", TUDO o que esses projetos já fecharam: dava 73 ao lado de 98
   planejadas e 72 em processo — e o Fábio pegou na hora ("não faz muito
   sentido"). 72 + 73 não cabem dentro de 98 porque 48 daquelas contratações
   nunca estiveram no orçamento (Northwind 39, Contoso 8, SOUTHRIDGE 1): são vagas sem
   mês na coluna A. Contratada aqui é **a planejada que fechou**, e aí:

       98 planejadas = 72 em processo + 25 contratadas + 1 encerrada

   É a mesma armadilha que a barra do planejado já documenta desde 07/10 —
   numerador fora do denominador —, agora em forma de três botões lado a lado.
   ℹ️ Toda vaga em processo destes projetos tem mês planejado (zero sem), então
   o "em processo" não muda com o recorte: o que mudou foi só o terceiro passo.

   ⚠️ AS CORES SÃO AS DO SIGNIFICADO, e as três vêm da paleta que o painel já
   usa: azul para o plano (o que foi orçado), laranja da casa para o que está
   acontecendo agora, verde para o que foi entregue. */
const chaveCliProj = v => String(v.cli || '').trim() + '|' + chaveProj(v.proj);
const EM_PROCESSO = v => v.sit === 'Em andamento' || v.sit === 'Antecipada';

function projsEmProcesso(vs) {
  const s = new Set();
  (vs || VAGAS).forEach(v => {
    if (EM_PROCESSO(v) && String(v.cli || '').trim()) s.add(chaveCliProj(v));
  });
  return s;
}
/* as vagas dos projetos que estão em processo — o universo dos três passos */
const noProcesso = (vs, ps) => vs.filter(v => (ps || projsEmProcesso(vs)).has(chaveCliProj(v)));

/* ⚠️ CADA PASSO DECLARA A SUA POPULAÇÃO (`pop`), NÃO UMA CONTAGEM (15/10/2026).
   Era `conta: (...) => [...].length`, e o número da seta era o único consumidor.
   Agora a lista de valores dos filtros de seção sai DAQUI também — "só deve
   aparecer os projetos que possuem vagas abertas" (Fábio). Com duas definições
   escritas em lugares diferentes, a seta diria 11 e o filtro ofereceria projetos
   que não estão em nenhuma dessas 11: é a divergência que a regra 4 proíbe, e a
   forma de impedi-la é não haver a segunda definição.
   `grupo` é a chave da tabela correspondente (`GRUPOS_TAB`), que é como o
   `msValores` acha o passo de um campo como `proj_tp`. */
const PASSOS_VAGAS = [
  {k: 'plan', rot: 'Vagas planejadas', sub: 'das que estão em processo',
   cor: '#1565C0', grupo: 'pl',
   dica: 'O que o orçamento previu contratar nestes projetos: toda vaga com mês ' +
         'orçado, em qualquer situação — ainda em processo, já contratada ou ' +
         'encerrada.\n\nÉ o denominador dos outros dois passos.',
   pop: (vs, ps) => noProcesso(vs, ps).filter(v => v.plan)},
  {k: 'abertas', rot: 'Vagas abertas', sub: 'em processo',
   cor: '#F7941D', grupo: 'tp',
   dica: 'O que o DRH está trabalhando agora: vagas em andamento e antecipações, ' +
         'nenhuma delas preenchida ainda.\n\nAs colunas são o mês em que ele ' +
         'espera hoje que cada uma feche.',
   pop: (vs, ps) => noProcesso(vs, ps).filter(v => EM_PROCESSO(v) &&
                               String(v.cli || '').trim())},
  {k: 'contr', rot: 'Contratadas', sub: 'das que estão em processo',
   cor: '#2E7D32', grupo: 'ct',
   dica: 'O que o orçamento previu e o DRH já entregou: as vagas planejadas ' +
         'destes projetos que terminaram com alguém contratado, pelo mês de ' +
         'entrada do candidato.\n\n' +
         'É parte das planejadas — por isso a conta fecha: planejadas = em ' +
         'processo + contratadas + encerradas.\n' +
         'Contratação destes projetos que nunca esteve no orçamento fica de fora ' +
         'daqui; o total do ano está no cartão "Contratações", no topo.',
   pop: (vs, ps) => noProcesso(vs, ps)
     .filter(v => v.plan && v.sit === 'Fechada' && v.fechouEm)},
];
/* a população da tabela de um grupo, sob o recorte da BARRA (nunca o das caixas
   da própria seção — ver o comentário do `msValores`) */
function popDoGrupo(g, vs) {
  const p = PASSOS_VAGAS.find(x => x.grupo === g);
  const base = vs || filtrar();
  return p ? p.pop(base) : base;
}

/* ⚠️ DESATIVADA em 25/11/2026 (Fábio: "eliminar a seção Rampa em andamento de
   projetos"). As três tabelas que as setas trocavam viraram uma só, sempre
   visível, em `blocoAbertas()` — ver a nota lá. Fica no arquivo pela
   convenção de sempre: código desativado existe para voltar. */
function wfVagasHTMLDesativada(vs) {
  const sel = PASSOS_VAGAS.some(p => p.k === est.wfVagas) ? est.wfVagas : 'abertas';
  /* uma passada só pelos projetos, para as três setas: a contagem de cada uma
     recorta o mesmo conjunto, e recalculá-lo três vezes é convite a divergir */
  const ps = projsEmProcesso(vs);
  const seta = p => {
    const on = p.k === sel;
    /* ⚠️ A SOMBRA VIVE NO WRAPPER, não no botão: `clip-path` é aplicado DEPOIS
       de `filter`, então um `drop-shadow` no próprio botão sairia recortado
       junto com a seta e sumiria. É a mesma armadilha documentada no NN.
       ⚠️ A COR VAI NUMA VARIÁVEL (`--wf`), não numa classe por passo: assim a
       seta escolhida, o hover e a sombra saem todos dela, e passo novo é uma
       linha no `PASSOS_VAGAS`. */
    return '<div class="wf-item' + (on ? ' on' : '') + '" style="--wf:' + p.cor + '">' +
      '<button type="button" class="wf-seta' + (on ? ' on' : '') +
      '" data-wfvaga="' + p.k + '" aria-pressed="' + on + '" title="' + esc(p.dica) + '">' +
      /* ⚠️ A ORDEM É título → subtítulo → NÚMERO (Fábio, 14/10/2026). O número
         fecha o cartão porque é o que se lê de relance; o subtítulo, em corpo
         menor, diz de que população ele é — sem ele, três números em sequência
         parecem a mesma coisa medida três vezes. */
      '<span class="wf-rot">' + esc(p.rot) + '</span>' +
      '<span class="wf-sub">' + esc(p.sub) + '</span>' +
      '<span class="wf-n">' + num(p.pop(vs, ps).length) + '</span></button></div>';
  };
  /* ⚠️ SEM PARÁGRAFO EXPLICATIVO embaixo das setas (Fábio, 14/10/2026 — e é a
     terceira vez que ele pede isso). Enquanto os três números não fechavam, o
     texto existia para explicar por que não; com `planejadas = em processo +
     contratadas + encerradas`, não há o que explicar, e nota que diz o óbvio
     ensina a não ler as que importam. O que sobrou vive no `title` de cada
     seta: a definição da população e a conta inteira.
     ℹ️ As canceladas que saíram da base também saíram daqui — o número está no
     `title` do título da seção. */
  return '<div class="sec-title sp" style="margin-top:4px" title="' + esc(
      'Os projetos que têm vaga em processo de rampa. As três setas são ' +
      'leituras do mesmo conjunto: o que foi planejado, o que ainda está sendo ' +
      'trabalhado e o que já virou contratação.' +
      (META.cancEx ? '\n\n' + META.cancEx + ' vaga' + (META.cancEx === 1 ? '' : 's') +
        ' com Status Gupy "Cancelada" ficam fora de todo o painel.' : '')) +
    '"><span class="odot"></span>Rampa em andamento de projetos</div>' +
    '<div class="wf-fluxo wf-vagas">' + PASSOS_VAGAS.map(seta).join('') + '</div>';
}

function blocoAbertas(vs, extras) {
  /* ⚠️ SEM `extras` É A VISÃO GERAL: a Visão geral do DRH chama este mesmo
     bloco (`RAMPA.blocoAbertas()`) e lá ele é UM quadro dentro de uma página,
     não a subaba inteira — só a tabela de tempo, sem vagas críticas, nuvem ou
     curva, e sempre restrita a em processo (`opc.todas` fica de fora). */
  /* ⚠️ O RECORTE DE "Vagas abertas" ENTRA AQUI, antes do `abertas()`. Ele monta
     as colunas de mês, o plano por cliente, a análise e a série da curva — tudo
     tem de sair da MESMA lista, senão a tabela mostra um recorte e a curva
     embaixo dela mostra outro.
     ⚠️ O QUADRO SÓ ALARGA COM CARTÃO EXPLÍCITO (25/11/2026, Fábio: "por
     padrão mostra inicialmente as vagas em processo. O total de vagas, os
     possíveis fechamentos e as contratações só aparecem no quadro se o
     respectivo scorecard for clicado").
     ⚠️ "Vagas totais" e "nenhum cartão" eram o MESMO `est.card === ''`, e por
     isso a tabela não tinha como diferenciar "estado inicial" de "cliquei em
     Vagas totais de propósito" — ela alargava sempre que havia vaga fora de
     processo no filtro, inclusive no primeiro carregamento da tela, sem
     ninguém ter clicado em nada. Por isso "Vagas totais" passou a usar
     `card:'todas'` (ver `kpisVagas`): só ELE e "Contratações" alargam; o
     estado inicial (`''`) e "Prováveis Fechamentos" (que já é um subconjunto
     de em processo) mostram só em processo, de propósito. */
  /* ⚠️ `vs` PODE VIR INDEFINIDO (a Visão geral chama `RAMPA.blocoAbertas()`
     sem argumento nenhum) — por isso `(vs || VAGAS)` antes de filtrar, a
     mesma defesa que `filtroLocal` já usa logo abaixo. Sem ela, este
     `.filter` quebrava a Visão geral inteira: ela nunca passa `extras`,
     então `alarga` já é falso, mas o `vs.filter(EM_PROCESSO)` rodava mesmo
     assim, sobre `undefined`. */
  const alarga = extras && (est.card === 'todas' || est.card === 'fech');
  const vsTabela = alarga ? vs : (vs || VAGAS).filter(EM_PROCESSO);
  const A = abertas(filtroLocal('tp', vsTabela), {todas: alarga});
  if (!A.vagas && !vs.some(v => v.plan)) return '<div class="bloco">' +
    '<div class="vazio">Nenhuma vaga no filtro atual.</div></div>';
  if (!extras) return '<div>' + blocoTempo(A) + '</div>';
  /* ⚠️ O WORKFLOW ("Rampa em andamento de projetos") SAIU em 25/11/2026,
     pedido do Fábio. As três tabelas que ele trocava (plan/abertas/contr)
     viraram UMA SÓ, sempre visível — a que antes só aparecia no passo
     "abertas", agora alargada. `blocoPlanejadasDesativada`/
     `blocoContratacoesDesativada` ficam no arquivo, inertes, pela convenção de
     sempre (código desativado existe para voltar): é uma decisão reversível,
     não uma remoção. */
  return '<div>' +
    blocoTempo(A, alarga) + blocoCriticas(vs) + nuvemTec(vs) + graficoLinhas(A) +
  '</div>';
}

/* ⚠️ DELEGADO NO `document`, E NÃO LIGADO NA MONTAGEM, de propósito: esta tabela
   é injetada em DOIS lugares — a subaba Vagas (por `renderVagas`) e a Visão
   geral do DRH (pelo `tpl_script2.js`, via `RAMPA.blocoAbertas()`) —, e o
   segundo não passa pelo `montar()` deste módulo. Um listener por elemento
   cobriria só metade dos casos, e calada.
   O módulo é um IIFE: isto roda uma vez, então não acumula listener. */
const EXP_EST = {cli: 'cliAberto', tp: 'tpAberto', pj: 'pjAberto',
                 pl: 'plAberto', ct: 'ctAberto'};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button.cli-btn[data-exp]');
  if (!b) return;
  const grupo = b.dataset.exp, cli = b.dataset.cli;
  const chave = EXP_EST[grupo]; if (!chave) return;
  const on = !est[chave][cli];
  est[chave][cli] = on;
  /* abre a linha em TODAS as cópias daquela tabela na página: a subaba Vagas e a
     Visão geral podem estar no DOM ao mesmo tempo, e deixá-las em estados
     diferentes seria confuso. O `data-exp` é o que impede que abrir numa tabela
     abra na outra, que mostra outra coisa. */
  const alvo = '[data-exp="' + grupo + '"][data-cli="' +
    (window.CSS && CSS.escape ? CSS.escape(cli) : String(cli).replace(/"/g, '\\"')) + '"]';
  /* ⚠️ A gaveta da vaga mora DENTRO da do cliente: abri-la com o cliente
     fechado deixaria a lista flutuando sob a linha de outro cliente. Quem diz
     a quem ela pertence é o `data-dono` da própria linha, no formato
     `<grupo>|<cliente>` — três tabelas usam este mesmo mecanismo, e deduzir o
     dono partindo a chave dava certo só na primeira delas. */
  const esc1 = s => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/"/g, '\\"'));
  document.querySelectorAll('tr' + alvo).forEach(tr => {
    const dono = tr.dataset.dono;
    const paiAberto = !dono ? true
      : !!(est[EXP_EST[dono.split('|')[0]]] || {})[dono.split('|').slice(1).join('|')];
    tr.hidden = !on || !paiAberto;
  });
  document.querySelectorAll('button.cli-btn' + alvo)
    .forEach(x => x.setAttribute('aria-expanded', on));
  /* fechar o cliente leva junto as gavetas de vaga que estavam abertas dentro
     dele; reabrir devolve cada uma ao estado em que ela ficou */
  if (grupo !== 'pj') {
    document.querySelectorAll('tr.pj-exp[data-dono="' + esc1(grupo + '|' + cli) + '"]')
      .forEach(tr => tr.hidden = !on || !est.pjAberto[tr.dataset.cli]);
  }
});

/* a vaga da lista abre a mesma ficha da tabela grande — delegado pelo mesmo
   motivo que o botão do cliente: estas linhas nascem e morrem a cada filtro */
document.addEventListener('click', e => {
  const l = e.target.closest && e.target.closest('.pj-vaga[data-req]');
  if (l) abrirFicha(l.dataset.req);
});

/* ⚠️ O PROJETO AQUI NÃO TEM CÓDIGO PARA AGRUPAR, E A ORIGEM VARIA A GRAFIA.
   Em 06/10/2026 a mesma frente da Fabrikam aparecia como "KPM FABRIKAM" e
   "KPM Fabrikam", e um projeto do Orion vinha com espaço na frente. Agrupado
   pelo texto cru, um projeto vira duas linhas no quadro — a mesma armadilha que
   já duplicou alocação quando se agrupou por nome em vez de código.
   Aqui não há código: a chave é o nome sem acento, sem caixa e sem espaço
   sobrando, e o rótulo que aparece é a grafia MAIS FREQUENTE. As variantes
   encontradas vão para o tooltip, para a junção não passar calada. */
const chaveProj = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

function renderVagas(vs, m) {
  /* os cartões abrem a subaba (Fábio, 06/10/2026) e são os MESMOS da Rampa —
     mesma função, para os dois nomes nunca divergirem */
  const mm = m || metricas(vs);
  const kp = $('#drh-vKpis');
  if (kp) kp.innerHTML = htmlKpis(kpisVagas(mm));

  /* as tabelas de cima acompanham o filtro: recebem a MESMA lista que a tabela
     de baixo, antes do recorte por busca textual */
  const alvo = $('#drh-vAbertas');
  if (alvo) {
    alvo.innerHTML = blocoAbertas(vs, true);
    /* o SVG só pode ser desenhado DEPOIS de o HTML entrar no DOM: ele precisa da
       largura do container, e antes disso ela é zero.
       ⚠️ E SÓ EXISTE NO PASSO "abertas" desde 14/10/2026: nos outros, a curva
       não está no DOM e `pintarCurva` tentaria medir um container nulo. */
    if ($('#drh-svgCurva')) pintarCurva(abertas(filtroLocal('tp', vs)));
  }

  funilRampa(mm, 'V');

  const b = est.busca.toLowerCase().trim();
  let lista = vs;
  if (b) lista = vs.filter(v => (v.vaga + ' ' + v.req + ' ' + v.gestor + ' ' + v.cli + ' ' + v.proj + ' ' +
    v.cands.map(c => c.nome).join(' ')).toLowerCase().includes(b));
  lista = ordenarVagas(lista);
  $('#drh-nVagas').textContent = lista.length + ' vagas';
  const cab = COLS_V.map(c => {
    const on = c.k === est.ordC, cima = on && est.ordD === 1;
    return `<th class="ord${c.n ? ' n' : ''}${on ? ' on' : ''}" data-ord="${c.k}" tabindex="0"
      role="button" aria-sort="${on ? (cima ? 'ascending' : 'descending') : 'none'}"
      title="${esc((c.h ? c.h + '\n\n' : '') + 'Ordenar por ' + c.r.toLowerCase())}">${c.r}<i>${on ? (cima ? '▲' : '▼') : '↕'}</i></th>`;
  }).join('');
  $('#drh-tVagas').innerHTML =
    `<thead><tr>${cab}</tr></thead><tbody>` +
    (lista.length ? linhasVagas(lista)
      : `<tr><td colspan="${COLS_V.length}" class="vazio" style="padding-left:12px">Nenhuma vaga com esses filtros.</td></tr>`) +
    '</tbody>';
  $('#drh-tVagas').querySelectorAll('tr.clic').forEach(tr =>
    tr.onclick = () => abrirFicha(tr.dataset.req));
  $('#drh-tVagas').querySelectorAll('th[data-ord]').forEach(th => {
    const troca = () => {
      const c = COLS_V.find(x => x.k === th.dataset.ord);
      if (est.ordC === c.k) est.ordD = -est.ordD;
      else { est.ordC = c.k; est.ordD = c.desc ? -1 : 1; }
      renderVagas(vs, mm);
    };
    th.onclick = troca;
    th.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); troca(); } };
  });
}
/* ===================================================== FICHA */
function abrirFicha(req) {
  const v = VAGAS.find(x => x.req === req); if (!v) return;
  const camp = (k, val) => val ? `<div class="campo"><div class="k">${k}</div><div class="v">${esc(val)}</div></div>` : '';
  const maxE = Math.max(...v.cands.map(c => c.ordem), -1);
  const temIN = v.cands.some(c => c.desfecho === 'IN');
  const ultima = META.etapas.length - 1;
  const regua = META.etapas.map((e, i) => {
    const usada = v.cands.some(c => c.ordem === i);
    if (i === ultima) return temIN ? '<div class="in">Contratado</div>'
      : '<div style="opacity:.55">Contratação</div>';
    if (!usada && i !== maxE) return '';
    return `<div class="${i === maxE ? 'atual' : 'feita'}">${e}</div>`;
  }).join('');
  const cands = [...v.cands].sort((a, b) => (b.ordem - a.ordem) || (b.data || '').localeCompare(a.data || ''));
  /* quem entrou: uma vaga fechada tem exatamente um IN na base, mas a leitura
     aceita mais de um caso a planilha passe a registrar vaga com 2 posições */
  const ins = v.cands.filter(c => c.desfecho === 'IN');
  const funil = funilNiveis(v.cands);

  $('#drh-ficha').innerHTML = `
    <div class="fh">
      <button class="fechar" id="drh-bFechar" aria-label="Fechar">&times;</button>
      <div class="t">${esc(v.vaga || 'Vaga sem título')}</div>
      <div class="s">${esc(v.req.startsWith('ANT-') ? 'Sem requisição — antecipação de rampa' : 'Req. ' + v.req)}
        · ${esc(v.cli)}${v.dep ? ' · ' + esc(v.dep) : ''}${v.proj ? ' — ' + esc(v.proj) : ''}</div>
      <div style="margin-top:11px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <span class="pill p-${CLS[v.sit]}">${v.sit}</span>
        ${v.cx ? `<span class="pill p-${CLSC[v.cx]}">Complexidade ${v.cx.toLowerCase()}</span>` : ''}
        ${v.gupy ? `<span class="sm">Gupy: ${esc(v.gupy)}</span>` : ''}
        ${v.dias != null ? `<span class="sm">· fechou em ${v.dias} dias</span>` : ''}
      </div>
      ${ins.length ? `<div class="contratado">
        <span class="ck">${ins.length > 1 ? 'Contratados' : 'Contratado'}</span>
        <span class="cv">${ins.map(c => esc(c.nome || '—')).join(' · ')}</span>
        <span class="cd">${ins.map(c =>
          [c.rec ? 'abordou: ' + esc(c.rec) : '', c.origem ? esc(c.origem) : '',
           c.data ? 'IN em ' + dbr(c.data) : ''].filter(Boolean).join(' · ')).join(' | ')}</span>
      </div>` : ''}
    </div>

    <div class="fb"><h3>Perfil da vaga</h3><div class="campos">
      ${camp('Senioridade', v.sen)}${camp('Modalidade', v.mod)}${camp('Motivo', v.motivo)}
      ${camp('Gestor', v.gestor)}${camp('Responsável', v.resp)}${camp('Mês da rampa', v.mes)}
      ${camp('Rampa', v.rampa)}
      ${/* as duas datas de fechamento, lado a lado: o que o orçamento previu e o
            que o DRH espera hoje. Separadas de propósito — a diferença entre elas
            é o remanejamento, e juntá-las num campo só o apagaria. */''}
      ${camp('Fechamento planejado', v.plan ? rotuloMesR(v.plan.slice(0, 7)) : '')}
      ${camp('Fechamento previsto', v.mesOut ? rotuloMesR(v.mesOut.slice(0, 7)) : '')}
      ${v.replace && v.replace !== 'N/A' ? camp('Substitui', v.replace) : ''}
      ${camp('Recebida em', dbr(v.receb))}${v.fechouEm ? camp('IN em', dbr(v.fechouEm)) : ''}
      ${camp('Currículos avaliados', v.cands.length)}
    </div></div>

    <div class="fb"><h3>Funil desta vaga</h3>
      <div class="funil ficha-funil">${funilHTML(funil, true)}</div></div>

    ${regua ? `<div class="fb"><h3>Régua do processo</h3><div class="regua">${regua}</div></div>` : ''}

    <div class="fb" style="border-bottom:none">
      <h3>Currículos avaliados (${v.cands.length})</h3>
      <div class="tw"><table>
        <thead><tr><th>Candidato</th><th>Origem</th><th>Abordou</th><th>Parou em</th><th class="n">Data</th></tr></thead>
        <tbody>${cands.map(c => `<tr>
          <td><span class="vg">${esc(c.nome || '—')}</span>${c.obs ? `<br><span class="sm">${esc(c.obs)}</span>` : ''}</td>
          <td>${esc(c.origem || '—')}${c.fonte ? `<br><span class="sm">${esc(c.fonte)}</span>` : ''}</td>
          <td>${esc(c.rec || '—')}</td>
          <td><span class="pill p-${CLSD[c.desfecho]}">${c.desfecho === 'IN' ? 'Contratado' : esc(c.desfecho)}</span>
            ${c.etapa && c.desfecho !== 'IN' ? `<br><span class="sm">${esc(c.etapa)}</span>` : ''}</td>
          <td class="n">${dbr(c.data)}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>`;
  $('#drh-overlay').hidden = false;
  $('#drh-bFechar').onclick = fecharFicha;
  $('#drh-ficha').scrollTop = 0;
  $('#drh-bFechar').focus();
}
function fecharFicha() { const ov = $('#drh-overlay'); if (ov) ov.hidden = true; }
/* O overlay vive dentro do container da aba; a tecla Escape é registrada uma
   única vez, e procura o overlay pela raiz corrente (nada vaza ao remontar). */
let escLigado = false;
function ligarFicha() {
  const ov = $('#drh-overlay');
  if (ov) ov.onclick = e => { if (e.target.id === 'drh-overlay') fecharFicha(); };
  if (!escLigado) {
    escLigado = true;
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharFicha(); });
  }
}
/* ===================================================== DESLIGAMENTOS */
/* ⚠️ Esta subaba é SÓ DE 2026, por decisão do Fábio (17/09).
   O questionário de percepção — as 15 dimensões, o retorno — só passou a ser
   aplicado em 2026, então misturar 2024 na mesma tela comparava método, não
   realidade. Cortar a base na origem (aqui) deixa todo o resto simples: nenhum
   bloco abaixo precisa lembrar de filtrar ano, e o filtro de Ano deu lugar ao
   de Mês. A base completa segue em DESL.regs para quem precisar da série. */
const ANO_DESL = '2026';
const REGS = DESL.regs.filter(r => String(r.ano) === ANO_DESL);
const DMETA = DESL.meta;
const estD = {mes: '', dep: '', tipo: '', contrato: '', skill: '', sigilo: false, lid: false,
              /* a ordem da tabela de liderança: 'nota' (pior no topo, o padrão
                 de diagnóstico) ou 'az' — reunião de 14/10/2026 */
              lidOrd: 'nota',
              /* a lista de "Outras empresas" aberta, em "Para onde as pessoas
                 foram". Nasce fechada: são treze nomes de uma saída cada. */
              destResto: false};
const NOTAS = ['Ótimo', 'Bom', 'Ruim'];
const CLSN = {'Ótimo': 'otimo', 'Bom': 'bom', 'Ruim': 'ruim'};
const MESES_ORD = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// as notas vêm compactadas em "nt": uma letra por dimensão, na ordem de DMETA.dims
const COD = {O: 'Ótimo', B: 'Bom', R: 'Ruim'};
const notaDe = (r, i) => r.nt ? (COD[r.nt[i]] || '') : '';

/* casa um registro com o filtro, podendo ignorar um campo — é o que permite
   montar as opções de cada select a partir do que os OUTROS filtros deixaram */
function casaD(r, exceto) {
  return (exceto === 'mes' || !estD.mes || r.mes === estD.mes) &&
    (exceto === 'dep' || !estD.dep || r.dep === estD.dep) &&
    (exceto === 'tipo' || !estD.tipo || r.tipo === estD.tipo) &&
    (exceto === 'contrato' || !estD.contrato || r.contrato === estD.contrato) &&
    (exceto === 'skill' || !estD.skill || r.skill === estD.skill);
}
const filtrarD = () => REGS.filter(r => casaD(r));
const baseQuest = () => REGS.filter(r => r.respondeu && casaD(r));

/* as dimensões que falam de liderança, pelo nome que elas têm em DMETA.dims */
const DIMS_LIDER = /gerênc|gerenc|lideran/i;

/* ⚠️ OS TRÊS TIPOS DE DESLIGAMENTO, COM A GRAFIA DA PLANILHA. A reunião de
   14/10/2026 os chamou de "demitido", "demissionário" e "término de contrato";
   a coluna `TIPO` escreve "Dispensa sem justa causa", "Pedido de demissão" e
   "Término de contrato", e é essa grafia que o filtro do topo oferece.
   Traduzir aqui faria o gráfico e o filtro nomearem a mesma coisa de dois
   jeitos (regra 3).
   A ORDEM é de leitura, não de volume: decisão da empresa → decisão da pessoa →
   fim de prazo. Volume mudaria a ordem das cores toda semana.
   ⚠️ Tipo fora da lista NÃO é descartado: cai em `SEM_TIPO` e aparece com o
   cinza de reserva. Valor novo na origem não pode derrubar tela nenhuma — é a
   lição do `CLI_COLOR` e do `NN_COR`. */
const ORDEM_TIPO = ['Dispensa sem justa causa', 'Pedido de demissão', 'Término de contrato'];
const SEM_TIPO = '(sem tipo registrado)';
const COR_TIPO = {
  'Dispensa sem justa causa': '#BF360C',
  'Pedido de demissão':       '#F7941D',
  'Término de contrato':      '#1565C0',
};
const corTipo = t => COR_TIPO[t] || '#9E9E9E';

/* ⚠️ O NOME DO TEMA DE ELOGIO MORA NUMA CONSTANTE, e não espalhado em quatro
   comparações de string. Ele decide coisas diferentes em lugares diferentes —
   se a avaliação conta como positiva, se o depoimento vai para o fim da lista,
   que moldura ele ganha e (desde 14/10/2026) que ele NÃO entra em "Temas
   críticos". A grafia é a do gerador (`meta.temas`); se ela mudar, muda num
   lugar só, em vez de o elogio virar crítica em três telas e tailspin numa. */
const TEMA_ELOGIO = 'Elogio e reconhecimento';

/* ⚠️ A AVALIAÇÃO DE CADA SAÍDA MORA NUMA FUNÇÃO SÓ. Ela alimenta os dois
   cartões do topo ("Avaliação positiva" e "Avaliação moderada e negativa") e,
   desde 14/10/2026, o corte das duas nuvens de palavras. Escrita duas vezes, o
   dia em que uma fosse ajustada a nuvem passaria a contradizer o cartão logo
   acima dela, e nada acusaria.

   A ordem de precedência é a do Fábio (28/09/2026): vale o CLIMA quando a
   pessoa respondeu o questionário — é nota que ela mesma deu —, e só quando não
   há nota o comentário decide. "Bom" conta no segundo grupo, como diz o rótulo
   do cartão. Quem não tem nem nota nem comentário fica fora das duas contas. */
const I_CLIMA = () => DMETA.dims.indexOf('Clima organizacional');

/* ⚠️ QUANDO UM DEPOIMENTO É ELOGIO — e a regra antiga errava dos dois lados
   (Fábio, 14/10/2026, apontando dois textos positivos com a tarja vermelha).

   Ela era "o ÚNICO tema é Elogio e reconhecimento", e isso é estreito demais:
   quem elogia costuma dizer DE QUE está elogiando, e aí o depoimento ganha um
   segundo tema. Os dois textos que ele citou carregam `Liderança e feedback` junto, e
   caíam na cor de crítica.

   ⚠️ MAS "TEM O TEMA ELOGIO" SOZINHO É LARGO DEMAIS. O terceiro texto da mesma
   lista começa com um elogio e segue para uma crítica
   dura: ele também tem o tema elogio. Quem desempata é a nota que a própria
   pessoa deu ao Clima organizacional — ali é **Ruim**.

       elogio entre os temas  E  clima ≠ Ruim  →  depoimento tailspin

   ℹ️ Isto NÃO contradiz os cartões do topo, embora pareça: lá "Bom" conta no
   grupo "moderada e negativa", e aqui um depoimento com clima Bom pode ser
   elogio puro. São perguntas diferentes — a distribuição das notas × o teor do
   texto —, e a legenda da seção diz o que a cor significa. */
function vozPositiva(r) {
  if (!(r.temas || []).includes(TEMA_ELOGIO)) return false;
  const i = I_CLIMA();
  return (i >= 0 ? notaDe(r, i) : '') !== 'Ruim';
}
function avalDesl(r) {
  const i = I_CLIMA();
  const n = i >= 0 ? notaDe(r, i) : '';
  if (n) return n === 'Ótimo' ? 'pos' : 'neg';
  if (r.coment) return (r.temas || []).includes(TEMA_ELOGIO) ? 'pos' : 'neg';
  return '';
}

function renderDesl() {
  const rs = filtrarD(), q = baseQuest();
  const vol = rs.filter(r => r.voluntario), meses = rs.map(r => r.meses).filter(m => m != null);
  const precoce = meses.filter(m => m <= 6).length;
  const retAlta = rs.filter(r => r.retorno === 'Alta').length;
  const comRet = rs.filter(r => r.retorno).length;

  /* ── ENTREVISTAS: realizadas x pendentes ────────────────────────────────────
     Vem do STATUS da planilha ("OK" = realizada), e NÃO do questionário:
     `aplicado`/`respondeu` falam de quem respondeu as 15 dimensões, que é outra
     pergunta. Em 2026: 106 OK, 5 em agendamento, 1 pendente. */
  const feitas = rs.filter(r => (r.status || '') === (DMETA.statusFeita || 'OK'));
  const pend = rs.length - feitas.length;

  /* ── AVALIAÇÃO POSITIVA x MODERADA E NEGATIVA ───────────────────────────────
     Pedido do Fábio (28/09/2026): "pelo comentário OU pelo clima organizacional".
     São duas fontes e uma ordem de precedência, escrita aqui para ninguém ter de
     adivinhar: vale o CLIMA quando a pessoa respondeu o questionário (é nota que
     ela mesma deu), e só quando não há nota o comentário decide.

     ⚠️ "BOM" CONTA NO SEGUNDO GRUPO, e é o que o rótulo diz. Quando o cartão
     virou "Avaliação moderada e negativa", a escala de três notas passou a se
     repartir em duas: Ótimo é a positiva, **Bom é a moderada** e Ruim a
     negativa. Antes Bom contava como positiva e o cartão dizia X% — com a
     leitura nova o número muda, e muda por causa do rótulo, não de erro.

     Quem não tem nem nota nem comentário fica FORA das duas contas, e o cartão
     diz sobre quantos ele fala: percentual sobre base que não é a do filtro,
     sem dizer, é o que a regra 4 chama de escolher em silêncio. */
  const avaliados = rs.map(avalDesl).filter(Boolean);
  const posit = avaliados.filter(a => a === 'pos').length;
  const negat = avaliados.length - posit;

  /* ⚠️ QUATRO CARTÕES NO TOPO, o resto em "Outras informações" (Fábio,
     28/09/2026). Eram nove, e nove cartões de peso igual não têm hierarquia:
     tudo vira ruído e nada é a manchete. Os quatro que ficaram são a leitura
     de abertura — quantos saíram, como avaliaram e há quanto tempo estavam. */
  /* o `t` é o hint que diz O QUE o cartão mede (Fábio, 15/10/2026); sem ele o
     cartão sai sem `title`, como antes */
  const card = k => `<div class="kpi ${k.c}"${k.t ? ` title="${esc(k.t)}"` : ''}>` +
    `<div class="n">${k.n}</div>` +
    `<div class="l">${k.l}</div><div class="d">${k.d}</div>${k.extra || ''}</div>`;
  const medM = mediana(meses);

  /* ⚠️ A FAIXA DE MOTIVOS DENTRO DO CARTÃO SAIU no mesmo dia em que entrou
     (Fábio, 14/10/2026: "voltar ao que era antes, tirar essa barra e motivos").
     A reunião pediu os motivos "mais visuais"; a barra empilhada com legenda
     ocupava metade do cartão e repetia, em miniatura, o gráfico de barras que
     está inteiro três blocos abaixo. Fica o registro para não ser reinventada —
     o `extra` do `card()` continua existindo e serve a qualquer cartão. */
  $('#drh-dKpis').innerHTML = [
    {n: num(rs.length), l: 'Total de Desligamentos',
     d: estD.mes ? 'em ' + estD.mes + ' de ' + ANO_DESL : 'em ' + ANO_DESL, c: '',
     t: 'Pessoas que saíram da unidade no período — por pedido delas, por '
        + 'dispensa ou por fim de contrato.'},
    {n: avaliados.length ? pct(posit, avaliados.length) : '—', l: 'Avaliação positiva',
     d: posit + ' de ' + avaliados.length + ' com clima ou comentário', c: 'f',
     t: 'Quem saiu avaliando bem a experiência na casa, pela nota que deu ao '
        + 'clima organizacional na entrevista de desligamento.\n\n'
        + 'O denominador é só quem respondeu à entrevista — quem saiu sem '
        + 'entrevista não entra em nenhum dos dois cartões.'},
    {n: avaliados.length ? pct(negat, avaliados.length) : '—', l: 'Avaliação moderada e negativa',
     d: negat + ' de ' + avaliados.length + ' com clima ou comentário', c: 'x',
     t: 'Quem saiu com ressalvas ou insatisfeito, pela nota dada ao clima '
        + 'organizacional.\n\n"Bom" conta aqui, e não no cartão ao lado: só '
        + '"Ótimo" é tratado como avaliação plenamente positiva.'},
    {n: medM != null ? (medM / 12).toFixed(1).replace('.', ',') + ' a' : '—',
     l: 'Tempo de casa mediano', d: medM != null ? medM.toFixed(0) + ' meses' : '', c: 'o',
     t: 'Quanto tempo ficou na casa a pessoa do meio da fila — metade saiu '
        + 'antes disso, metade depois.\n\nMediana e não média, porque alguns '
        + 'poucos casos de vinte anos puxariam a média para cima e esconderiam '
        + 'a saída precoce.'},
  ].map(card).join('');

  /* os demais, no fim da página. "Readmissíveis" saiu de vez em 28/09/2026. */
  $('#drh-dOutros').innerHTML = [
    {n: num(feitas.length), l: 'Entrevistas realizadas',
     d: rs.length ? pct(feitas.length, rs.length) + ' dos desligamentos' : '', c: 'f',
     t: 'Quantas saídas o DRH conseguiu entrevistar. É a cobertura de tudo o '
        + 'que esta subaba mostra: o que não foi entrevistado não tem opinião '
        + 'registrada em lugar nenhum.'},
    {n: num(pend), l: 'Entrevistas pendentes',
     d: pend ? 'em agendamento ou sem agendar' : 'nenhuma em aberto', c: pend ? 'x' : '',
     t: 'Saídas que ainda não foram entrevistadas — agendadas ou nem isso. '
        + 'Cada uma é uma leitura que o instituto ainda pode recuperar.'},
    {n: pct(vol.length, rs.length), l: 'Por iniciativa da pessoa', d: vol.length + ' pedidos de demissão', c: 'x',
     t: 'Quantas saídas foram decisão de quem saiu, e não da empresa.\n\n'
        + 'É o indicador de retenção: subir aqui quer dizer que as pessoas '
        + 'estão escolhendo ir embora.'},
    {n: precoce ? pct(precoce, meses.length) : '—', l: 'Saíram em até 6 meses', d: precoce + ' de ' + meses.length + ' com data', c: '',
     t: 'Quem deixou a casa no primeiro semestre de contrato.\n\nSaída precoce '
        + 'costuma apontar para expectativa desalinhada na contratação ou para '
        + 'problema na entrada — não para o trabalho em si.'},
    {n: comRet ? pct(retAlta, comRet) : '—', l: 'Possibilidade alta de retorno',
     d: retAlta + ' de ' + comRet + ' avaliados', c: 'f',
     t: 'Quantos dos que saíram o DRH considera que seriam bem-vindos de volta '
        + 'e provavelmente voltariam.'},
  ].map(card).join('');

  /* ---- skills perdidas — a coluna SKILL TECNICA da entrevista.
     As grafias vêm como estão na planilha (só o typo corrigido no gerador):
     juntar "Testes manuais" com "Testes automatizados" seria inventar uma
     taxonomia que a origem não tem. */
  /* ⚠️ ESTE BLOCO IGNORA O FILTRO DE MÊS (Fábio, 28/09/2026): a competência que
     o instituto está perdendo é leitura do ANO. Num mês qualquer o gráfico virava
     meia dúzia de barras de altura 1, que não diz nada. Os outros filtros
     (departamento, tipo, contrato, skill) continuam valendo — é `casaD(r,'mes')`
     que faz exatamente isso: casa tudo menos o mês. */
  const rsAno = REGS.filter(r => casaD(r, 'mes'));
  const sk = {};
  rsAno.forEach(r => {
    if (!r.skill) return;
    const g = sk[r.skill] || (sk[r.skill] = {v: 0, t: {}});
    g.v++;
    const t = r.tipo || SEM_TIPO;
    g.t[t] = (g.t[t] || 0) + 1;
  });
  const sks = Object.entries(sk).sort((a, b) => b[1].v - a[1].v || a[0].localeCompare(b[0], 'pt-BR'));
  const comSkill = sks.reduce((s, [, g]) => s + g.v, 0);
  /* o "N de N com skill registrada" saiu a pedido do Fábio; o que a nota abaixo
     do gráfico diz (quantas ficaram de fora) cobre o que importa */
  $('#drh-dNSkill').textContent = ANO_DESL + (estD.mes ? ' · ano todo, não só ' + estD.mes : '');
  /* ⚠️ CADA COLUNA É EMPILHADA PELO TIPO DE DESLIGAMENTO (reunião de
     14/10/2026): "demitido", "demissionário" e "término de contrato". A altura
     total continua sendo quantas pessoas saíram com aquela skill — o que muda é
     saber se o instituto a está PERDENDO ou DISPENSANDO, que é a pergunta do
     título do bloco.

     ⚠️ OS RÓTULOS SÃO OS DA PLANILHA, não os da ata: a coluna traz "Pedido de
     demissão", "Dispensa sem justa causa" e "Término de contrato", e o filtro
     "Tipo de desligamento" ali em cima usa esses mesmos três. Rebatizá-los aqui
     faria o gráfico e o filtro chamarem a mesma coisa por nomes diferentes
     (regra 3) — a legenda imprime o nome da origem. */
  const tiposNaBase = ORDEM_TIPO.filter(t => sks.some(([, g]) => g.t[t]))
    .concat(sks.some(([, g]) => g.t[SEM_TIPO]) ? [SEM_TIPO] : []);
  colunasVerticais('#drh-dSkills', sks.map(([k, g]) => ({
    rot: k, v: g.v,
    segs: tiposNaBase.map(t => ({v: g.t[t] || 0, cor: corTipo(t), rot: k + ' — ' + t + ': ' + (g.t[t] || 0)})),
    tit: k + ' — ' + plural(g.v, 'pessoa') + ' · ' + pct(g.v, comSkill) + '\n· ' +
         tiposNaBase.filter(t => g.t[t]).map(t => t + ': ' + g.t[t]).join('\n· '),
  })));
  $('#drh-dSkillLeg').innerHTML = tiposNaBase.map(t =>
    `<span><i style="background:${corTipo(t)}"></i>${esc(t)}</span>`).join('');
  const semSkill = rsAno.length - comSkill;
  $('#drh-dSkillSem').innerHTML = semSkill
    ? `<b>${semSkill}</b> ${semSkill === 1 ? 'saída não tem' : 'saídas não têm'} skill registrada na entrevista e ${semSkill === 1 ? 'fica' : 'ficam'} fora deste gráfico.`
    : '';

  // ---- motivos (sem "Não informado" e "Sem registro", por decisão do Fábio)
  const mot = {};
  rs.forEach(r => {
    const k = r.motivo;
    if (!k || k === 'Não informado' || k === 'Sem registro') return;
    mot[k] = (mot[k] || 0) + 1;
  });
  const mots = Object.entries(mot).sort((a, b) => b[1] - a[1]);
  const comMot = mots.reduce((s, [, v]) => s + v, 0);
  $('#drh-dNMotivo').textContent = comMot + ' com motivo registrado';
  barras('#drh-dMotivos', mots.map(([k, v]) => ({
    rot: k, titulo: k,
    segs: [{v, cls: 'media'}],
    val: v + ' · ' + pct(v, comMot)})), {rot: '186px', val: '96px'});

  // ---- percepções gerais (era "termômetro"); a barra passou a trazer o %
  const dims = DMETA.dims.map((d, i) => {
    const c = {'Ótimo': 0, 'Bom': 0, 'Ruim': 0};
    q.forEach(r => { const n = notaDe(r, i); if (n) c[n]++; });
    const base = c['Ótimo'] + c.Bom + c.Ruim;
    return {d, c, base, ruim: base ? c.Ruim / base : 0};
  /* ⚠️ LIDERANÇA E GERÊNCIA PRIMEIRO (Fábio, 28/09/2026), e só depois o resto
     pela pior avaliação. Antes a ordem era só "mais ruim no topo", e as
     dimensões de liderança — que são as que o DRH vai atrás — caíam no meio da
     lista de 15 conforme a semana. */
  }).filter(x => x.base).sort((a, b) =>
    (DIMS_LIDER.test(b.d) ? 1 : 0) - (DIMS_LIDER.test(a.d) ? 1 : 0) ||
    b.ruim - a.ruim || b.c.Bom / b.base - a.c.Bom / a.base);
  $('#drh-dNTermo').textContent = q.length + ' respondentes';
  const linhaDim = x => ({
    rot: x.d, titulo: x.d,
    segs: NOTAS.map(n => ({
      v: 100 * x.c[n] / x.base, cls: CLSN[n],
      rot: x.c[n] + ' ' + n,
      // o rótulo dentro da barra: fatia pequena não cabe texto
      txt: x.c[n] && (100 * x.c[n] / x.base) >= 9 ? Math.round(100 * x.c[n] / x.base) + '%' : '',
    })),
    /* ⚠️ A PORCENTAGEM DO "RUIM" SAI SEMPRE, na coluna da direita (reunião de
       14/10/2026). Dentro da barra ela só aparece quando a fatia passa de 9% —
       e é justamente a dimensão com pouco "Ruim" que alguém quer medir contra as
       outras. Fora da barra, cabe em qualquer tamanho, e a coluna inteira se lê
       de cima a baixo como um ranking do negativo, que é a ordem da tabela. */
    val: `<b class="c-ruim-txt">${Math.round(100 * x.c.Ruim / x.base)}%</b>` +
         `<span style="color:var(--fraco)"> ruim · ${x.base} resp.</span>`,
  });
  barras('#drh-dTermo', dims.map(linhaDim), {rot: '234px', val: '126px', max: 100});

  // ---- temas críticos: uma cor só, sem a barra verde do elogio
  const comentarios = rs.filter(r => r.coment);
  const tem = {};
  comentarios.forEach(r => (r.temas || []).forEach(t => tem[t] = (tem[t] || 0) + 1));
  /* ⚠️ "ELOGIO E RECONHECIMENTO" SAIU DAQUI (reunião de 14/10/2026). Num bloco
     chamado "Temas críticos", o elogio se lia como crítica — e era o que a ata
     chamou de "entendimento estranho". Ele não sumiu do painel: continua
     marcando o depoimento em "O que eles disseram" e continua sendo o que
     classifica uma avaliação como positiva no cartão do topo. */
  const elogios = tem[TEMA_ELOGIO] || 0;
  const tems = Object.entries(tem).filter(([k]) => k !== TEMA_ELOGIO)
    .sort((a, b) => b[1] - a[1]);
  const comCrit = comentarios.filter(r => (r.temas || []).some(t => t !== TEMA_ELOGIO)).length;
  $('#drh-dNTemas').textContent = comCrit + ' de ' + comentarios.length + ' depoimentos' +
    (elogios ? ' · ' + elogios + ' só com elogio, fora daqui' : '');
  barras('#drh-dTemas', tems.map(([k, v]) => ({
    rot: k, titulo: k,
    segs: [{v, cls: 'ruim'}],
    val: v + ' · ' + pct(v, comentarios.length)})), {rot: '196px', val: '92px'});

  /* ---- para onde as pessoas foram ------------------------------------------
     A coluna de destino da planilha é usada para DUAS coisas: empresa e, em
     algumas linhas, o motivo do desligamento. O gerador já separou (só empresa
     chega em `destino`); aqui a nota diz o que ficou de fora, senão a diferença
     entre "112 saíram" e "14 no gráfico" parece dado perdido. */
  const dest = {};
  rs.forEach(r => { if (r.destino) dest[r.destino] = (dest[r.destino] || 0) + 1; });
  const dests = Object.entries(dest)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
  const comDest = dests.reduce((s, [, v]) => s + v, 0);
  $('#drh-dNDest').textContent = comDest
    ? comDest + ' de ' + rs.length + ' com destino informado' : 'sem destino informado';
  /* ⚠️ TOP 3 EM DESTAQUE E O RESTO JUNTO (reunião de 14/10/2026). A lista é uma
     cauda de empresas com uma saída cada, e vinte barras de tamanho 1 escondem
     as três que importam. As três do topo ficam como barra; as demais viram UMA
     barra agregada, e os nomes saem logo abaixo, em linha.

     ⚠️ O RESTO NÃO É DESCARTADO: "Outras N empresas" tem a sua barra, na mesma
     régua, e a lista nomeia todas. Agrupamento que esconde o que agrupou é o que
     a regra 4 proíbe.

     ⚠️ O CORTE RECUA NO EMPATE, nunca avança — e a primeira versão fazia o
     contrário, o que anulava o pedido inteiro. Esta base é NODE 4, OLYMPIA 3 e
     uma cauda de treze empresas com 1: estendendo o corte para não partir o
     empate, ele engolia a cauda toda e as quinze barras voltavam. Recuando, o
     topo fica com as duas que de fato se destacam e as treze empatadas vão
     juntas — que é como se lê "top 3" quando não há um terceiro destacado.
     Se TODAS estiverem empatadas, o recuo zeraria o topo; aí vale o corte por
     posição, senão o bloco viraria uma barra agregada e nada mais. */
  const TOPO_DEST = 3;
  let corteD = Math.min(TOPO_DEST, dests.length);
  while (corteD > 0 && corteD < dests.length && dests[corteD - 1][1] === dests[corteD][1]) corteD--;
  if (!corteD) corteD = Math.min(TOPO_DEST, dests.length);
  const topoD = dests.slice(0, corteD), restoD = dests.slice(corteD);
  const restoN = restoD.reduce((s, [, v]) => s + v, 0);
  /* ⚠️ "Outras empresas" É UM BOTÃO, e a lista só aparece quando se clica nele
     (Fábio, 14/10/2026). Antes os nomes saíam numa linha fixa embaixo do
     gráfico: treze nomes em corpo miúdo ocupavam a mesma altura das três barras
     que importam, e o bloco passava a ser mais rodapé do que gráfico.
     O rótulo também perdeu o número — "Outras 13 empresas" dizia duas vezes o
     que a coluna da direita já diz. */
  barras('#drh-dDestinos', topoD.map(([k, v]) => ({
    rot: k, titulo: k,
    segs: [{v, cls: 'media'}],
    val: v + ' · ' + pct(v, comDest)}))
    .concat(restoN ? [{
      rot: 'Outras empresas',
      titulo: plural(restoD.length, 'empresa') + ' com ' +
        (restoD[0] ? plural(restoD[0][1], 'saída') : '') + ' ou menos. Clique para ver a lista.',
      acao: () => { estD.destResto = !estD.destResto; renderDesl(); },
      segs: [{v: restoN, cls: 'fraca'}],
      val: restoN + ' · ' + pct(restoN, comDest)}] : []),
    {rot: '220px', val: '92px'});
  /* a seta no rótulo do agregado diz que ele abre — `barras()` já marca o
     rótulo clicável com a classe `clic`, mas uma linha clicável entre duas que
     não são precisa de um sinal que se veja sem passar o mouse */
  if (restoN) {
    const rotResto = $('#drh-dDestinos').lastElementChild.querySelector('.rot');
    if (rotResto) rotResto.innerHTML =
      '<span class="dr-chev' + (estD.destResto ? ' on' : '') + '">▶</span>Outras empresas';
  }
  $('#drh-dDestResto').innerHTML = restoN && estD.destResto
    ? restoD.map(([k, v]) =>
        `<span class="dr-i">${esc(k)}<b>${v}</b></span>`).join('')
    : '';
  /* ⚠️ "não se aplica" NÃO é motivo. São dois grupos diferentes e a primeira
     versão desta frase juntava os dois, chamando 84 "não se aplica" de "motivo
     no lugar da empresa". Contados DENTRO do filtro (e não pela base inteira,
     que é de 393 linhas contra as 112 do gráfico). */
  const semDest = rs.filter(r => r.destinoObs === 'sem destino').length;
  const comMotivo = rs.filter(r => r.destinoObs === 'motivo').length;
  const embranco = rs.length - comDest - semDest - comMotivo;
  /* a repartição do que a coluna traz, em números — o parágrafo virou tooltip */
  const dica = [
    `${comDest} com empresa de destino`,
    semDest ? `${semDest} marcadas como "não se aplica"` : '',
    embranco ? `${embranco} em branco` : '',
    comMotivo ? `${comMotivo} com o motivo do desligamento no lugar da empresa (fora do gráfico)` : '',
  ].filter(Boolean).join('\n· ');
  $('#drh-dDestNota').innerHTML = comDest
    ? `<span title="${esc('Das ' + rs.length + ' saídas do filtro:\n· ' + dica)}"
         style="border-bottom:1px dotted var(--fraco);cursor:help"><b>${comDest}</b> de
         <b>${rs.length}</b> saídas com empresa informada</span>`
    : 'Nenhuma empresa de destino neste filtro.';

  renderLideranca(q);
  renderSwot(dims);
  renderNuvem(comentarios);
  renderVozes(comentarios);
}

/* ═══════════════════════════════════════ NUVEM DE PALAVRAS
   Pedida na reunião de 14/10/2026: "emergir as palavras que se sobressaíram nos
   comentários". A fonte é o mesmo campo que alimenta "O que eles disseram", e
   ela segue o filtro da subaba.

   ⚠️ SEM BIBLIOTECA. O painel não carrega CDN (regra 6), e uma nuvem de verdade
   — com palavras giradas e encaixadas — é um algoritmo de colisão inteiro. Aqui
   são `<span>` em linha, com o CORPO proporcional à frequência: perde-se o
   desenho rebuscado e ganha-se uma leitura que cabe em qualquer largura e que
   qualquer um consegue conferir contra os depoimentos.

   ⚠️ A ESCALA É PELA RAIZ, não linear. Com 39 depoimentos a palavra mais comum
   aparece uma dúzia de vezes e a cauda uma só: proporcional ao número, a maior
   ficaria 12× maior que as outras e o resto viraria letra ilegível.

   ⚠️ AS PALAVRAS VAZIAS SÃO UMA LISTA EXPLÍCITA, e o que não está nela aparece.
   Filtrar "por frequência" (tirar o que é comum demais) esconderia justamente o
   termo que se repete porque é o assunto — que é o que a nuvem existe para
   mostrar. Números, palavras de até três letras e nomes de mês ficam de fora. */
const NUVEM_VAZIAS = new Set(('a as o os um uma uns umas de do da dos das em no na nos nas ' +
  'por para pelo pela com sem sob sobre entre ao aos à às e ou mas que se não sim ' +
  'eu me meu minha mim nós nosso nossa você vocês ele ela eles elas seu sua dele dela ' +
  'isso isto aquilo esse essa este esta aquele aquela lá aqui ali já ainda mais menos ' +
  'muito muita muitos muitas pouco pouca todo toda todos todas outro outra outros outras ' +
  'ser sou é são era eram foi foram sendo sido estar está estão estava estavam estou ' +
  'ter tem têm tinha tinham tive teve tenho haver há havia fazer faz fez fazia feito ' +
  'ficar fica ficou poder pode podia posso dar dá deu ir vai foi vou quando onde como ' +
  'porque pois então também só até desde após antes durante cada qual quais quanto ' +
  'mesmo mesma assim talvez sempre nunca nada tudo algo alguém alguns algumas ' +
  'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro ' +
  /* ⚠️ OS VERBOS DE RELATO SAEM. "Relatou" aparecia em 39 dos 39 depoimentos e
     "informou" em 28: eles são de quem ESCREVEU a nota da entrevista, não de
     quem saiu, e no topo da nuvem empurravam para baixo as palavras que o bloco
     existe para mostrar. É filtro de forma, não de conteúdo — nenhum assunto é
     removido por ser frequente demais. */
  'relatou relata relatos relato informou informa informado disse dizer comentou ' +
  'comenta mencionou menciona citou cita afirmou afirma destacou destaca ressaltou ' +
  'ressalta colaborador colaboradora entrevista entrevistado entrevistada ' +
  /* ⚠️ Mais conectivos que escaparam e subiram ao topo de uma das colunas: são
     forma, não assunto. Saíram depois de ver a nuvem montada em 14/10/2026 —
     "através", "maneira" e "principalmente" apareciam entre as mais citadas de
     quem avaliou mal, e não dizem nada sobre o que a pessoa falou. */
  'através atraves maneira maneiras momento momentos principalmente apenas ' +
  'geral gerais houve seria seriam parte partes bastante inclusive porém porem ' +
  'demais enquanto qualquer sobretudo além alem'
  ).split(/\s+/));

/* ═══ O VOCABULÁRIO DE TEMAS DA NUVEM ═══════════════════════════════════════
   ⚠️ A NUVEM DEIXOU DE SER DE PALAVRAS REPETIDAS e passou a ser de TEMAS
   (Fábio, 14/10/2026): *"você usou palavras como falta, sentiu, houve, maior,
   parte, sentia — isso fica sem sentido. Coloque palavras que representam temas
   dos quais os comentários falam, por exemplo: cultura, liderança"*.

   Ele está certo: contar palavra crua mede o VOCABULÁRIO de quem escreveu a
   nota da entrevista, não o assunto de quem saiu. "Sentiu" aparecia em 4
   depoimentos porque é o verbo que a entrevistadora usa para introduzir o
   relato — não porque quatro pessoas falaram de sentir.

   ⚠️ ESTE MAPA É NOSSO, e é a única coisa deste painel que lê o texto livre e o
   classifica. Três coisas o mantêm honesto:
     · os TERMOS saíram do próprio corpus, não de uma lista genérica de RH — os
       radicais foram extraídos dos 39 depoimentos antes de o mapa ser escrito;
     · cada tema conta UMA VEZ POR DEPOIMENTO, e o tooltip diz em quantos de
       quantos ele apareceu e quais termos o compõem;
     · o que não casa com tema nenhum é CONTADO E DITO na nota (6 de 39 hoje),
       em vez de sumir — nuvem que esconde o que não entendeu é a regra 4 de
       novo.
   ⚠️ Tema sem ocorrência não é desenhado, mas FICA NA LISTA: Salário, Saúde,
   Carreira, Benefícios, Onboarding e Expectativa da vaga estão zerados hoje e
   aparecem sozinhos no dia em que alguém falar deles. Tirá-los da lista seria
   garantir que nunca apareçam.
   ⚠️ E ele não substitui o `temas` do gerador, que é editorial (classificado à
   mão, depoimento a depoimento) e alimenta "Temas críticos". São duas leituras
   com propósitos diferentes: lá, a classificação curada; aqui, o que o texto
   menciona. Se um dia divergirem muito, é sinal de que o mapa precisa de ajuste
   — não de que a curadoria está errada. */
const TEMAS_NUVEM = [
  {rot: 'Liderança',        t: ['lideranc', 'lider ', 'gestor', 'gestao', 'chefe', 'supervisor', 'coordenac']},
  {rot: 'Comunicação',      t: ['comunicac', 'transparen', 'alinhament']},
  {rot: 'Time',             t: ['time', 'equipe', 'colega']},
  {rot: 'Oportunidades',    t: ['oportunidad']},
  {rot: 'Atividades',       t: ['atividade', 'tarefa', 'demanda', 'rotina']},
  {rot: 'Acompanhamento',   t: ['acompanhament', 'orientac', 'suporte', 'apoio', 'mentoria']},
  {rot: 'Sobrecarga',       t: ['sobrecarg', 'burnout', 'estress', 'pressao', 'carga de trabalho', 'exaust', 'cansac']},
  {rot: 'Feedback',         t: ['feedback', 'devolutiva', 'retorno sobre', 'avaliacao de desempenho']},
  {rot: 'Clima',            t: ['clima', 'ambiente', 'convivenc']},
  {rot: 'Cliente',          t: ['cliente']},
  {rot: 'Projeto',          t: ['projeto', 'alocac']},
  {rot: 'Desenvolvimento',  t: ['desenvolvimento profissional', 'capacitac', 'treinament', 'aprendiz', 'estudo']},
  {rot: 'Reconhecimento',   t: ['reconhec', 'valoriz', 'elogi']},
  {rot: 'Infraestrutura',   t: ['infraestrutura', 'ferramenta', 'equipamento', 'maquina']},
  {rot: 'Processo seletivo', t: ['processo seletivo', 'selec']},
  {rot: 'Home office',      t: ['home office', 'presencial', 'hibrido', 'remoto']},
  {rot: 'Carreira',         t: ['carreira', 'crescimento', 'promoc', 'progress', 'evoluc']},
  {rot: 'Salário',          t: ['salari', 'remunerac']},
  {rot: 'Benefícios',       t: ['beneficio', 'vale ', 'plano de saude']},
  {rot: 'Saúde',            t: ['saude', 'psicolog', 'ansiedad', 'emocional']},
  {rot: 'Expectativa da vaga', t: ['expectativa', 'fit ', 'perfil da vaga']},
  {rot: 'Onboarding',       t: ['onboarding', 'integrac', 'admissa']},
];

/* ⚠️ A NUVEM VIROU DUAS, lado a lado (Fábio, 14/10/2026: "quando leio não dá
   pra sacar de cara o sentimento dos desligados").

   Uma nuvem de substantivos não carrega sentimento: "time", "liderança" e
   "atividades" são ASSUNTO, e apareciam misturados entre quem saiu satisfeito e
   quem saiu mal. O que carrega sentimento já está medido — a nota de **Clima
   organizacional** que a própria pessoa deu —, e é por ela que as duas colunas
   são separadas.

   ⚠️ O QUE NÃO FOI FEITO, e por quê: colorir cada palavra pelo "balanço" de
   positivos × negativos em que ela aparece. Com 39 depoimentos, a palavra mais
   citada está em 7 e a maioria em 2 ou 3 — "falta" sai 2 a 2, "oportunidade" 2
   a 2. Pintar isso de verde ou vermelho seria ruído com cara de sinal, e um
   léxico de sentimento nosso seria a regra 3 de novo: classificação inventada
   por cima da que a origem já tem.

   O que a divisão entrega, e dá para conferir depoimento a depoimento:
     só em quem avaliou BEM  → acompanhamento, agradeceu, gostou, oportunidades
     só em quem avaliou MAL  → gestão, cobrança, ambiente, percepção */
function renderNuvem(coments) {
  const box = $('#drh-dNuvem');
  if (!box) return;
  /* ⚠️ OS SIGILOSOS ENTRAM, mas só como CONTAGEM. A palavra solta não
     identifica ninguém, e deixá-los de fora daria uma nuvem que contradiz os
     temas ao lado. O que não aparece em lugar nenhum é a frase — que continua
     atrás do botão de "dado sensível", como sempre esteve. */
  /* ⚠️ UMA VEZ POR DEPOIMENTO, por tema. Sem isso, um texto que repete
     "liderança" oito vezes dominaria sozinho e a nuvem mediria o tamanho do
     comentário em vez de quantas pessoas falaram do assunto. */
  const txt = r => String(r.coment || '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
  const casa = (r, tema) => tema.t.some(t => txt(r).indexOf(t) >= 0);
  const contar = rs => TEMAS_NUVEM
    .map(tm => ({rot: tm.rot, t: tm.t, n: rs.filter(r => casa(r, tm)).length}))
    .filter(x => x.n);

  const LADOS = [
    {k: 'pos', rot: 'Quem avaliou bem', cls: 'ok',
     dica: 'Saídas em que o Clima organizacional foi "Ótimo" — ou, sem nota no ' +
           'questionário, cujo depoimento traz elogio e reconhecimento. É o mesmo ' +
           'corte do cartão "Avaliação positiva", no topo.'},
    {k: 'neg', rot: 'Quem avaliou mal ou moderado', cls: 'ruim',
     dica: 'Clima organizacional "Bom" ou "Ruim" — ou, sem nota, depoimento sem ' +
           'elogio. É o mesmo corte do cartão "Avaliação moderada e negativa".'},
  ];

  const grupos = LADOS.map(l => {
    const rs = coments.filter(r => avalDesl(r) === l.k);
    return Object.assign({}, l, {rs: rs, lista: contar(rs)});
  });
  const nPal = grupos.reduce((s, g) => s + g.lista.length, 0);
  /* ⚠️ O QUE NÃO CASOU COM TEMA NENHUM É CONTADO E DITO. Nuvem que esconde o
     que não entendeu dá a impressão de cobrir tudo (regra 4). */
  const semTema = coments.filter(r => !TEMAS_NUVEM.some(tm => casa(r, tm))).length;
  $('#drh-dNNuvem').textContent = coments.length
    ? nPal + ' temas · ' + plural(coments.length, 'depoimento')
    : 'sem depoimento no filtro';
  if (!nPal) {
    box.innerHTML = '<div class="vazio">' + (coments.length
      ? 'Nenhum dos temas conhecidos aparece nos depoimentos deste filtro.'
      : 'Nada no filtro atual.') + '</div>';
    $('#drh-dNuvemNota').innerHTML = '';
    return;
  }
  /* ⚠️ A RÉGUA DE TAMANHO É A MESMA NOS DOIS LADOS. Normalizada por coluna, um
     tema citado 2 vezes à direita sairia do tamanho de um citado 6 à esquerda,
     e as duas nuvens deixariam de ser comparáveis — que é justamente o que
     pô-las lado a lado existe para permitir. */
  const todas = grupos.reduce((a, g) => a.concat(g.lista.map(x => x.n)), []);
  const max = Math.max(...todas), min = Math.min(...todas);
  /* corpo de 15 a 46px, pela raiz: proporcional ao número, o maior ficaria
     várias vezes maior que a cauda e o resto viraria letra ilegível */
  const tam = n => {
    const t = max === min ? 1 : (Math.sqrt(n) - Math.sqrt(min)) / (Math.sqrt(max) - Math.sqrt(min));
    return (15 + t * 31).toFixed(1);
  };
  /* ⚠️ A COR É O LADO; o TOM, dentro dele, é o peso. Quatro tons da mesma
     família dão o aspecto de nuvem que o Fábio mostrou sem que a cor passe a
     significar categoria: num lado só, toda palavra pertence ao mesmo grupo. */
  const TONS = {pos: ['#1B5E20', '#2E7D32', '#43A047', '#6BA368'],
                neg: ['#8E2A1E', '#C0392B', '#D4572A', '#DE8A4A']};
  /* ⚠️ O MAIOR VAI NO MEIO. Em ordem decrescente simples, a nuvem vira uma
     escada do canto superior esquerdo e perde o aspecto de nuvem; alternando
     para os dois lados, o peso fica no centro, que é o desenho da referência. */
  const aoCentro = arr => {
    const out = [];
    arr.forEach((x, i) => { if (i % 2) out.unshift(x); else out.push(x); });
    return out;
  };
  box.innerHTML = grupos.map(g => {
    const ord = g.lista.slice().sort((a, b) => b.n - a.n ||
      a.rot.localeCompare(b.rot, 'pt-BR'));
    const tomDe = x => TONS[g.k][Math.min(TONS[g.k].length - 1,
      Math.floor((1 - (x.n - min) / (max - min || 1)) * TONS[g.k].length))];
    return '<div class="nv-col ' + g.cls + '">' +
      '<h5 title="' + esc(g.dica) + '">' + esc(g.rot) +
        '<b>' + g.rs.length + '</b></h5>' +
      (ord.length
        ? '<div class="nv-nuvem">' + aoCentro(ord).map(x =>
            '<span class="nv" style="font-size:' + tam(x.n) + 'px;color:' + tomDe(x) +
            '" title="' + esc(x.rot + ' — em ' + plural(x.n, 'depoimento') + ' de ' +
                g.rs.length + ' ' + (g.k === 'pos' ? 'com avaliação positiva'
                                                   : 'com avaliação moderada ou negativa') +
                '.\nTermos procurados no texto: ' + x.t.join(', ').trim() + '.') +
            '">' + esc(x.rot) + '</span>').join('') + '</div>'
        : '<div class="nv-vazia">Nenhum tema conhecido neste grupo.</div>') +
      '</div>';
  }).join('');
  $('#drh-dNuvemNota').innerHTML = 'Os <b>temas</b> que os depoimentos mencionam, ' +
    'contados <b>uma vez por depoimento</b> — o tamanho é em quantas pessoas falaram ' +
    'do assunto. As duas colunas são separadas pela <b>nota de Clima organizacional ' +
    'que a própria pessoa deu</b>, o mesmo corte dos cartões de avaliação no topo. ' +
    'Passe o mouse num tema para ver os termos que o compõem.' +
    (semTema ? ' <b>' + semTema + '</b> depoimento' + (semTema === 1 ? '' : 's') +
      ' não menciona' + (semTema === 1 ? '' : 'm') + ' nenhum tema conhecido e ' +
      (semTema === 1 ? 'fica' : 'ficam') + ' fora destas nuvens.' : '');
}

/* ═══ Avaliação da Liderança, por PL ═══════════════════════════════════════
   Pedido do Fábio (28/09/2026), no lugar do gráfico "Relacionamento com a
   liderança", que mostrava as três dimensões somadas e não dizia de QUEM.

   O PL é o `GESTOR DIRETO` da planilha. A nota geral é a média das três
   dimensões de liderança que a base tem, e o `+` abre exatamente o que a
   compõe — dimensão a dimensão, mais o tipo de desligamento de cada resposta.

   ⚠️ "RELACIONAMENTO DTL" NÃO EXISTE NA BASE. O pedido citava quatro itens no
   drilldown (relacionamento, acessibilidade, relacionamento DTL, tipo de
   desligamento); a planilha tem `Relacionamento com a gerência`,
   `Relacionamento com a liderança` e `Acessibilidade da liderança`. As três
   entram com o nome que a origem dá — inventar um rótulo "DTL" seria decidir no
   lugar do DRH (regra 3). Se DTL for a gerência, é só renomear na origem.

   ⚠️ A TABELA NASCE OCULTA. São nomes de pessoas com a nota que os liderados
   deram: isso não se abre sozinho para quem passa os olhos na aba. */
const NOTA_PESO = {'Ótimo': 1, 'Bom': 0.5, 'Ruim': 0};
/* a planilha grava o gestor em CAIXA ALTA; na tela isso grita. Só a exibição
   muda — o dado continua como a origem escreveu. */
const capNome = s => String(s || '').toLowerCase().replace(/(^|\s|')([a-záéíóúâêôãõç])/g,
  (m, a, b) => a + b.toUpperCase());
/* ⚠️ SÓ DUAS DIMENSÕES COMPÕEM A NOTA (Fábio, 28/09/2026): relacionamento com a
   liderança e acessibilidade da liderança. `Relacionamento com a gerência` fica
   de FORA — é outro nível, e misturá-lo faria a nota do PL carregar o que se
   pensa do gestor acima dele. Ela continua no gráfico de Percepções gerais. */
const DIMS_AVAL_LIDER = ['Relacionamento com a liderança', 'Acessibilidade da liderança'];
function renderLideranca(q) {
  const iDims = DMETA.dims.map((d, i) => ({d, i}))
    .filter(x => DIMS_AVAL_LIDER.includes(x.d));
  /* só quem tem gestor registrado: linha sem nome viraria um "(vazio)" com nota,
     e nota sem dono não é avaliação de ninguém */
  const comGestor = q.filter(r => r.gestor);
  const por = {};
  comGestor.forEach(r => {
    const g = por[r.gestor] || (por[r.gestor] = {pl: r.gestor, n: 0, soma: 0, dims: {}, regs: []});
    g.n++; g.regs.push(r);
    iDims.forEach(({d, i}) => {
      const nt = notaDe(r, i);
      if (!nt) return;
      const c = g.dims[d] || (g.dims[d] = {'Ótimo': 0, Bom: 0, Ruim: 0, base: 0});
      c[nt]++; c.base++;
      g.soma += NOTA_PESO[nt]; g.pesos = (g.pesos || 0) + 1;
    });
  });
  /* ⚠️ DUAS ORDENS, e a escolha é de quem lê (reunião de 14/10/2026: "colocar
     filtro de ordem alfabética nos gestores também"). Por NOTA é a leitura de
     diagnóstico — pior no topo, que é por onde o DRH começa. Por NOME é a de
     consulta: achar UM líder numa lista de dezenas ordenada por nota obriga a
     varrer linha a linha. */
  const pls = Object.values(por).map(g => Object.assign(g, {
    nota: g.pesos ? g.soma / g.pesos : null,
  })).filter(g => g.pesos)
    .sort((a, b) => estD.lidOrd === 'az'
      ? capNome(a.pl).localeCompare(capNome(b.pl), 'pt-BR')
      : (a.nota - b.nota || b.n - a.n || a.pl.localeCompare(b.pl, 'pt-BR')));

  const semGestor = q.length - comGestor.length;
  $('#drh-dNLid').textContent = pls.length
    ? pls.length + ' líderes · ' + comGestor.length + ' respondentes'
    : 'sem respondente com gestor registrado';

  /* o resumo fica SEMPRE visível: diz que o bloco existe e de que tamanho é,
     sem expor nome nenhum */
  const faixa = n => n >= 0.75 ? 'otimo' : n >= 0.5 ? 'bom' : 'ruim';
  const bem = pls.filter(g => g.nota >= 0.75).length;
  const mal = pls.filter(g => g.nota < 0.5).length;
  $('#drh-dLidResumo').innerHTML = pls.length
    ? `<p class="nota" title="${esc('Como quem saiu avaliou a liderança imediata a ' +
         'que respondia: a nota junta ' + DIMS_AVAL_LIDER.join(' e ') + '.\n' +
         'Quanto mais alta, melhor a avaliação — a faixa baixa é quem ficou abaixo da metade.' +
         (semGestor ? '\n\n' + semGestor + ' respondentes sem liderança registrada na planilha.' : ''))}">
       <b>${pls.length}</b> lideranças · <b>${bem}</b> na faixa alta · <b>${mal}</b> na baixa</p>`
    : '<p class="nota">Nenhuma liderança imediata registrada neste filtro.</p>';

  const btn = $('#drh-bLid');
  if (btn) {
    btn.hidden = !pls.length;
    btn.textContent = estD.lid ? 'Ocultar a tabela' : 'Mostrar a avaliação por líder';
    btn.onclick = () => { estD.lid = !estD.lid; renderDesl(); };
  }
  /* o seletor de ordem só aparece com a tabela aberta: fechada, ele ofereceria
     ordenar uma lista que ninguém está vendo */
  const ord = $('#drh-dLidOrd');
  if (ord) {
    ord.hidden = !(estD.lid && pls.length);
    if (!ord.hidden) {
      const b = (v, r, t) => `<button type="button" class="ord-b${estD.lidOrd === v ? ' on' : ''}"` +
        ` data-lidord="${v}" aria-pressed="${estD.lidOrd === v}" title="${esc(t)}">${r}</button>`;
      ord.innerHTML = b('nota', 'Pior nota', 'Da pior avaliação para a melhor — a leitura de diagnóstico.') +
                      b('az', 'A–Z', 'Ordem alfabética, para achar um líder pelo nome.');
      ord.querySelectorAll('[data-lidord]').forEach(bt => {
        bt.onclick = () => { estD.lidOrd = bt.dataset.lidord; renderDesl(); };
      });
    }
  }
  const box = $('#drh-dLideranca'), leg = $('#drh-dLidLeg');
  if (box) box.hidden = !(estD.lid && pls.length);
  if (leg) leg.hidden = !(estD.lid && pls.length);
  if (!estD.lid || !pls.length) return;

  /* ⚠️ o prefixo `c-` é obrigatório: as cores das notas moram em
     `#pane-drh .c-otimo{...}`, e `CLSN` devolve só "otimo" — sem o prefixo a
     barra sai cinza, que foi o que aconteceu na primeira versão */
  const barrinha = c => NOTAS.map(n => c[n]
    ? `<span class="lid-seg c-${CLSN[n]}" style="width:${100 * c[n] / c.base}%"
        title="${c[n]} ${n}"></span>` : '').join('');
  /* o termômetro geral é a soma das DUAS dimensões — é ele o "bom e ruim" ao
     lado do nome; o `+` à esquerda abre um termômetro por dimensão. O percentual
     fica discreto ao lado porque duas barras parecidas não se comparam a olho,
     e é ele que ordena a tabela (pior no topo). */
  const geral = g => iDims.reduce((a, {d}) => {
    const c = g.dims[d]; if (!c) return a;
    NOTAS.forEach(n => a[n] += c[n]); a.base += c.base; return a;
  }, {'Ótimo': 0, Bom: 0, Ruim: 0, base: 0});

  box.innerHTML = `<div class="tblwrap"><table class="narrow lid-tbl">
    <thead><tr><th style="width:26px"></th><th>Liderança imediata</th>
      <th style="width:96px">Respondentes</th>
      <th style="width:250px">Avaliação geral</th></tr></thead>
    <tbody>${pls.map((g, i) => `
      <tr class="lid-lin" data-i="${i}">
        <td class="lid-mais">+</td>
        <td>${esc(capNome(g.pl))}</td>
        <td>${g.n}</td>
        <td><span class="lid-cel"><span class="lid-bar">${barrinha(geral(g))}</span>
          <b class="c-${faixa(g.nota)}-txt">${Math.round(g.nota * 100)}%</b></span></td>
      </tr>
      <tr class="lid-det" data-i="${i}" hidden><td></td><td colspan="3">
        <table class="narrow lid-sub"><tbody>
        ${iDims.map(({d}) => {
          const c = g.dims[d];
          return `<tr><td>${esc(d)}</td><td style="width:96px">${c ? c.base + ' resp.' : '—'}</td>
            <td style="width:250px"><span class="lid-cel"><span class="lid-bar">${c ? barrinha(c) : ''}</span>
              <b>${c ? NOTAS.filter(n => c[n]).map(n => c[n] + ' ' + n).join(' · ') : 'sem resposta'}</b></span></td></tr>`;
        }).join('')}
        <tr><td>Tipo de desligamento</td><td colspan="2">${
          Object.entries(g.regs.reduce((a, r) => (a[r.tipo] = (a[r.tipo] || 0) + 1, a), {}))
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => esc(k) + ' ' + v).join(' · ')}</td></tr>
        </tbody></table>
      </td></tr>`).join('')}</tbody></table></div>`;

  box.querySelectorAll('.lid-lin').forEach(tr => {
    tr.onclick = () => {
      const det = box.querySelector(`.lid-det[data-i="${tr.dataset.i}"]`);
      det.hidden = !det.hidden;
      tr.querySelector('.lid-mais').textContent = det.hidden ? '+' : '−';
    };
  });
}

/* SWOT construído a partir dos números de 2026 — os textos citam a base que os sustenta. */
function renderSwot(dims) {
  const q = baseQuest();
  const de = n => dims.find(x => x.d === n) || {c: {'Ótimo': 0, Bom: 0, Ruim: 0}, base: 0};
  const otimo = n => { const x = de(n); return x.base ? Math.round(100 * x.c['Ótimo'] / x.base) : 0; };
  const ruimN = n => de(n).c.Ruim;
  const ruimP = n => { const x = de(n); return x.base ? Math.round(100 * x.c.Ruim / x.base) : 0; };
  const fortes = [...dims].sort((a, b) => b.c['Ótimo'] / b.base - a.c['Ótimo'] / a.base).slice(0, 4);
  const fracas = [...dims].filter(x => x.c.Ruim).slice(0, 4);
  const coments = REGS.filter(r => r.coment);
  const tema = t => coments.filter(r => (r.temas || []).includes(t)).length;
  const vol = REGS.filter(r => r.voluntario);
  const propostas = vol.filter(r => r.motivo === 'Proposta em outra empresa').length;
  const readm = REGS.filter(r => r.readm === 'Sim').length;
  const retAlta = REGS.filter(r => r.retorno === 'Alta').length;
  const termino = REGS.filter(r => r.tipo === 'Término de contrato').length;
  /* a skill mais perdida entra no lugar da antiga leitura de "saídas de risco",
     que saiu da aba inteira por decisão do Fábio */
  const sk = REGS.reduce((a, r) => (r.skill && (a[r.skill] = (a[r.skill] || 0) + 1), a), {});
  const skTop = Object.entries(sk).sort((a, b) => b[1] - a[1])[0] || ['—', 0];

  const quad = (cls, tit, sub, itens) =>
    `<div class="${cls}"><h4>${tit}</h4><p class="qq">${sub}</p><ul>${itens.map(i => '<li>' + i + '</li>').join('')}</ul></div>`;

  $('#drh-dSwot').innerHTML =
    quad('sw-forca', 'Forças', 'o que sustenta a marca empregadora', [
      `<b>${fortes.map(f => f.d.toLowerCase()).slice(0, 2).join('</b> e <b>')}</b> lideram a avaliação — ${otimo(fortes[0].d)}% e ${otimo(fortes[1].d)}% de "ótimo".`,
      (() => { const iPi = DMETA.dims.indexOf('Percepção do instituto');
        const dispensados = q.filter(r => !r.voluntario);
        const bem = dispensados.filter(r => notaDe(r, iPi) === 'Ótimo').length;
        return `Entre quem <b>não pediu para sair</b>, ${bem} de ${dispensados.length} ainda avaliam a percepção do instituto como "ótimo": a dispensa não queima a marca.`; })(),
      `<b>Desenvolvimento profissional</b> com ${ruimN('Desenvolvimento profissional')} avaliação ruim em ${de('Desenvolvimento profissional').base} — a capacitação aparece nos depoimentos como diferencial.`,
      `<b>Infraestrutura e ferramentas</b> e <b>benefícios</b> sem nenhuma avaliação ruim.`,
    ]) +
    quad('sw-fraqueza', 'Fraquezas', 'onde as entrevistas convergem', [
      `<b>Relacionamento com a gerência</b> é o ponto isolado mais crítico: ${ruimN('Relacionamento com a gerência')} "ruim" em ${de('Relacionamento com a gerência').base} (${ruimP('Relacionamento com a gerência')}%), quando nenhuma outra dimensão passa de ${Math.max(...dims.filter(x => x.d !== 'Relacionamento com a gerência').map(x => x.base ? Math.round(100 * x.c.Ruim / x.base) : 0))}%.`,
      `<b>Liderança e feedback</b> é o tema de <b>${tema('Liderança e feedback')} dos ${coments.length}</b> depoimentos — o qualitativo confirma o quantitativo.`,
      `<b>${fracas[1] ? fracas[1].d : '—'}</b> e <b>${fracas[2] ? fracas[2].d.toLowerCase() : '—'}</b> vêm em seguida, com ${fracas[1] ? ruimP(fracas[1].d) : 0}% e ${fracas[2] ? ruimP(fracas[2].d) : 0}% de "ruim".`,
    ]) +
    /* ⚠️ SÓ ANÁLISE NOS QUADRANTES (Fábio, 28/09/2026). Saíram os textos que
       falavam do PROCESSO e não do que as entrevistas dizem: "a aba Matriz SWOT
       da planilha está vazia", "mantido por dois anos vira série temporal" e
       "N desligamentos sem motivo registrado". Eram observações sobre a base e
       sobre o método — verdadeiras, mas num quadrante de leitura estratégica
       ocupam a linha de uma conclusão. */
    quad('sw-oport', 'Oportunidades', 'o que dá para transformar em ação', [
      `<b>${retAlta} das ${q.length} pessoas</b> avaliadas têm possibilidade alta de retorno e <b>${readm}</b> estão liberadas para recontratação — dá para formar um banco de retorno em vez de recomeçar cada busca.`,
      `<b>${termino} términos de contrato</b> em ${ANO_DESL}, a maioria de estágio: pipeline natural de efetivação, que hoje aparece na rampa como "efetivação de estagiário".`,
    ]) +
    quad('sw-ameaca', 'Ameaças', 'o que já está custando gente', [
      `<b>Proposta em outra empresa</b> é o motivo de <b>${propostas} das ${vol.length}</b> saídas por pedido de demissão — o mercado leva quem a gente não perde por performance.`,
      `<b>${skTop[0]}</b> é a competência que mais sai: <b>${plural(skTop[1], 'pessoa')}</b> em ${ANO_DESL}, pela skill técnica registrada na entrevista.`,
      `<b>Sobrecarga e saúde</b> aparece em ${tema('Sobrecarga e saúde')} depoimentos e <b>clima e relações no time</b> em ${tema('Clima e relações no time')} — inclui relatos graves, tratados no bloco sigiloso.`,
      `<b>Relação com o cliente</b> em ${tema('Relação com o cliente')} depoimentos: pressão e comunicação do cliente afetando a retenção de gente nossa.`,
    ]);
}

function renderVozes(coments) {
  const abertos = coments.filter(r => !r.sigiloso);
  const sig = coments.filter(r => r.sigiloso);
  $('#drh-dNVozes').textContent = coments.length + ' de ' + filtrarD().length + ' entrevistas';
  /* ⚠️ "MARCADOS NA PLANILHA" DEIXOU DE SER VERDADE para parte deles
     (14/10/2026): três depoimentos que nomeiam pessoas e descrevem conduta não
     estão marcados na coluna `DADOS SENSIVEIS`, e o painel os protege por
     correção própria (`SIGILO_CORRIGIDO`, no gerador). A frase diz a origem de
     cada parcela — dizer "na planilha" de algo que a planilha não marcou é
     atribuir à origem uma decisão nossa. */
  const porCorr = (DMETA.sigiloPorCorrecao || 0);
  const daPlan = Math.max(0, sig.length - porCorr);
  $('#drh-dSigilo').innerHTML = sig.length ? `
    <div class="sigilo">
      <p><b>${plural(sig.length, 'depoimento')} tratado${sig.length === 1 ? '' : 's'} como dado sensível${
        porCorr ? ` — ${daPlan} marcado${daPlan === 1 ? '' : 's'} na planilha e ` +
          `<span title="${esc('Depoimentos que nomeiam pessoas e descrevem a conduta delas. ' +
            'A coluna DADOS SENSIVEIS da planilha não os marca; o painel os protege ' +
            'por correção própria até o DRH marcar.')}" style="border-bottom:1px dotted currentColor;cursor:help">${
          porCorr} por correção do painel</span>` : ' na planilha'}.</b>
        Tratam de assédio, saúde e situações de conflito, com pessoas identificáveis. Ficam ocultos por padrão:
        são material de apuração do DRH, não de leitura corrida em reunião.</p>
      <button id="drh-bSigilo">${estD.sigilo ? 'Ocultar novamente' : 'Mostrar ' + (sig.length === 1 ? 'o depoimento' : 'os ' + sig.length + ' depoimentos')}</button>
    </div>` : '';
  if (sig.length) $('#drh-bSigilo').onclick = () => { estD.sigilo = !estD.sigilo; renderDesl(); };

  const mostrar = estD.sigilo ? coments : abertos;
  /* ⚠️ SENSÍVEL PRIMEIRO (Fábio, 28/09/2026). Quando se clica em "mostrar os N
     depoimentos", é para lê-los — e antes eles entravam na mesma ordenação dos
     demais e acabavam no meio da lista. Agora sobem ao topo; o elogio isolado
     continua por último. A tarja "saída de risco" saiu: o `risk` continua no
     dado, mas deixou de rotular o depoimento na tela. */
  const ordem = r => (r.sigiloso ? 0 : vozPositiva(r) ? 2 : 1);
  const lista = [...mostrar].sort((a, b) => ordem(a) - ordem(b) || (b.dem || '').localeCompare(a.dem || ''));
  $('#drh-dVozes').innerHTML = lista.length ? lista.map(r => {
    /* a moldura "risco" saiu junto com a tarja (28/09/2026): sem o rótulo ao
       lado, uma cor diferente sem legenda seria um código que ninguém lê */
    const cls = vozPositiva(r) ? 'elog' : r.sigiloso ? 'risco' : 'crit';
    return `<div class="voz ${cls}">
      <p>${esc(r.coment)}</p>
      <div class="meta">
        ${(r.temas || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}
        <span>${esc(r.dep || 'sem departamento')}${r.funcao ? ' · ' + esc(r.funcao) : ''}</span>
        <span>${esc(r.tipo || 'tipo não registrado')}${r.dem ? ' · ' + dbr(r.dem) : ''}</span>
        ${r.sigiloso ? '<span class="pill p-alerta">dado sensível</span>' : ''}
      </div></div>`;
  }).join('') : '<div class="vazio">Nenhum depoimento registrado neste filtro.</div>';
}
/* filtros locais da aba de desligamentos */
/* Filtros dinâmicos: cada select mostra só o que sobra depois dos OUTROS
   filtros, então nenhuma combinação leva a uma tela vazia. A opção escolhida
   continua na lista mesmo que ela sozinha zere o resto — senão o próprio filtro
   sumiria e não haveria como desfazê-lo. */
/* `[seletor, campo, rótulo da barra, texto do "todos", ordem]`
   ⚠️ CONTRATO SAIU em 14/10/2026, a pedido do Fábio, junto com Complexidade,
   Funil, Status Gupy e Mês de fechamento do outro lado. O `estD.contrato`
   continua no `casaD()`, inerte: devolver o filtro é devolver a linha aqui. */
const CAMPOS_D = [
  ['#drh-dMes', 'mes', 'Mês', 'Todos', (a, b) => MESES_ORD.indexOf(a) - MESES_ORD.indexOf(b)],
  ['#drh-dDep', 'dep', 'Departamento', 'Todos', null],
  ['#drh-dTipo', 'tipo', 'Tipo de desligamento', 'Todos', null],
  ['#drh-dSkill', 'skill', 'Skill técnica', 'Todas', null],
];

function opcoesDesl() {
  CAMPOS_D.forEach(([sel, campo, , rotulo, ordem]) => {
    const vals = [...new Set(REGS.filter(r => casaD(r, campo))
      .map(r => r[campo]).filter(Boolean))];
    if (estD[campo] && !vals.includes(estD[campo])) vals.push(estD[campo]);
    vals.sort(ordem || ((a, b) => String(a).localeCompare(String(b), 'pt-BR')));
    opcoes(sel, vals, rotulo);
    $(sel).value = estD[campo];
  });
}

function ligarDesl() {
  opcoesDesl();
  CAMPOS_D.forEach(([sel, campo]) => {
    $(sel).onchange = e => {
      estD[campo] = e.target.value;
      opcoesDesl();          // as demais listas se ajustam à nova seleção
      renderDesl();
    };
  });
  $('#drh-dLimpar').onclick = () => {
    Object.assign(estD, {mes: '', dep: '', tipo: '', contrato: '', skill: ''});
    opcoesDesl();
    renderDesl();
  };
}
/* ===================================================== filtros e abas */
/* `valores` pode trazer `{v, r}` quando o que se guarda não é o que se lê — é o
   caso do mês de fechamento, que vale `2026-10` e aparece como `out/26`. */
function opcoes(sel, valores, rotulo) {
  $(sel).innerHTML = `<option value="">${rotulo}</option>` +
    valores.map(x => {
      const v = x && x.v != null ? x.v : x, r = x && x.r != null ? x.r : x;
      return `<option value="${esc(v)}">${esc(r)}</option>`;
    }).join('');
}
const unicos = f => [...new Set(VAGAS.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

/* ⚠️ NÃO HÁ MAIS `opcoes()` NEM `liga()` PARA A BARRA: o markup dos sete filtros
   sai do `msHTML`, e os eventos são delegados no `document` (ver o bloco do
   multiselect). O que resta aqui é a busca, o "limpar filtros" e a reposição do
   estado ao remontar — o filtro global vale para todas as subabas. */
function ligarFiltros() {
  const cxBusca = $('#drh-fBusca');  // só existe na subaba Vagas
  if (cxBusca) cxBusca.oninput = e => { est.busca = e.target.value; renderVagas(filtrar()); };
  /* ⚠️ NÃO EXISTE NA SUBABA DESLIGAMENTOS desde 14/10/2026: a barra lá é a dos
     campos de desligamento, com o `#drh-dLimpar` próprio. Sem esta guarda, a
     montagem da subaba estourava em `null.onclick` e nada era desenhado. */
  const bLimpar = $('#drh-bLimpar');
  if (!bLimpar) { msPintarTodos(); return; }
  bLimpar.onclick = () => {
    Object.assign(est, {sit: '', rec: '', card: '', busca: '',
                        ctDe: '', ctAte: '', msAberto: ''});
    /* "Limpar filtros" limpa TAMBÉM os de tabela: o botão mora na barra do topo,
       mas quem o aperta quer a tela sem recorte nenhum — deixar três caixas de
       seção ligadas seria devolver uma tela que ainda esconde linhas. */
    /* ⚠️ `null`, NUNCA `[]`: desde 14/10/2026 a lista vazia quer dizer "nenhum
       valor marcado", e limpar com ela devolveria uma tela em branco — o
       contrário do que o botão promete. */
    ['cli', 'dep', 'cx', 'mod', 'fun', 'gupy', 'mes']
      .concat(GRUPOS_TAB.flatMap(g => [campoLocal('fam', g), campoLocal('proj', g)]))
      .forEach(c => { est[c] = null; });
    msFechar();
    msPintarTodos();
    const cb = $('#drh-fBusca'); if (cb) cb.value = '';
    render();
  };
  msPintarTodos();
  const busca = $('#drh-fBusca'); if (busca) busca.value = est.busca;
}
const ORDEM_FUNIL = ['Em Etapa Inicial', 'Em Processo', CARA_GOL, 'Contratado'];
/* ⚠️ O QUE CADA ETAPA SIGNIFICA, para os hints (Fábio, 15/10/2026: o hint tem
   de explicar o que a coisa é, não de que coluna ela sai). Os NOMES continuam
   sendo os da coluna Funil — rebatizá-los faria o painel e o filtro chamarem a
   mesma coisa de dois jeitos (regra 3); o que se acrescenta é a descrição.
   Etapa que o DRH invente chega à tela sem descrição, e não sem hint. */
const DICA_FUNIL = {
  'Em Etapa Inicial': 'Vaga no começo do processo: triagem de currículos e ' +
    'primeiras conversas, ainda sem candidato encaminhado.',
  'Em Processo': 'Vaga com candidatos andando nas etapas de avaliação — ' +
    'entrevistas técnicas, do cliente e de RH.',
  [CARA_GOL]: 'Candidatos em fase avançada do processo, com alta probabilidade ' +
    'de contratação.',
  'Contratado': 'Vaga já preenchida: o candidato tem data de entrada registrada.',
};
/* ⚠️ AS MESMAS TRÊS CORES DO COR_FUNIL do drh/report_rs.js. O .pptx de vagas e
   esta tela saem do mesmo rampa_dados.json, e "Prováveis Fechamentos" em verde
   num e em cinza no outro faria quem lê os dois concluir que são medidas
   diferentes. Os dois arquivos rodam em runtimes separados (a página e o node)
   e não têm como dividir a constante; o que dá para fazer é escrevê-la igual
   aqui e registrar por quê — se uma mudar, a outra muda junto.

   ⚠️ E VALOR NOVO NÃO DERRUBA NEM SOME: etapa que o DRH invente cai no cinza de
   reserva e aparece na tela com o nome dela. É a lição do CLI_COLOR — reserva
   primeiro, cor própria depois. */
const COR_FUNIL = {
  'Em Etapa Inicial': '#9AA6B2',
  'Em Processo': '#F7941D',
  [CARA_GOL]: '#2E7D32',
};
const corFunil = e => COR_FUNIL[e] || '#9E9E9E';

/* ═══════════════════════════════════════ O MÊS DE FECHAMENTO, MULTIESCOLHA
   Os meses saem da BASE, em ordem cronológica — o valor é `AAAA-MM` e um ano
   novo entra sozinho. O estado é uma LISTA: vazia quer dizer "todos", que é o
   mesmo que marcar todos e evita o caso em que desmarcar o último esconde a
   tela inteira sem explicar por quê. */
function mesesDaBase() {
  return [...new Set(VAGAS.map(v => (v.mesOut || '').slice(0, 7)).filter(Boolean))].sort();
}

/* ═══════════════════════════════════════ O MULTISELECT, UM SÓ PARA TODOS
   Todo filtro desta subaba virou multiescolha (Fábio, 08/10/2026). Em vez de um
   `<select>` por campo e um componente à parte só para o mês, há uma definição
   por campo e um componente que a lê. Campo novo é uma linha em `MS_DEF`.

   ⚠️ OS VALORES SAEM DO UNIVERSO, NÃO DO RECORTE. `vals()` lê `VAGAS`, nunca
   `filtrar()`: uma lista que encolhe conforme se filtra impede de trocar de
   escolha sem antes limpar — o mesmo cuidado que já valia na subaba de
   departamentos.

   ⚠️ E O ROTULO DO BOTÃO NÃO PODE SER UM NÚMERO SOZINHO. "3" não diz nada; "3
   clientes" diz. Com um valor só, o botão mostra o próprio valor. */
/* ⚠️ CADA CAMPO DIZ QUAL É A SUA CHAVE, e a lista de valores sai dela — não de
   um `vals()` escrito à parte. Com as duas coisas separadas, a CONTAGEM que
   aparece ao lado de cada valor (14/10/2026) teria de repetir a mesma regra num
   segundo lugar, e as duas divergiriam na primeira manutenção: a lista diria
   "Fabrikam" e a contagem contaria outra coisa.
   `ordem` só existe onde a ordem NÃO é a do volume: funil, complexidade e mês
   têm régua própria (etapa, nível, calendário), e ordená-los por quantidade
   embaralharia uma sequência que se lê. */
/* ⚠️ CADA CAMPO DIZ O QUE ELE É (`dica`), e não de que coluna ele sai (Fábio,
   15/10/2026). "Funil", "Complexidade" e "Status Gupy" não se explicam pelo
   nome, e o filtro é o primeiro lugar onde a pessoa encontra o termo. */
const MS_DEF = {
  cli:  {rot: 'Cliente', todos: 'Todos', subst: 'clientes',
         chave: v => v.cli,
         dica: 'A empresa para quem a vaga está sendo aberta.'},
  dep:  {rot: 'Departamento', todos: 'Todos', subst: 'departamentos',
         chave: v => v.dep,
         dica: 'A área da Orion que vai receber a pessoa contratada.'},
  cx:   {rot: 'Complexidade', todos: 'Todas', subst: 'níveis',
         chave: v => v.cx, ordem: ['Baixa', 'Média', 'Alta'],
         dica: 'O quanto o DRH considera difícil preencher a posição — quanto ' +
               'mais alta, mais raro o perfil no mercado.'},
  mod:  {rot: 'Modalidade', todos: 'Todas', subst: 'modalidades',
         chave: v => v.mod,
         dica: 'O vínculo com que a pessoa vai entrar: CLT, estágio ou bolsa.'},
  fun:  {rot: 'Funil', todos: 'Todos', subst: 'etapas',
         chave: v => v.funil, ordem: ORDEM_FUNIL,
         dica: 'Em que ponto do processo seletivo a vaga está, do começo da ' +
               'triagem até a contratação.'},
  /* ⚠️ a coluna N da rampa. O gerador já a lia (`v.gupy`) e ela só alimentava o
     relatório; desde 08/10/2026 ela é filtro. Note que ela NÃO define situação:
     quem define é a cor da coluna Rampa (regra do Fábio, 25/09/2026) — há vaga
     "Cancelada" na Gupy que a cor diz estar sendo trabalhada, e o painel mostra
     as duas coisas em vez de escolher. */
  gupy: {rot: 'Status Gupy', todos: 'Todos', subst: 'status',
         chave: v => v.gupy,
         dica: 'A situação da requisição na Gupy, o sistema de recrutamento.\n\n' +
               'Não é o que define se a vaga está sendo trabalhada: quem define ' +
               'isso é o DRH, pela cor da rampa.'},
  mes:  {rot: 'Mês de fechamento', todos: 'Todos', subst: 'meses',
         chave: v => (v.mesOut || '').slice(0, 7), ordem: 'cron',
         rotulo: rotuloMesR,
         dica: 'O mês em que o DRH espera hoje que a vaga feche.'},
};

/* ⚠️ "Modalidade" e "Projeto" existem UMA VEZ POR TABELA (Fábio, 08/10/2026).
   A definição é a mesma; o que muda é a chave do estado, e é ela que faz a
   caixa de uma seção não mexer na outra. Gerar as seis daqui, de um molde só,
   é o que impede as três de divergirem na primeira manutenção. */
const MOLDE_LOCAL = {
  fam: {rot: 'Modalidade', todos: 'Todas', subst: 'modalidades',
        chave: v => famVagaR(v.mod), ordem: FAMILIAS.map(x => x.v),
        dica: 'O vínculo com que a pessoa vai entrar: CLT, estágio ou bolsa. ' +
              'Recorta só esta seção.',
        rotulo: v => (FAMILIAS.find(x => x.v === v) || {}).r || v},
  proj: {rot: 'Projeto', todos: 'Todos', subst: 'projetos',
         chave: v => chaveProj(v.proj),
         dica: 'A frente de trabalho a que a vaga pertence. Recorta só esta seção.',
         rotulo: v => {
           const p = projetosDaBase().find(x => x.v === v);
           return p ? p.r : v;
         }},
};
GRUPOS_TAB.forEach(g => Object.keys(MOLDE_LOCAL).forEach(k => {
  MS_DEF[campoLocal(k, g)] = MOLDE_LOCAL[k];
}));
/* os seis campos de seção se reconhecem pelo sufixo do grupo */
const ehLocal = campo => GRUPOS_TAB.some(g => campo.endsWith('_' + g));

/* ⚠️ OS FILTROS DE SEÇÃO SÃO LINKADOS À BARRA PRINCIPAL (Fábio, 14/10/2026:
   "quando eu filtrar um cliente, nas seções, no filtro projetos, só aparece os
   projetos daquele cliente"). Os valores deles saem de `filtrar()` — o que a
   barra deixou passar —, e não mais do universo.

   ⚠️ ISSO NÃO VALE PARA A BARRA. Lá a lista continua saindo de `VAGAS`, pelo
   motivo de sempre: uma lista que encolhe conforme se filtra impede de trocar
   de escolha sem antes limpar. A diferença é que a seção é SUBORDINADA à barra
   — ela recorta o que a barra já recortou —, então projeto de um cliente que a
   barra excluiu não é uma escolha possível ali.

   ⚠️ E O QUE ESTÁ MARCADO NUNCA SOME DA LISTA, mesmo quando sai da base: ele
   aparece com contagem **0**. Sumir calado deixaria um recorte ativo sem
   nenhuma caixa marcada na tela para explicá-lo — a tabela viria vazia e o
   filtro pareceria desligado (regra 4). */
/* ⚠️ E A LISTA É A DA POPULAÇÃO DA TABELA, não a do filtro da barra (Fábio,
   15/10/2026: *"no filtro 'projeto', das vagas abertas, só deve aparecer os
   projetos que possuem vagas abertas. O mesmo se aplica para Contratadas"*).
   Com `filtrar()` cru, a caixa de "Vagas abertas" oferecia projeto que só tem
   vaga já fechada ou só planejada: escolhê-lo esvaziava a tabela, e o filtro
   passava a parecer quebrado. Cada passo do workflow declara a sua população em
   `PASSOS_VAGAS.pop`, e é de lá que a lista sai — a mesma definição que gera o
   número da seta, para a seta e a caixa não poderem discordar.

   ⚠️ O PASSO RECORTA, MAS A OUTRA CAIXA DA MESMA SEÇÃO NÃO. "Modalidade" e
   "Projeto" moram no mesmo título e são independentes entre si: se uma
   encolhesse a lista da outra, voltaria o problema que a barra evita — não dá
   para trocar de escolha sem antes limpar. A subordinação é só à barra e ao
   passo. */
function msValores(campo) {
  const d = MS_DEF[campo];
  const base = ehLocal(campo)
    ? popDoGrupo(GRUPOS_TAB.find(g => campo.endsWith('_' + g)))
    : VAGAS;
  const c = {};
  base.forEach(v => { const k = d.chave(v); if (k) c[k] = (c[k] || 0) + 1; });
  (est[campo] || []).forEach(v => { if (!(v in c)) c[v] = 0; });
  const ks = Object.keys(c);
  if (Array.isArray(d.ordem)) {
    ks.sort((a, b) => (d.ordem.indexOf(a) + 1 || 99) - (d.ordem.indexOf(b) + 1 || 99));
  } else if (d.ordem === 'cron') {
    ks.sort();
  } else {
    /* ⚠️ A ORDEM É A DO VOLUME, não a alfabética (14/10/2026): com dezenas de
       clientes e mais de setenta projetos, o que interessa está no topo. Onde
       existe régua própria — funil, complexidade, calendário — ela manda. */
    ks.sort((a, b) => c[b] - c[a] || a.localeCompare(b, 'pt-BR'));
  }
  return ks.map(k => ({v: k, n: c[k]}));
}

function msResumo(campo, itens) {
  const d = MS_DEF[campo], sel = est[campo];
  const rot = v => d.rotulo ? d.rotulo(v) : v;
  if (sel == null) return d.todos;
  if (!sel.length) return 'nenhum';
  if (sel.length === 1) return rot(sel[0]);
  /* marcou tudo à mão: é "todos", e dizer "9 clientes" faria o botão parecer
     recortado quando não está */
  if (itens && sel.length >= itens.length) return d.todos;
  return sel.length + ' ' + d.subst;
}

function msHTML(campo) {
  const d = MS_DEF[campo];
  const itens = msValores(campo);
  const sel = est[campo];
  const todos = sel == null;
  const rot = v => d.rotulo ? d.rotulo(v) : v;
  const marcado = v => todos || sel.indexOf(v) >= 0;
  const nMarc = todos ? itens.length : itens.filter(x => marcado(x.v)).length;
  const recorta = !todos && nMarc < itens.length;
  /* ⚠️ A LINHA "TODOS" É UM CHECKBOX DE TRÊS ESTADOS, e o terceiro (o traço) só
     existe por JS: `indeterminate` não é atributo de HTML. Quem o repõe depois
     de cada render é o `msIndet()`, chamado no fim do `render()`. */
  const cab = '<label class="ms-i ms-todos" title="' + esc(
      'Marca ou desmarca a lista inteira. Com tudo marcado, o filtro não recorta nada.') +
    '"><input type="checkbox" data-mstodos="1"' + (nMarc === itens.length ? ' checked' : '') +
    '><span class="ms-t">' + esc(d.todos) + '</span></label>';
  /* o hint do botão diz O QUE o campo é, e só depois como ele está recortando */
  const dicaB = (d.dica ? d.dica + '\n\n' : '') +
    (todos ? 'Sem recorte: todas as ' + itens.length + ' opções valem.'
           : !sel.length ? 'Nenhuma opção marcada — nada passa por este filtro.'
           : nMarc + ' de ' + itens.length + ' opções marcadas.');
  return '<div class="ms" data-ms="' + campo + '">' +
    '<button type="button" class="ms-b' + (recorta || (sel && !sel.length) ? ' ativo' : '') +
      '" aria-expanded="false" aria-haspopup="true" aria-label="' + esc(d.rot) +
      '" title="' + esc(dicaB) + '"><span>' + esc(msResumo(campo, itens)) + '</span></button>' +
    '<div class="ms-p"' + (est.msAberto === campo ? '' : ' hidden') + '>' + cab +
      itens.map(x => '<label class="ms-i"><input type="checkbox" value="' +
        esc(x.v) + '"' + (marcado(x.v) ? ' checked' : '') + '>' +
        '<span class="ms-t">' + esc(rot(x.v)) + '</span>' +
        '<span class="ms-n' + (x.n ? '' : ' zero') + '">' + num(x.n) + '</span>' +
        '</label>').join('') +
      '</div></div>';
}

/* o traço do "Todos" quando a seleção é parcial — e a marca de todos os itens
   quando o campo está em "todos" (`null`), que é o que permite desmarcar */
function msIndet() {
  document.querySelectorAll('#pane-drh .ms').forEach(cx => {
    const campo = cx.dataset.ms, sel = est[campo];
    const itens = cx.querySelectorAll('.ms-p input[type=checkbox]:not([data-mstodos])');
    const cab = cx.querySelector('.ms-p input[data-mstodos]');
    if (!cab) return;
    const n = [...itens].filter(i => i.checked).length;
    cab.checked = n > 0 && n === itens.length;
    cab.indeterminate = n > 0 && n < itens.length;
  });
}

/* ⚠️ TUDO DELEGADO NO `document`, e por um motivo que já mordeu neste arquivo:
   os filtros de seção (Modalidade, Projeto, De/Até) são REMONTADOS a cada
   render, e um listener ligado ao elemento morreria com ele na primeira
   escolha. Os da barra principal não são — mas um caminho só é mais simples do
   que dois.

   ⚠️ E É POR ISSO QUE EXISTE `est.msAberto`: marcar uma caixa chama `render()`,
   que refaz o markup do filtro de seção e fecharia o popover a cada clique,
   obrigando a reabrir para marcar a segunda opção. Guardando qual estava aberto,
   o markup novo já nasce aberto. */
/* ⚠️ O BOTÃO "limpar" DO RODAPÉ DO POPOVER SAIU em 14/10/2026: quem limpa agora
   é a linha "Todos", que faz a mesma coisa e está onde se olha primeiro. O
   handler saiu junto — ele fazia `est[campo] = []`, que depois da mudança de
   convenção quer dizer "NENHUM", o oposto do que o botão prometia. */
document.addEventListener('click', e => {
  const alvo = e.target;
  const bt = alvo.closest && alvo.closest('.ms .ms-b');
  if (bt) {
    e.stopPropagation();
    const cx = bt.closest('.ms'), p = cx.querySelector('.ms-p');
    const abrindo = p.hidden;
    msFechar();
    p.hidden = !abrindo;
    bt.setAttribute('aria-expanded', String(abrindo));
    est.msAberto = abrindo ? cx.dataset.ms : '';
    return;
  }
  if (alvo.closest && alvo.closest('.ms-p')) return;   // clique dentro: não fecha
  msFechar();
});

function msFechar() {
  est.msAberto = '';
  document.querySelectorAll('#pane-drh .ms-p').forEach(p => { p.hidden = true; });
  document.querySelectorAll('#pane-drh .ms-b').forEach(b =>
    b.setAttribute('aria-expanded', 'false'));
}

document.addEventListener('change', e => {
  const i = e.target;
  if (!i.matches || !i.matches('.ms-p input[type=checkbox]')) return;
  const campo = i.closest('.ms').dataset.ms;
  const itens = msValores(campo).map(x => x.v);
  est.msAberto = campo;

  /* a linha "Todos": marca a lista inteira (`null`, sem recorte) ou a esvazia */
  if (i.dataset.mstodos) {
    est[campo] = i.checked ? null : [];
  } else {
    /* ⚠️ VINDO DE "TODOS", DESMARCAR MATERIALIZA A LISTA. O estado `null` não
       tem de onde tirar um item; sem este passo, desmarcar um cliente não fazia
       absolutamente nada — era a queixa do Fábio. */
    let sel = est[campo] == null ? itens.slice() : est[campo].slice();
    const k = sel.indexOf(i.value);
    if (i.checked && k < 0) sel.push(i.value);
    if (!i.checked && k >= 0) sel.splice(k, 1);
    /* ⚠️ DESMARCAR O ÚLTIMO ITEM VOLTA A "TODOS" (Fábio, 15/10/2026). Ficar com
       zero marcados recorta a tela INTEIRA para nada: tabelas vazias, gráficos
       em branco e nenhum item aceso na caixa para explicar por quê — o estado
       se parece com um filtro desligado e faz exatamente o contrário.
       Desmarcar o único que restou é "não quero mais este recorte", e a resposta
       a isso é a tela sem recorte.
       ℹ️ "Nenhum" não deixou de existir: ele continua na linha "Todos", onde é
       uma escolha deliberada — e é o começo do caminho "limpo tudo e marco só
       os dois que quero". O que saiu foi o jeito de cair nele sem querer. */
    if (!i.checked && !sel.length) sel = null;
    /* marcou tudo de volta: volta a ser "sem recorte", e não uma lista que por
       acaso contém tudo — assim o botão escreve "Todos" e não "9 clientes" */
    est[campo] = sel == null ||
      (sel.length >= itens.length && itens.every(v => sel.indexOf(v) >= 0))
      ? null : sel;
  }
  /* a barra principal não é remontada pelo `render()`: o rótulo do botão e o
     estado "ativo" precisam ser repintados à mão. Os de seção vêm prontos. */
  msPintar(campo);
  render();
});

function msPintar(campo) {
  const cx = document.querySelector('#pane-drh .ms[data-ms="' + campo + '"]');
  if (!cx) return;
  const sel = est[campo];
  const itens = msValores(campo);
  const b = cx.querySelector('.ms-b');
  b.querySelector('span').textContent = msResumo(campo, itens);
  const nMarc = sel == null ? itens.length : itens.filter(x => sel.indexOf(x.v) >= 0).length;
  b.classList.toggle('ativo', sel != null && nMarc < itens.length);
  cx.querySelectorAll('.ms-p input[type=checkbox]:not([data-mstodos])').forEach(c => {
    c.checked = sel == null || sel.indexOf(c.value) >= 0;
  });
  msIndet();
}

/* ⚠️ OS QUATRO SAÍRAM E VOLTARAM NO MESMO DIA (14/10/2026). Complexidade,
   Funil, Status Gupy e Mês de fechamento foram tirados a pedido do Fábio e
   repostos poucas horas depois — *"sumiram os filtros"*. Fica o registro de que
   a barra com três campos foi uma escolha e não um acidente, e de que voltar
   atrás custou uma linha: é exatamente por isso que o estado deles nunca saiu
   do `filtrar()`, como `est.sit` e `est.rec` desde 08/10.
   ℹ️ Nenhum gráfico fica órfão com qualquer composição desta lista: o único
   `setFiltro()` do painel mexe em `cli`. Se um dia uma barra clicável ligar um
   campo que não esteja aqui, ela acende um recorte que só o "Limpar filtros"
   desliga — e aí o campo tem de voltar junto. */
const MS_BARRA = ['cli', 'dep', 'cx', 'mod', 'fun', 'gupy', 'mes'];
function msPintarTodos() { MS_BARRA.forEach(msPintar); }

/* clicar numa barra de gráfico liga/desliga aquele valor no filtro — com lista,
   é um toggle dentro dela, e não mais a troca de um valor único. */
function setFiltro(campo, valor) {
  if (!Array.isArray(est[campo])) est[campo] = [];
  const i = est[campo].indexOf(valor);
  if (i >= 0) est[campo].splice(i, 1); else est[campo].push(valor);
  msPintar(campo);
  render();
}
function ligarSwitch() {
$('#drh-swSimples').onclick = () => { est.pond = false; sw(); };
$('#drh-swPond').onclick = () => { est.pond = true; sw(); };
  sw2();
}
function sw() { sw2(); render(); }
function sw2() { $('#drh-swSimples').setAttribute('aria-pressed', !est.pond);
  $('#drh-swPond').setAttribute('aria-pressed', est.pond); }

function ligarCabecalhoRodape() {
/* ===================================================== cabeçalho e rodapé */
const preCiclo = VAGAS.filter(v => v.fechouEm && v.fechouEm.slice(0, 7) < CORTE).length;
$('#drh-bDataBase').textContent = dbr(META.dataBase);
/* A HORA no lugar do volume (Fábio, 28/09/2026). "282 vagas · 881 linhas" já
   está nos scorecards logo abaixo; o que faltava ali era saber se a base é de
   antes ou depois da atualização do dia — e só a hora responde isso. */
$('#drh-bVol').textContent = META.horaBase || '';
/* ⚠️ RECOLHIDO, DESDE 20/11/2026. Fica sempre visível só "Fonte: ... Base
   dd/mm/aaaa" — o resto é metodologia (como a vaga é contada, o que diverge,
   o que falta na base), não procedência, e repetido sempre aberto em 6
   subabas disputava atenção com o conteúdo da própria subaba. Nada foi
   apagado: é um clique a mais, no mesmo padrão de seta que o painel já usa
   em "Apostas de conversões" e "Vagas planejadas" (`cabFold`/`.fold-h`/
   `.chev`) — só que este toggle tem handler PRÓPRIO (abaixo), porque esta
   função roda uma vez em `montar()`, fora do `render()` da subaba; reusar o
   delegado genérico de `data-secfold` (que chama `render()`) não refaria
   este innerHTML. */
const corpo = () => {
  /* ⚠️ O enquadramento mudou em 25/09/2026 e esta frase tinha de mudar junto: ela
     dizia "a vaga é a requisição" e somava 282 + 26, o que passou a CONTRADIZER a
     conferência da linha seguinte (308). Quem separa uma vaga da outra é o
     Quant. = 1 — e é dele que saem os 308. */
  return `Cada linha com <b>Quant. = 1</b> é uma
   vaga; as linhas abaixo dela são os candidatos daquela vaga. ${num(META.linhas)} linhas =
   <b>${num(VAGAS.length)} vagas</b> (${num(META.candidatos)} candidatos distintos).<br>
   <b>Vaga aberta</b> é, por definição do DRH (25/09/2026): <b>Quant. = 1</b>,
   <b>Status Processo Seletivo diferente de "IN"</b> e <b>Requisição com número</b>.
   Sem o número da requisição, a mesma linha é <b>antecipação</b>.<br>
   ${(() => {
     /* contado aqui dos próprios dados, e não de META: assim a conferência não
        pode discordar da tabela que está logo acima dela */
     const c = s => VAGAS.filter(v => v.sit === s).length;
     return `Conferência: ${c('Em andamento')} abertas + ${c('Antecipada')} antecipações +
       ${c('Fechada')} fechadas = <b>${num(VAGAS.length)} vagas</b>, que é o número de linhas
       com Quant. = 1 na planilha.`;
   })()}<br>
   ${(() => {
     /* A conta que explica a diferença para quem lembra do número anterior. Até
        24/09/2026 a situação saía do Status Gupy e as canceladas, congeladas e
        encerradas ficavam fora; pela regra nova elas são vaga aberta, porque têm
        requisição e ninguém contratado. Número que parece contradizer outro, sem
        a conta à vista, é lido como erro (regra 4). */
     const fr = META.foraDoRecrutamento || {};
     const ks = Object.keys(fr);
     if (!ks.length) return '';
     const t = ks.reduce((s, k) => s + fr[k], 0);
     const nAb = VAGAS.filter(v => v.sit === 'Em andamento').length;
     return `Das ${nAb} abertas, <b>${t}</b> estão fora do recrutamento na Gupy
       (${ks.map(k => `${fr[k]} ${esc(k.toLowerCase())}`).join(', ')}) e entram assim mesmo:
       a regra pergunta pela requisição e pela contratação, não pelo status da Gupy. O status de
       cada uma continua na ficha da vaga.<br>`;
   })()}
   ${META.antAbaIgnorada ? `A aba <b>ANTECIPAÇÃO DE RAMPA</b> tem ${META.antAbaIgnorada} linha(s) que
     atenderiam aos critérios e <b>não entram</b> na contagem: a definição é sobre a RAMPA GERAL.<br>` : ''}
   <b>Desfecho pela cor da linha</b>: o DRH pinta a faixa do candidato — branca em processo,
   azul on hold, vermelha out, verde aceito. A etapa vem do texto do status (que diz onde o
   candidato parou) e o desfecho vem da cor. Nas duas leituras o texto e a cor divergem em
   <b>${num(META.divergCor || 0)}</b> linhas — quase sempre o status ficou sem o prefixo "Out" —
   e nesses casos vale a cor.<br>
   Ressalvas da base: ${META.semFonte ? `<b>${META.semFonte}</b> das ${VAGAS.filter(v => v.sit === 'Fechada').length} contratações não têm
   fonte de captação preenchida e aparecem como "não informado"; ` : ''}<b>${META.semData}</b> vagas fechadas não têm data de recebimento e ficam
   fora dos indicadores de prazo; <b>${META.datasImplausiveis}</b> datas estão fora do ciclo da rampa (erro de digitação
   na planilha).<br>
   Recrutadoras unificadas na leitura: <b>Davi / Davi / Ellén Davi</b> são a mesma pessoa
   (Lara Brandão) e <b>Laura</b> é Laura; crédito conjunto ("Clara/Ana", "Helena/Davi")
   vai para a primeira citada.<br>
   Os gráficos mensais cobrem <b>janeiro a setembro de 2026</b>: ${preCiclo}
   ${preCiclo === 1 ? 'contratação ficou de fora por ter o IN' : 'contratações ficaram de fora por terem o IN'}
   registrado em dezembro de 2025 (vaga da rampa de janeiro), mas
   ${preCiclo === 1 ? 'segue' : 'seguem'} nos totais do ano.
   O crédito da contratação e a carga atual saem sempre da coluna <b>Recrutadora do candidato</b> (coluna S),
   nas duas abas — Rampa Geral e Antecipação de Rampa.<br>
   <b>Aba Desligamentos</b> — fonte: <b>${esc(DMETA.arquivo)}</b>, aba <b>${esc(DMETA.aba)}</b>,
   ${num(DMETA.total)} registros de 2022 a 2026. O questionário de percepção
   (15 dimensões, risco, retorno) só é aplicado desde <b>2026</b>: ${DMETA.aplicados} entrevistas,
   ${DMETA.respondentes} com avaliação de fato — as outras ${DMETA.aplicados - DMETA.respondentes}
   marcaram "não se aplica" em tudo. ${DMETA.comComentario} entrevistas trazem depoimento;
   <b>${DMETA.sigilosos}</b> estão marcadas como dado sensível e ficam ocultas por padrão.
   ${DMETA.semAno} registro sem ano nem datas (só um depoimento) fica fora das séries anuais.`;
};
const on = !!est.rodapeAberto;
$('#drh-rodape').innerHTML =
  `<div class="rp-fonte">Fonte: <b>${esc(META.arquivo)}</b>, aba <b>RAMPA GERAL</b> ·
   Base ${esc(dbr(META.dataBase))}.
   <button type="button" class="rp-mais" data-rodapefold aria-expanded="${on}">
   <span class="chev">▶</span>${on ? 'Ocultar detalhes metodológicos' : 'Detalhes metodológicos'}</button></div>` +
  (on ? `<div class="rp-detalhe">${corpo()}</div>` : '');
}
/* o toggle é PRÓPRIO (não o `data-secfold` genérico, que chama `render()`):
   `ligarCabecalhoRodape` roda uma vez em `montar()`, fora do ciclo de
   render da subaba, então só refazer o innerHTML do próprio rodapé reabre/
   fecha o painel sem remontar a subaba inteira. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-rodapefold]');
  if (!b) return;
  est.rodapeAberto = !est.rodapeAberto;
  ligarCabecalhoRodape();
});

/* ================================================== markup das subabas */
/* Ordem das subabas: Recrutadoras foi para o fim — é a leitura de entrega do
   time, e vem depois do que a rampa tem de vaga e de candidato. */
/* ⚠️ `oculta` TIRA DA BARRA SEM TIRAR DO CÓDIGO (Fábio, 13/10/2026: "oculta a
   subaba Rampa"). Mesma convenção do `blocoModalidadeDesativado` e do
   `renderGeralDesativada`: o `renderGeral` continua inteiro, e devolvê-la é
   apagar uma linha. Apagar o código seria perder junto o `funilRampa`, as
   contratações mês a mês e o bloco de desligamentos do topo, que a Visão geral
   chama de lá. Quem filtra é o `renderDrh` do `tpl_script2.js`, dono da barra. */
const ABAS = [
  {
    "id": "geral",
    "lab": "Rampa",
    "oculta": true
  },
  {
    "id": "clientes",
    "lab": "Clientes & vagas"
  },
  {
    "id": "vagas",
    "lab": "Vagas"
  },
  {
    "id": "desl",
    "lab": "Desligamentos"
  },
  {
    "id": "recs",
    "lab": "Recrutadoras"
  }
];
/* ⚠️ O TÍTULO É POR SUBABA (Fábio, 04/10/2026). Era "Painel de Rampa DRH" em
   todas, e na subaba Vagas ele passou a se chamar "Painel de Vagas" — o
   cabeçalho e os filtros valem para a subaba inteira, então o nome tem de
   descrever o que está embaixo dele. As demais seguem com o nome de antes;
   trocar em todas renomearia Desligamentos e Recrutadoras junto. */
const TITULOS = {
  vagas: {h: 'Painel de <span>Vagas</span>', sub: 'Recrutamento e seleção'},
};
const TITULO_PADRAO = {h: 'Painel de Rampa <span>DRH</span>', sub: 'Recrutamento e seleção'};
/* ⚠️ O BOTÃO DO RELATÓRIO SÓ APARECE NA SUBABA VAGAS, e só quando o .pptx foi
   mesmo embutido (Fábio, 08/10/2026). `RS_TEM_PPTX` é posto pelo
   `tpl_script2.js`; sem ele o botão não é desenhado — até 04/10 um botão sem
   base64 baixava um arquivo de zero byte, porque `atob('')` não falha.
   O clique é delegado lá, porque este markup é refeito a cada render. */
function botaoReport(id) {
  if (id !== 'vagas' || !window.RS_TEM_PPTX) return '';
  return '<button type="button" class="btn-rs" id="drh-btnRS" title="' + esc(
    'Relatório de Vagas R&S em .pptx, gerado desta mesma base — o que o DRH ' +
    'manda para a gerência.') + '"><span aria-hidden="true">↓</span> ' +
    'Relatório R&amp;S (.pptx)</button>';
}

function cabecalho(id) {
  const t = TITULOS[id] || TITULO_PADRAO;
  return '  <div class="htop">\n    <div>\n      <h1>' + t.h + '</h1>\n' +
    '      <p class="sub">' + t.sub + '</p>\n    </div>\n' +
    '    <div class="htop-dir">' + botaoReport(id) +
    '    <div class="badge">Base<b id="drh-bDataBase">—</b><span id="drh-bVol"></span></div>\n' +
    '    </div>\n  </div>';
}
/* ⚠️ A BARRA É GERADA, não escrita (Fábio, 08/10/2026: "transforma todos os
   filtros para o formato multiselect"). Cada campo sai de `MS_DEF` e é desenhado
   pelo `msHTML` — campo novo é uma linha lá, não mais um <select> aqui, um
   `opcoes()` no `ligarFiltros`, um `liga()`, uma entrada no "limpar" e outra na
   reposição do estado. Eram cinco lugares para manter em sincronia.
   "Situação" e "Recrutadora" saíram em 08/10; `est.sit` e `est.rec` continuam no
   `filtrar()`, inertes — quem recorta a situação hoje são os cartões. */
/* ⚠️ UMA BARRA SÓ, e o que ela mostra depende da subaba (Fábio, 14/10/2026:
   "a segunda linha de filtros tem que integrar a primeira e formar uma barra
   única").

   Até aqui eram DUAS: a global, montada para toda subaba, e a de desligamentos,
   que vivia dentro da própria seção. A global devia sumir em Desligamentos —
   `render()` fazia `barra.hidden = naDesl` — e **nunca sumiu**: o
   `#pane-drh .filtros{display:flex}` é regra de autor e ganha do `[hidden]` da
   folha do navegador, que é `display:none`. O resultado eram duas fileiras
   empilhadas, uma delas com campos que não dizem nada sobre desligamento.

   ⚠️ `[hidden]` NÃO ESCONDE NADA que tenha `display` declarado numa classe.
   Para esconder de verdade é preciso `.filtros[hidden]{display:none}` ou não
   desenhar o elemento — que é o que se faz aqui. */
function barraFiltros(id) {
  const campos = id === 'desl'
    ? CAMPOS_D.map(([sel, campo, rot]) =>
        '<div class="f"><label for="' + sel.slice(1) + '">' + esc(rot) + '</label>' +
        '<select id="' + sel.slice(1) + '"></select></div>').join('') +
      '<button class="limpar" id="drh-dLimpar">Limpar filtros</button>'
    : MS_BARRA.map(c => '<div class="f"><label>' + esc(MS_DEF[c].rot) + '</label>' +
        msHTML(c) + '</div>').join('') +
      '<button class="limpar" id="drh-bLimpar">Limpar filtros</button>';
  return '  <div class="filtros">' + campos + '</div>';
}
const RODAPE = `<footer id="drh-rodape"></footer>`;
const OVERLAY = `<div class="overlay" id="drh-overlay" hidden>
  <div class="ficha" id="drh-ficha" role="dialog" aria-modal="true" aria-label="Ficha da vaga"></div>
</div>`;
const SECOES = {
  geral: `  <!-- ===================== VISÃO GERAL ===================== -->
  <section id="drh-aba-geral" role="tabpanel">
    <div class="kpis" id="drh-kpis"></div>

    <div class="duas funil-linha">
      <div class="bloco">
        <h2>Funil da rampa<span class="n" id="drh-nFunil"></span></h2>
        <div class="funil" id="drh-gFunil"></div>
      </div>
      <div class="bloco">
        <h2>Conversão e prazo</h2>
        <div class="kpis dois" id="drh-kFunil"></div>
      </div>
    </div>

    <div class="duas">
      <div class="bloco">
        <h2>Contratações mês a mês</h2>
        <div class="colunas" id="drh-gMeses"></div>
        <div class="colrot" id="drh-gMesesRot"></div>
      </div>
      <div class="bloco">
        <h2>Vagas em aberto por cliente</h2>
        <div id="drh-gAbertas"></div>
        <div class="leg">
          <span><i class="c-andamento"></i>Em andamento (oficial)</span>
          <span><i class="c-ante"></i>Antecipada (sem requisição)</span>
        </div>
      </div>
    </div>

    <div class="duas">
      <div class="bloco">
        <h2>Contratações por recrutadora, mês a mês<span class="n" id="drh-nRecMes"></span></h2>
        <div class="cols" id="drh-gRecMes"></div>
        <div class="colsrot" id="drh-gRecMesRot"></div>
        <div class="leg" id="drh-gRecMesLeg"></div>
      </div>
      <div class="bloco">
        <h2>Origem de quem foi contratado</h2>
        <div class="pizza" id="drh-gOrigem"></div>
        <div style="margin-top:20px">
          <div class="k" style="font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:var(--fraco);font-weight:600;margin-bottom:6px">Interno × externo</div>
          <div id="drh-gFonte"></div>
        </div>
      </div>
    </div>

    <!-- Contratacoes, no fim da subaba (Fabio, 02/10/2026). O quarto cartao tem
         DENOMINADOR DIFERENTE dos outros tres - taxa de efetivacao sobre o total
         de estagiarios do quadro - e por isso ele diz qual e, no proprio cartao. -->
    <div class="bloco">
      <h2>Contratações<span class="n">no filtro atual</span></h2>
      <div class="kpis" id="drh-kContrat"></div>
      <p class="nota" id="drh-nContrat"></p>
    </div>
  </section>`,
  clientes: `  <!-- ===================== CLIENTES ===================== -->
  <section id="drh-aba-clientes" role="tabpanel">
    <div class="bloco">
      <h2>Vagas por cliente<span class="n" id="drh-nCli"></span></h2>
      <div id="drh-gClientes"></div>
      <div class="leg">
        <span><i class="c-fechada"></i>Fechada</span>
        <span><i class="c-andamento"></i>Aberta</span>
        <span><i class="c-ante"></i>Antecipação</span>
      </div>
    </div>

    <div class="duas">
      <div class="bloco">
        <h2>Por departamento<span class="n">12 maiores</span></h2>
        <div id="drh-gDep"></div>
        <div class="leg"><span><i class="c-fechada"></i>Fechadas</span><span><i class="c-cancelada"></i>Demais situações</span></div>
      </div>
      <div class="bloco">
        <h2>Por senioridade</h2>
        <div id="drh-gSen"></div>
        <div class="leg"><span><i class="c-fechada"></i>Fechadas</span><span><i class="c-cancelada"></i>Demais situações</span></div>
      </div>
    </div>

    <div class="duas">
      <div class="bloco">
        <h2>Por modalidade de contratação</h2>
        <div id="drh-gMod"></div>
        <div class="leg"><span><i class="c-fechada"></i>Fechadas</span><span><i class="c-cancelada"></i>Demais situações</span></div>
      </div>
      <div class="bloco">
        <h2>Por complexidade</h2>
        <div id="drh-gCx"></div>
        <p class="nota" id="drh-cxNota" style="margin-top:12px"></p>
      </div>
    </div>
  </section>`,
  recs: `  <!-- ===================== RECRUTADORAS ===================== -->
  <section id="drh-aba-recs" role="tabpanel">
    <div class="bloco">
      <h2>Entrega no ano<span class="n" id="drh-nRec"></span></h2>
      <div class="switch">
        <button id="drh-swSimples" aria-pressed="true">Contagem simples</button>
        <button id="drh-swPond" aria-pressed="false">Ponderada por complexidade</button>
      </div>
      <div class="tw"><table id="drh-tRecs"></table></div>
      <div class="leg">
        <span><i class="c-baixa"></i>Baixa</span><span><i class="c-media"></i>Média</span><span><i class="c-alta"></i>Alta</span>
        <span id="drh-legRec"></span>
      </div>
    </div>

    <div class="duas">
      <div class="bloco">
        <h2>Distribuição de vagas por recrutadora</h2>
        <div class="cols" id="drh-gCarga" style="height:170px"></div>
        <div class="colsrot" id="drh-gCargaRot"></div>
        <div class="leg"><span><i class="c-viva"></i>Vagas abertas</span><span><i class="c-andamento"></i>Candidatos em processo</span></div>
      </div>
      <div class="bloco">
        <h2>Tempo de fechamento</h2>
        <div id="drh-gTempo"></div>
      </div>
    </div>
  </section>`,
  vagas: `  <!-- ===================== VAGAS ===================== -->
  <section id="drh-aba-vagas" role="tabpanel">
    <!-- as duas tabelas de vagas abertas vêm ANTES do detalhe por requisição
         (Fábio, 04/10/2026) e são preenchidas pelo renderVagas, com a mesma
         lista filtrada que alimenta a tabela de baixo -->
    <div class="kpis" id="drh-vKpis"></div>
    <div id="drh-vAbertas"></div>
    <!-- o mesmo funil da subaba Rampa; os ids levam o sufixo V porque os dois
         convivem no DOM e id repetido faria o $() achar sempre o primeiro -->
    <div class="duas funil-linha">
      <div class="bloco">
        <h2>Funil da rampa<span class="n" id="drh-nFunilV"></span></h2>
        <div class="funil" id="drh-gFunilV"></div>
      </div>
      <div class="bloco">
        <h2>Conversão e prazo</h2>
        <div class="kpis dois" id="drh-kFunilV"></div>
      </div>
    </div>
    <div class="bloco">
      <h2>Todas as vagas<span class="n" id="drh-nVagas"></span></h2>
      <div class="f" style="margin-bottom:12px">
        <label for="fBusca">Buscar por vaga, requisição, gestor ou candidato</label>
        <input id="drh-fBusca" type="search" placeholder="ex.: Android, 40033-11, Thales, Fullstack" style="min-width:340px">
      </div>
      <div class="tw tw-alta"><table id="drh-tVagas"></table></div>
    </div>
  </section>`,
  desl: `  <!-- ===================== DESLIGAMENTOS ===================== -->
  <!-- A barra de filtros desta subaba SAIU daqui em 14/10/2026: ela e a global
       eram duas fileiras empilhadas, e o Fabio pediu uma so. Agora quem a monta
       e o barraFiltros(id), com os campos desta aba no lugar dos de vagas.
       A contagem "N desligamentos no filtro" ja tinha saido em 28/09/2026. -->
  <section id="drh-aba-desl" role="tabpanel">
    <div class="kpis" id="drh-dKpis"></div>

    <!-- Skills abre a subaba e ocupa a largura inteira: é a leitura que o Fábio
         pediu em primeiro lugar (23/09/2026), e em colunas verticais ela precisa
         da largura toda para caber sem cortar nome.
         Ela conta o ANO TODO, ignorando o filtro de mes (28/09/2026): a competencia
         que sai do instituto e uma leitura anual, e num mes qualquer o grafico
         virava meia duzia de barras de altura 1. -->
    <div class="bloco">
      <h2>Skills que estamos perdendo<span class="n" id="drh-dNSkill"></span></h2>
      <!-- a legenda vem ANTES do grafico: cada coluna e empilhada por tipo de
           desligamento (reuniao de 14/10/2026) e sem a legenda em cima as cores
           so se explicam depois que a pessoa ja tentou ler o grafico -->
      <div class="leg" id="drh-dSkillLeg"></div>
      <div id="drh-dSkills"></div>
      <p class="nota" id="drh-dSkillSem"></p>
    </div>

    <!-- Ordem definida pelo Fabio em 23/09/2026: Percepcoes de ponta a ponta,
         depois Motivo e Temas lado a lado, e Relacionamento de ponta a ponta.
         SEM CRASE NESTE COMENTARIO: o markup inteiro e um template literal, e
         uma crase aqui o encerra no meio — o erro sai como "X is not a function"
         com o HTML inteiro na mensagem, longe da causa. -->
    <div class="bloco">
      <h2>Percepções gerais<span class="n" id="drh-dNTermo"></span></h2>
      <!-- A legenda SUBIU para cima do grafico (reuniao de 14/10/2026): embaixo
           de quinze linhas de barra, ela so era encontrada depois de a pessoa ja
           ter tentado decifrar as cores. Em cima, a leitura ja comeca sabendo o
           que e cada faixa. -->
      <div class="leg leg-topo">
        <span><i class="c-otimo"></i>Ótimo</span><span><i class="c-bom"></i>Bom</span>
        <span><i class="c-ruim"></i>Ruim</span>
      </div>
      <div id="drh-dTermo"></div>
    </div>

    <div class="duas">
      <div class="bloco">
        <h2>Motivo do desligamento<span class="n" id="drh-dNMotivo"></span></h2>
        <div id="drh-dMotivos"></div>
      </div>
      <div class="bloco">
        <h2>Temas críticos<span class="n" id="drh-dNTemas"></span></h2>
        <div id="drh-dTemas"></div>
      </div>
    </div>

    <!-- Avaliacao da Lideranca, por PL (GESTOR DIRETO da planilha). A tabela
         nasce OCULTA (28/09/2026): sao nomes de pessoas com a nota que os
         liderados deram, e isso nao se abre sozinho na tela de quem passa.
         O "+" de cada linha abre o que compoe a nota, nome a nome. -->
    <div class="bloco">
      <h2>Avaliação da Liderança<span class="n" id="drh-dNLid"></span>
        <!-- ordem da tabela: por nota (pior no topo) ou alfabetica. A segunda
             foi pedida na reuniao de 14/10/2026 - com dezenas de lideres, achar
             UM pela nota e procurar linha a linha. -->
        <span class="ord-sel" id="drh-dLidOrd" hidden></span></h2>
      <div id="drh-dLidResumo"></div>
      <button class="mostrar" id="drh-bLid"></button>
      <div id="drh-dLideranca" hidden></div>
      <div class="leg" id="drh-dLidLeg" hidden>
        <span><i class="c-otimo"></i>Ótimo</span><span><i class="c-bom"></i>Bom</span>
        <span><i class="c-ruim"></i>Ruim</span>
      </div>
    </div>

    <!-- Para onde as pessoas foram: de ponta a ponta, antes da leitura
         estrategica (Fabio, 28/09/2026). -->
    <div class="bloco">
      <h2>Para onde as pessoas foram<span class="n" id="drh-dNDest"></span></h2>
      <div id="drh-dDestinos"></div>
      <!-- os nomes que entraram em "Outras N empresas": a barra agregada diz
           quantas sao, esta linha diz quais -->
      <p class="nota dest-resto" id="drh-dDestResto"></p>
      <p class="nota" id="drh-dDestNota"></p>
    </div>

    <div class="bloco">
      <h2>Leitura estratégica<span class="n">SWOT a partir das entrevistas de 2026</span></h2>
      <div class="swot" id="drh-dSwot"></div>
    </div>

    <!-- Nuvem de palavras dos comentarios (reuniao de 14/10/2026): "emergir as
         palavras que se sobressairam". Vem ANTES dos depoimentos - e o resumo
         deles, e resumo depois do texto inteiro ninguem le. -->
    <div class="bloco">
      <h2>Nuvem de palavras<span class="n" id="drh-dNNuvem"></span></h2>
      <p class="nota" id="drh-dNuvemNota"></p>
      <div class="nuvem" id="drh-dNuvem"></div>
    </div>

    <div class="bloco">
      <h2>O que eles disseram<span class="n" id="drh-dNVozes"></span></h2>
      <p class="nota" title="Depoimentos do campo &quot;Comentários relevantes&quot;, sem o nome de quem saiu. Uso interno do DRH: alguns textos citam pessoas pelo nome.">Uso interno do DRH</p>
      <!-- ⚠️ FECHADO POR PADRÃO (avaliação de UX, 2026-11-13): a contagem e a nota
           de uso já estão no cabeçalho acima, fora do <details> — abrir só troca
           a visibilidade do texto corrido, nunca refaz a conta nem reordena nada. -->
      <details class="voz-acc">
        <summary>Ver depoimentos</summary>
        <div id="drh-dSigilo"></div>
        <div id="drh-dVozes"></div>
      </details>
    </div>

    <!-- Os cartoes que sairam do topo (Fabio, 28/09/2026). Ficam no fim porque
         sao consulta, nao manchete: nove cartoes de peso igual la em cima nao
         tinham hierarquia nenhuma. -->
    <div class="bloco">
      <h2>Outras informações<span class="n">indicadores de apoio do mesmo filtro</span></h2>
      <div class="kpis" id="drh-dOutros"></div>
    </div>
  </section>`,
};

/* html(id) devolve o markup completo da subaba: cabeçalho do painel + barra de
   filtros globais + a seção da aba + rodapé + o overlay da ficha (dentro do
   container, nunca no document.body).  A <nav> original sai — quem troca de
   aba agora é o dashboard hospedeiro. */
function html(id) {
  if (!SECOES[id]) throw new Error('RAMPA.html: aba desconhecida "' + id + '"');
  /* ⚠️ A BARRA DE FILTROS SAIU DE DENTRO DO <header> (Fábio, 08/10/2026, para
     ela acompanhar a rolagem). `position:sticky` NUNCA sai do elemento pai: com
     a barra dentro de um `<header>` de 249px, ela grudava por 249px e ia embora
     junto com o cabeçalho — parecia que o sticky não funcionava.
     Agora ela é irmã do `<header>`, dentro do `.wrap`, que tem a altura da
     subaba inteira. */
  return '<div class="drh-raiz" data-drh-aba="' + id + '">' +
    '<div class="wrap"><header>' + cabecalho(id) + '</header>' + barraFiltros(id) +
    '<main>' + SECOES[id] + '</main>' + RODAPE + '</div>' +
    OVERLAY + '</div>';
}

/* montar(id) roda DEPOIS de o HTML estar no DOM.  Todo evento é ligado por
   atribuição de propriedade (onclick/onchange/oninput) em elementos recém
   criados, então remontar não acumula listener. */
function montar(id) {
  if (!SECOES[id]) throw new Error('RAMPA.montar: aba desconhecida "' + id + '"');
  const alvo = document.querySelector('.drh-raiz[data-drh-aba="' + id + '"]');
  if (!alvo) throw new Error('RAMPA.montar: insira RAMPA.html("' + id + '") no DOM antes de montar.');
  raiz = alvo;
  est.aba = id;
  ligarCabecalhoRodape();
  ligarFiltros();
  ligarFicha();
  if (id === 'recs') ligarSwitch();
  if (id === 'desl') ligarDesl();
  render();
}

/* `contratacoes` e `fechadas` existem para a Visão geral do DRH (tpl_script2.js)
   montar os mesmos cartões com a base inteira, sem recriar a conta. */
/* `contratacoes`, `fechadas`, `abertas` e `blocoAbertas` existem para a Visão
   geral do DRH (tpl_script2.js) montar os mesmos cartões e as mesmas tabelas
   SEM recriar a conta nem o markup. Sem argumento, valem para a base inteira. */
window.RAMPA = {abas: ABAS, html: html, montar: montar,
                contratacoes: contarContratacoes, fechadas: fechadasTodas,
                abertas: abertas, blocoAbertas: blocoAbertas,
                meta: META};
})();
