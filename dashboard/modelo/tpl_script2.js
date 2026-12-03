
/* ═══ Gantt colorido, uma cor por projeto ══════════════════════════════════ */
const WIN_START = new Date(2025,9,1), WIN_END = new Date(2029,3,1);
const WIN_TOTAL = WIN_END - WIN_START;
const posPct = d => clamp((d - WIN_START)/WIN_TOTAL*100, 0, 100);
const TICKS = [['Out/25',new Date(2025,9,1)],['Jan/26',new Date(2026,0,1)],['Jul/26',new Date(2026,6,1)],
               ['Jan/27',new Date(2027,0,1)],['Jan/28',new Date(2028,0,1)],['Jan/29',new Date(2029,0,1)]];

function ganttBlock(){
  const todayPct = posPct(TODAY);
  return '<div class="gantt-ticks"><div></div><div class="tk">'+TICKS.map((t,i) =>
      '<span class="'+(i===0?'first':i===TICKS.length-1?'last':'')+'" style="'+
      (i===TICKS.length-1 ? 'right:0' : 'left:'+posPct(t[1]).toFixed(1)+'%')+'">'+t[0]+'</span>').join('')+
      '</div><div></div></div>'+
    PROJ_ORD.map(p => {
      const col = PROJ_COLOR[p.id];
      const l = posPct(dFrom(p.ini)), w = posPct(dFrom(p.fim)) - l, tp = timePct(p.ini, p.fim);
      /* o rótulo fica sobre o trecho decorrido: o que decide a cor do texto é a
         LARGURA desse trecho, não o percentual — um projeto longo com 15%
         decorrido ainda tem barra cheia embaixo do rótulo */
      const fw = w * tp / 100;
      return '<div class="gantt-row">'+
        '<div class="gantt-name" title="'+esc(p.n)+'"><i style="background:'+col+'"></i>'+esc(p.n)+'</div>'+
        '<div class="gantt-track">'+
          '<span class="gantt-bar"  style="left:'+l.toFixed(1)+'%;width:'+w.toFixed(1)+'%;background:'+col+'2E"></span>'+
          '<span class="gantt-prog" style="left:'+l.toFixed(1)+'%;width:'+(w*tp/100).toFixed(1)+'%;background:'+col+'"></span>'+
          '<span class="gantt-lbl"  style="left:'+l.toFixed(1)+'%;color:'+(fw>3.5?txtOn(col):'#6b6b6b')+'">'+tp+'%</span>'+
          '<span class="gantt-today" style="left:'+todayPct.toFixed(1)+'%"></span>'+
        '</div><div style="text-align:right">'+pillFlag(p.st.prazo)+'</div></div>';
    }).join('')+
    '<div class="legend" style="margin:10px 0 0">'+
      '<span class="lg"><span class="keyline" style="background:#E53935"></span>Hoje — '+dbrDate(TODAY)+'</span>'+
      '<span class="lg"><span class="key" style="background:#F7941D;opacity:.18"></span>Duração total — tom claro</span>'+
      '<span class="lg"><span class="key" style="background:#F7941D"></span>Tempo decorrido — tom cheio</span>'+
      '<span class="lg" style="color:var(--ink4)">Uma cor por projeto, atribuída pela ordem de grandeza do contrato</span>'+
    '</div>';
}

/* Frase das conversões. Separa as que ainda somam ao projeto contratado das que
   já estão dentro dele (probabilidade 100%), porque o total só reflete as
   primeiras — e um leitor que conte os nomes não fecharia a conta. */
/* lista com vírgulas e um "e" só no fim: com três clientes a versão antiga
   escrevia "A e B e C" */
function listar(itens){
  return itens.length < 2 ? (itens[0] || '')
       : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1];
}
function fraseConversoes(){
  const soma = listar(CONV_SOMA.map(c => '<b>'+esc(c.n)+'</b> '+smi2(c.d)));
  const dentro = listar(CONV_DENTRO.map(c => '<b>'+esc(c.n)+'</b> ('+comp(c.o*1e6)+')'));
  let f = 'O outlook premissado assume '+CONVERSOES.length+' conversões em andamento. ';
  if (CONV_SOMA.length) f += soma + (CONV_SOMA.length > 1 ? ' somam ' : ' soma ') +
                              mi(CONV_TOTAL) + ' sobre o projeto contratado';
  /* ⚠️ incremento zero NÃO quer dizer 100% de probabilidade. Pode ser uma
     conversão já ganha (Outlook = YtD, caso da Contoso na S35) ou uma linha ainda
     sem cifra (MIN. DA SAÚDE na S36, com 10%). O texto sai da probabilidade real. */
  if (CONV_DENTRO.length) f += (CONV_SOMA.length ? '; ' : '') +
      (CONV_DENTRO.length > 1 ? 'as de ' : 'a da ') + dentro +
      (CONV_DENTRO.length > 1 ? ' não somam' : ' não soma') + ' nada ao outlook — ' +
      CONV_DENTRO.map(c => pctf(c.probMin*100) + ' de probabilidade').join(' e ');
  return f + '. Ainda resta um gap premissado de '+mi(FAT.gapPremissado)+'.';
}

/* ═══ Blocos do DOM, reutilizados na Visão geral e na aba DOM ══════════════ */
/* Realizado 2026 do DOM = o que a PEA mediu nas extensões vigentes até o
   fechamento, mais o que saiu do acompanhamento por já ter encerrado — que,
   tendo encerrado, está executado por definição. Assim o realizado e o saldo
   dividem o mesmo denominador do card de outlook: X + X = X. */
const DOM_REAL_VIGENTES = PROJ.reduce((s,p) => s + p.real, 0);
const DOM_REAL_2026     = DOM_REAL_VIGENTES + DOM_OUT_ENCERRADO;
const DOM_SALDO_2026    = DOM_OUT_VIGENTES - DOM_REAL_VIGENTES;

/* Os cards vão sem texto de apoio por decisão do Fábio (17/09): o rótulo e o
   número bastam, e as explicações competiam com o dado. O percentual do card de
   realizado fica, porque é o que a barra abaixo dele mede. */
function domScorecards(){
  return '<div class="metrics-grid">'+
    mcard({lead:true, v:String(PROJ.length), l:'Projetos em execução',
           t:'As frentes do DOM que estão rodando neste exercício — cada uma com '+
             'orçamento, equipe alocada e previsão própria.'})+
    mcard({v:comp(DOM_OUTLOOK_2026), l:'Outlook 2026 total', cls:'neutral',
           t:'Quanto o DOM espera gastar no ano inteiro, somando todos os '+
             'projetos: o que já foi executado mais o que ainda está previsto.'})+
    mcard({v:comp(DOM_REAL_2026), l:'Realizado em 2026', cls:'neutral',
           t:'O que já foi efetivamente executado nos meses fechados do ano.',
           x:'<b>'+pctf(DOM_REAL_2026/DOM_OUTLOOK_2026*100)+'</b> do outlook do ano',
           meter: DOM_REAL_2026/DOM_OUTLOOK_2026*100, mg:true})+
    mcard({v:comp(DOM_SALDO_2026), l:'Saldo restante 2026', cls:'neutral',
           t:'O que ainda falta executar para chegar ao outlook do ano: '+
             'outlook menos realizado.'})+
  '</div>';
}

function domPlanOutlook(id){
  vGroupedBars(id, {
    labels: PROJ_ORD.map(p => p.n),
    a: { name:'Planejado', color:'#1565C0', data: PROJ_ORD.map(p => p.plan) },
    b: { name:'Outlook',   color:'#F7941D', data: PROJ_ORD.map(p => p.out)  },
    diffs: PROJ_ORD.map(p => p.out - p.plan),
    diffMin: 100000, diffMinLabel: 'R$ 0,1 mi',
    unit: 'Mi R$',
    tick: v => nf1.format(v/1e6),
    top:  v => nf2.format(v/1e6),
    fmt:  v => brl(v),
    diffFmt: d => smi2(d/1e6)
  });
  /* o rodapé ficou só com a regra de leitura do gráfico. A frase sobre a V2S
     saiu por decisão do Fábio (17/09) — e era um comentário que envelhecia
     sozinho, porque citava um projeto pelo nome. */
  return '<div class="card">'+
    legend([{n:'Valor planejado do contrato',c:'#1565C0'},{n:'Outlook',c:'#F7941D'}])+
    '<div class="chartbox"><svg id="'+id+'" role="img" aria-label="Planejado e outlook por projeto do DOM"></svg></div>'+
    '<p class="card-note" style="margin:10px 0 0">A diferença aparece sob o eixo apenas quando passa de <b>R$ 0,1 mi</b></p>'+
  '</div>';
}

/* ═══ ABA 1 — HOME ═════════════════════════════════════════════════════════
   Sumário clicável, no lugar da antiga Visão geral (18/09/2026). Ela repetia,
   resumidos, números que cada aba já mostra inteiros — e obrigava a manter dois
   lugares em dia. O que ela tinha de insubstituível era o waterfall do
   faturamento, que foi para a aba Faturamento, e o rodapé de fontes e datas,
   que está aqui embaixo.

   O rodapé não é enfeite: é onde cada bloco declara de que arquivo e de que dia
   veio (regra 5). Agora ele se escreve sozinho a partir das datas que a rotina
   grava, em vez de um texto fixo que envelhecia — o que estava aqui ainda falava
   da Semana 37 depois de duas semanas. */
const HOME_ITENS = [
  { id:'fat',   n:'Faturamento',     d:'Meta, outlook premissado, conversões e composição por cliente' },
  { id:'nn',    n:'Novos Negócios',  d:'Funil de oportunidades, workflow e carteira por cliente' },
  { id:'dom',   n:'DOM',             d:'Execução dos projetos, planejado x outlook e alocação por pessoa' },
  { id:'sga',   n:'SG&A',            d:'Centros de custo: planejado, outlook e realizado' },
  /* a entrada de 'proja' saiu em 04/11/2026 junto com a aba — ver o TABS.
     ⚠️ Cartão aqui sem aba na barra leva a uma aba que não existe. */
  { id:'drh',   n:'DRH',             d:'Quadro de pessoal, rampa de recrutamento e desligamentos' },
  { id:'apoio', n:'Áreas de Apoio',  d:'DGR, AIP, APC, ACM e DTI — status, próximos passos e riscos' },
  { id:'infra', n:'INFRA',          d:'Contratos de infraestrutura da unidade — vigência, status e custo' },
  { id:'pe',    n:'Planej. Estratégico', d:'O ciclo 2027–2031 apresentado, e os KPIs que medem o avanço' },
];

/* Um parágrafo, não uma lista: o Fábio pediu (19/09/2026) que o rodapé de fontes
   ocupasse duas linhas em corpo pequeno. A regra 5 continua valendo — cada bloco
   ainda declara de onde e de quando vem —, só que numa linha só cada um. */
function homeFontes(){
  const d = [];
  const add = (rot, txt) => d.push('<b>'+rot+':</b> '+txt);
  add('Faturamento', (typeof FAT_FONTE !== 'undefined' && FAT_FONTE.catalogo)
    ? 'cubo '+esc(FAT_FONTE.catalogo)+', extraído em '+esc(FAT_FONTE.extraido)
    : 'MANAUS PROJETOS OPORTUNIDADES, aba de '+DATA_FAT);
  if (typeof NN !== 'undefined') add('Novos Negócios', esc(NN.base));
  add('DOM', 'PEA Incentivados; alocação de '+DATA_ALOC);
  if (typeof SGA !== 'undefined') add('SG&amp;A', 'PEA Internos, fech. '+esc(SGA.fechamento));
  if (typeof RAMPA_DADOS !== 'undefined')
    add('DRH', 'quadro à mão; rampa e desligamentos de '+isoBr(RAMPA_DADOS.vagas.meta.dataBase));
  add('Áreas de Apoio', 'Controle de SSJ e Staff_Template da semana');
  return '<p class="home-fontes"><b>Fontes e datas-base</b> — '+d.join(' · ')+
    '. Cada bloco guarda a data da sua própria fonte; semanas diferentes convivendo é normal.</p>';
}

/* Três faixas numa coluna que ocupa a altura toda: o miolo (`home-mid`) cresce e
   centraliza o sumário, e o rodapé de fontes encosta embaixo. Ver `#pane-home.on`
   no CSS — é lá que a coluna se arma. */
function renderHome(){
  /* sem título aqui: a barra do topo já diz "Dashboard Executivo - Demo", e repetir logo abaixo só roubava espaço do sumário */
  return '<div class="home-mid">'+
      '<div class="home-grid">'+
        /* ⚠️ O SUMÁRIO SEGUE AS ABAS DO PAINEL, e isso é obrigatório num
           recortado: sem o filtro, o Início do perfil comercial ofereceria um
           cartão "DRH" que leva a uma aba que não existe — clique que não vai a
           lugar nenhum, e pior, que anuncia um conteúdo ao qual a pessoa não
           tem acesso. Quem manda é `TABS`, já filtrado, e não uma segunda
           lista: duas listas divergiriam no dia da primeira aba nova. */
        HOME_ITENS.filter(i => TABS.some(t => t.id === i.id)).map(i =>
          '<button type="button" class="home-item" data-ir="'+i.id+'">'+
            '<span class="home-mk" aria-hidden="true"></span>'+
            '<span class="home-tx"><b>'+esc(i.n)+'</b><small>'+esc(i.d)+'</small></span>'+
          '</button>').join('')+
      '</div>'+
    '</div>'+
    homeFontes();
}

/* ═══ A antiga Visão geral, desativada ═════════════════════════════════════
   Mantida fora da navegação por ora: se algum número dela fizer falta, o
   caminho é levá-lo para a aba dona do assunto, não ressuscitar a aba. */
function renderGeralDesativada(){
  const real26 = PROJ.reduce((s,p) => s + p.real, 0);
  const saldo  = DOM_SALDO_2026;

  return '' +
    /* ───────── Faturamento ───────── */
    '<div class="sec-title major"><span class="odot"></span>Faturamento</div>'+
    '<div class="sidegrid">'+
      mcard({lead:true, v:mi(FAT.meta), l:'Meta 2026',
             x:'Outlook premissado em <b>'+mi(FAT.outlook)+'</b> — '+pctf(FAT.outlook/FAT.meta*100)+' da meta',
             meter: FAT.outlook/FAT.meta*100})+
      '<div class="card">'+
        '<div class="chartbox">'+
        '<svg id="svgFunil" role="img" aria-label="Meta de faturamento contra o projeto contratado, o outlook premissado e os dois gaps"></svg>'+
        '</div>'+
        /* max-width:none — a régua de 96ch é para texto corrido; aqui o
           parágrafo é legenda do gráfico e quebrava no meio da largura dele */
        /* a frase longa detalhava conversão por conversão; agora isso está na
           tabela ao lado e aqui fica só a leitura do gráfico */
        '<p class="card-note" style="margin:10px 0 0;max-width:none">O outlook premissado assume as '+
        CONVERSOES.length+' conversões em andamento, que somam '+mi(CONV_TOTAL)+' sobre o projeto '+
        'contratado — detalhadas ao lado. Mesmo com todas fechadas, resta um gap de '+
        mi(FAT.gapPremissado)+'; sem nenhuma, o gap a cobrir é o de funil, de '+mi(FAT.gapFunil)+'.</p>'+
      '</div>'+
    '</div>'+

    '<div class="two-col wide">'+
      '<div><div class="sec-title"><span class="odot"></span>Composição do outlook premissado</div>'+
      '<div class="card mid">'+pieChart('svgPieGeral', fatSlices('o'), mi)+'</div></div>'+
      /* Coluna da direita: dois cards empilhados. O de fomentos tem três barras
         e só três — sozinho na coluna, ficava com meio card em branco embaixo.
         Em vez de inventar conteúdo para ele (a primeira tentativa foi uma
         curva de concentração da receita, que é a mesma leitura da pizza ao
         lado), o espaço vai para o detalhe das conversões, que o waterfall
         acima levanta e que até agora só existia na aba Faturamento. */
      '<div>'+
        '<div class="sec-title"><span class="odot"></span>Composição de fomentos</div>'+
        '<div class="card" style="flex:0 0 auto">'+
          rankBars(FAT.fomentos.map((f,i) => ({n:f.n, v:f.v*100, c:colorAt(i),
            note:mi(f.v*FAT.outlook)})), v => pctf(v))+
        '</div>'+
        '<div class="sec-title sp"><span class="odot"></span>Conversões em andamento</div>'+
        tabelaConversoes()+
      '</div>'+
    '</div>'+

    /* ───────── DOM ───────── */
    '<div class="sec-title major sp"><span class="odot"></span>DOM</div>'+
    domScorecards()+
    '<div class="sec-title"><span class="odot"></span>Duração dos projetos em execução</div>'+
    '<div class="card">'+ganttBlock()+'</div>'+

    /* ───────── DRH ─────────
       Os scorecards do quadro entram aqui, no lugar do Planejado × Outlook por
       projeto: aquele gráfico já está inteiro na aba DOM, e a Visão geral ganha
       o quadro de pessoal, que não aparecia em lugar nenhum do primeiro nível. */
    '<div class="sec-title major sp"><span class="odot"></span>DRH</div>'+
    drhScorecards()+
    /* A Visão geral mostrava só o quadro fechado. O que a gestão precisa ver
       aqui é também o que está sendo recrutado: a rampa entra numa linha
       própria, com a mesma leitura da aba DRH. */
    rampaAbertas()+
    /* ⚠️ A DATA DO QUADRO SAI DA BASE, nunca escrita à mão: esta linha dizia
       "Weekly Report do DRH de 31/08 a 04/09" muito depois de o quadro ter
       passado a vir da base de RH (25/09/2026). Rótulo de período escrito à mão
       envelhece junto com o número, e quem lê não tem como desconfiar. */
    '<p class="card-note" style="margin:-6px 0 14px;max-width:none">Quadro de pessoal pela '+
    '<b>base de RH</b> de '+
    ((typeof RH !== 'undefined' && RH && RH.meta) ? RH.meta.gerado : '—')+
    '; rampa pela <b>Planilha de Rampa</b> de '+
    (typeof RAMPA_DADOS !== 'undefined' ? isoBr(RAMPA_DADOS.vagas.meta.dataBase) : '—')+
    '. CLTs e estagiários somam o quadro total; a titulação é um recorte dentro dos '+
    '<b>pesquisadores</b> — a partir de júnior, em alocação direta e com formação completa. '+
    'O detalhe — vagas, destaques, rampa de recrutamento e '+
    'desligamentos — está na aba <b>DRH</b>.</p>'+

    /* O rodapé é o único lugar do dashboard que diz de qual semana cada número
       vem. Na Semana 37 a pasta trouxe só cinco bases — o funil, a alocação, o
       DGR e as duas do DRH —, e faturamento, DOM e SG&A seguem na extração de
       03/09. Enquanto for assim, essa diferença abre o rodapé. */
    /* O rodapé é o único lugar do dashboard que diz de qual semana cada número
       vem. Na Semana 37 a pasta trouxe sete bases; faturamento, outlook do DOM
       e o quadro de pessoal do DRH seguem na extração de 03/09. Enquanto for
       assim, essa diferença abre o rodapé. */
    '<div class="foot"><b>Fontes e datas-base — Semana 37, fechada em 11/09/2026.</b>'+
    '<ul>'+
      '<li><b>⚠️ Ainda na base da Semana 36 (03/09):</b> faturamento, funil e conversões; '+
      'outlook 2026 do DOM; destaques do DTI. A pasta da Semana 37 não trouxe esses arquivos.</li>'+
      '<li><b>Atualizado na Semana 37 (11/09):</b> Novos Negócios (Jira + planilha de oportunidades '+
      'abertas do CRM), execução dos projetos do DOM (PEA Incentivados), SG&amp;A (PEA Internos), '+
      'headcount e runway do DOM (Alocação), DGR (Controle de SSJ), DRH (quadro de pessoal, rampa e '+
      'desligamentos) e as áreas AIP e APC.</li>'+
      '<li><b>Faturamento</b> — MANAUS PROJETOS OPORTUNIDADES 20260903, aba datada. Valores em milhões de reais. '+
      'O <b>S2V saiu partido em duas linhas</b> (uma com o nome e zerada, outra sem nome com os R$ 3,32 mi): '+
      'vale a linha com valor, que é a que bate com a PEA.</li>'+
      '<li><b>Outlook 2026 do DOM</b> — <b>Projetos DOM</b> 20260903, aba datada, linhas de tipo Projeto. '+
      'A PEA não serve para esse total: ela só acompanha extensões vigentes, e o que encerrou no ano '+
      'continua sendo faturamento de 2026.</li>'+
      '<li><b>Execução dos projetos DOM</b> — PEA Incentivados Atualizado 20260911, que segue declarando '+
      '<b>fechamento 08/2026</b>: o realizado não muda em relação à semana passada. São 7 extensões vigentes.</li>'+
      '<li><b>Headcount e runway do DOM</b> — Alocação de colaboradores 20260911, com 12 períodos '+
      '(<b>2026M09 a 2027M08</b>): '+ALOC.length+' pessoas somando '+nf2.format(DOM_HC_TOTAL)+' HC.</li>'+
      '<li><b>SG&amp;A</b> — PEA Internos 20260911, <b>fechamento 08/2026</b>. '+SGA.ccs.length+
      ' centros de custo: o <b>SSM MAN-CC voltou à extração</b> depois de ficar de fora na Semana 36.</li>'+
      '<li><b>DRH</b> — quadro de pessoal e destaques do Weekly Report DRH de <b>07 a 10/09</b>; vagas em '+
      'andamento, painel de rampa e desligamentos pelas bases <b>Planilha de Rampa</b> e '+
      '<b>Entrevista de desligamento</b> de 11/09.</li>'+
      '<li><b>DGR</b> — Controle de SSJ 20260911. <b>AIP</b> e <b>APC</b> — arquivo <b>APC e AIP.pptx</b>, '+
      'novo nesta semana: a antiga seção Infra virou AIP e passou a vir no mesmo formato do APC. '+
      '<b>DTI</b> — segue no <b>DTI e APC.pptx</b> da Semana 36.</li>'+
    '</ul></div>';
}

/* ═══ ABA 2 — FATURAMENTO ══════════════════════════════════════════════════ */
/* ═══ Conversões, em versão curta ══════════════════════════════════════════
   A diferença entre o outlook e o outlook premissado são estas linhas. O
   waterfall mostra o tamanho do salto; aqui está de onde ele vem — projeto,
   probabilidade e quanto cada uma acrescenta. A tabela cheia, com os dois
   outlooks lado a lado, continua na aba Faturamento.
   ⚠️ incremento zero não quer dizer conversão perdida: pode ser uma já ganha,
   que entrou inteira no contratado. Por isso todas as linhas aparecem. */
/* ═══ Conversões em andamento — a tabela cheia da aba Faturamento ════════════
   ⚠️ OS DOIS EXERCÍCIOS LADO A LADO (Fábio, 16/10/2026: "nas conversões em
   andamento é importante aparecer também o valor de 2027: YtD e premissado").
   Era 2026 só, e isso escondia o essencial: a **Coho** sai X → X em
   2026 e X → X em 2027 — a maior conversão da carteira aparecia como
   linha zerada, com cara de conversão perdida.

   ⚠️ ESTA É A ÚNICA SEÇÃO DA ABA QUE MOSTRA OS DOIS ANOS JUNTOS. O seletor de
   exercício recorta só a seção da cascata; aqui os anos convivem em colunas
   agrupadas, e é por isso que o cabeçalho os nomeia em dois níveis em vez de
   repetir "YtD 2026 · YtD 2027" numa linha só — ano no cabeçalho de grupo é o
   que impede alguém de somar uma coluna de 2026 com uma de 2027 (regra 4).

   ⚠️ A LISTA DE ANOS SAI DOS DADOS, nunca escrita aqui: ano que a planilha
   ganhar entra sozinho, e com um exercício só a tabela volta ao formato antigo
   sem nenhum cabeçalho de grupo sobrando.

   ⚠️ E O INCREMENTO SAI POR ANO, embora ele tenha pedido só YtD e premissado.
   Dois valores lado a lado prometem a subtração — é o que esta tabela existe
   para mostrar —, e na linha da Coho (X → X) a conta mental é
   justamente a que se erra. É coluna derivada de números que já estão na tela. */
/* ⚠️ AS RENOVAÇÕES ENTRARAM NA MESMA TABELA (Fábio, 16/10/2026: "mudar
   'conversões em andamento' para 'apostas de conversões' e adicionar também o
   que for renovação"). `Renovação` é um quarto valor da coluna M, que até 24/09
   não existia — classificação da ORIGEM, não nossa (regra 3).

   ⚠️ DUAS LISTAS, UMA TABELA. O gerador as mantém separadas porque `CONV_TOTAL`
   alimenta a linha "Conversões" da aritmética dos gaps e o cartão "Conversões
   consideradas": juntá-las faria dois números que dizem "conversão" passarem a
   contar outra coisa. Aqui elas aparecem juntas, com a coluna Tipo e um subtotal
   por tipo — quem lê vê a parte e o todo. */
const APOSTAS = CONVERSOES.concat(typeof RENOVACOES === 'undefined' ? [] : RENOVACOES);
/* os tipos presentes, na ordem em que o gerador os emite (conversão antes de
   renovação); lista vazia de um tipo simplesmente não aparece */
const APOSTA_TIPOS = (() => {
  const vs = [];
  APOSTAS.forEach(c => { const t = c.tipo || 'Conversão';
    if (vs.indexOf(t) < 0) vs.push(t); });
  return vs;
})();
/* os valores de um exercício, para uma aposta. ⚠️ Fora do `anos` vale o `y`/`o`
   da própria linha, mas SÓ no exercício da meta — que é o que eles sempre
   foram. Noutro ano, aposta sem linha vale zero, nunca o número de 2026. */
const convDoAno = (c, ano) => (c.anos && c.anos[ano]) || (ano === FAT_ANO_META ? [c.y, c.o] : [0, 0]);
/* o incremento das apostas de um exercício, por tipo — o que a aritmética dos
   gaps e o terceiro cartão leem quando o seletor muda de ano */
function apostasDoAno(ano){
  const r = { conv:0, renov:0, n:0, nomesConv:[], nomesRenov:[] };
  APOSTAS.forEach(c => {
    const v = convDoAno(c, ano), d = v[1] - v[0];
    if (d <= 0.0005) return;
    r.n++;
    if (/renov/i.test(c.tipo || '')) { r.renov += d; if (r.nomesRenov.indexOf(c.cli) < 0) r.nomesRenov.push(c.cli); }
    else { r.conv += d; if (r.nomesConv.indexOf(c.cli) < 0) r.nomesConv.push(c.cli); }
  });
  return r;
}

/* ⚠️ A TABELA SEGUE O EXERCÍCIO ESCOLHIDO (Fábio, 01/12/2026: "ao selecionar o
   ano de 2027 em faturamento, ele mostrar os dados do cubo. Apostas de
   Conversões, Marcar Apostas, composição do outlook premissado, já com dados
   de 2027"). Entre 16/10 e 01/12 ela mostrava os dois anos lado a lado, porque
   o seletor recortava só a cascata e esta seção não tinha outro jeito de
   mostrar 2027. Com a aba inteira seguindo o seletor, um ano por vez é o que
   faz esta tabela falar do mesmo exercício que os cartões e a cascata acima.
   ⚠️ Aposta que não tem valor no ano escolhido não entra nas linhas — e a nota
   diz quantas ficaram de fora, para o total não brigar com a contagem de
   marcadas (regra 4). */
function tabelaConv(ano){
  const CONV_ANOS = [ano];
  const multi = false;
  const temNoAno = c => { const v = convDoAno(c, ano); return Math.abs(v[0]) > 0.0000005 || Math.abs(v[1]) > 0.0000005; };
  const foraDoAno = APOSTAS.filter(c => !temNoAno(c));
  const APOSTAS_ANO = APOSTAS.filter(temNoAno);
  const A_ = (typeof FAT_ANOS !== 'undefined' && FAT_ANOS[ano]) || FAT;
  const temAss = A_.assump && A_.assump.v > 0.0005;
  /* ⚠️ A COLUNA TIPO SÓ EXISTE COM MAIS DE UM TIPO. Numa semana sem renovação,
     uma coluna inteira repetindo "Conversão" é ruído — e o subtotal por tipo
     diria o mesmo que o total. */
  const tiposAno = APOSTA_TIPOS.filter(t => APOSTAS_ANO.some(c => (c.tipo || 'Conversão') === t));
  const porTipo = tiposAno.length > 1;
  const nCols = 3 + (porTipo ? 1 : 0) + CONV_ANOS.length * 3;
  /* a ordem dentro de cada tipo é a do incremento DO EXERCÍCIO MOSTRADO */
  const inc = c => { const v = convDoAno(c, ano); return v[1] - v[0]; };
  const doTipo = t => APOSTAS_ANO.filter(c => (c.tipo || 'Conversão') === t)
    .sort((a,b) => inc(b) - inc(a));
  const soma = (lista, ano, i) => lista.reduce((s,c) => s + convDoAno(c, ano)[i], 0);
  const trio = (y, o) => {
    const d = o - y;
    return '<td>'+mi2(y)+'</td><td>'+mi2(o)+'</td>'+
      '<td class="'+(d > 0.0005 ? 'diff-pos' : '')+'">'+
      (d > 0.0005 ? smi2(d) : '—')+'</td>';
  };
  const linha = c => '<tr><td>'+esc(c.cli)+'</td>'+
    '<td style="text-align:left">'+esc(c.proj)+'</td>'+
    (porTipo ? '<td><span class="ap-t ap-'+
      (/renov/i.test(c.tipo || '') ? 'r' : 'c')+'">'+esc(c.tipo || 'Conversão')+
      '</span></td>' : '')+
    '<td>'+pctf(c.prob*100)+'</td>'+
    CONV_ANOS.map(a => trio(convDoAno(c, a)[0], convDoAno(c, a)[1])).join('')+'</tr>';
  /* subtotal de um tipo — e o rótulo diz de que tipo é, senão três linhas de
     total em sequência não se distinguem */
  const subtotal = (t, lista, i) => '<tr class="subrow'+(i ? '' : ' ini')+
    '"><td colspan="'+(porTipo ? 3 : 2)+'" style="text-align:left">'+esc(t)+' · '+
    lista.length+(lista.length === 1 ? ' linha' : ' linhas')+'</td><td>—</td>'+
    CONV_ANOS.map(a => trio(soma(lista, a, 0), soma(lista, a, 1))).join('')+'</tr>';
  /* ⚠️ OS SUBTOTAIS VÃO TODOS NO FECHO, logo antes do total (Fábio, 16/10/2026).
     Antes cada um vinha colado ao seu grupo, e aí "Conversão" ficava no meio da
     tabela, longe do único número com que ele se compara. Juntos, as três
     últimas linhas FECHAM UMA CONTA à vista — conversão + renovação = total —,
     que é o que a regra 4 pede de três números em sequência.
     ⚠️ A ordem dos grupos de linhas continua a mesma, e o que diz de que tipo é
     cada linha é a pastilha da coluna Tipo; sem ela, tirar o subtotal do meio
     apagaria a separação entre os dois blocos. */
  const grupos = tiposAno.map(t => ({t: t, lista: doTipo(t)}));
  const corpo = grupos.map(g => g.lista.map(linha).join('')).join('') +
    (porTipo ? grupos.map((g, i) => subtotal(g.t, g.lista, i)).join('') : '');
  /* ⚠️ O TÍTULO É "APOSTAS DE CONVERSÕES" (Fábio, 16/10/2026). O nome antigo era
     "Conversões em andamento", e com as renovações dentro ele passaria a nomear
     metade do conteúdo. */
  /* ⚠️ RECOLHIDA POR PADRÃO (avaliação de UX, 2026-11-13): os três cartões de
     "A aritmética dos dois gaps" já resumem o que esta tabela detalha linha a
     linha. Usa o `FOLDS`/`data-fold` genérico que `ligarAba` já trata — nenhum
     estado novo. O total e o incremento continuam visíveis no botão mesmo
     fechada, porque são baratos de calcular e são a pergunta que o botão
     responde antes de abrir. */
  const chaveConv = 'convApostas';
  const abertoConv = !!FOLDS[chaveConv];
  const tagConv = String(ano);
  const totalConv = soma(APOSTAS_ANO, ano, 1) - soma(APOSTAS_ANO, ano, 0);
  const resumoConv = APOSTAS_ANO.length+(APOSTAS_ANO.length === 1 ? ' aposta' : ' apostas')+
    ' · '+smi2(totalConv)+' de incremento';
  return '<div class="sec-title sp fold"><button class="fold-h" type="button" '+
      'data-fold="'+chaveConv+'" aria-expanded="'+abertoConv+'">'+
      '<span class="chev">▶</span><span>Apostas de conversões</span>'+
      (tagConv ? '<span class="nn-tag" style="color:var(--ink3)">'+tagConv+'</span>' : '')+
      '<span class="dica">'+(abertoConv ? resumoConv : 'clique para abrir')+'</span>'+
    '</button></div>'+
    (!abertoConv ? '' :
    '<div class="card">'+
    '<div class="tblwrap"><table class="wide conv-tbl'+(porTipo ? ' tem-tipo' : '')+'">'+
    /* o primeiro nível do cabeçalho só existe com mais de um exercício */
    (multi ? '<thead><tr class="grp"><th colspan="'+(nCols - CONV_ANOS.length*3)+'"></th>'+
      CONV_ANOS.map(a => '<th colspan="3" class="ga" title="'+esc(
        'Exercício de '+a+(a === FAT_ANO_META
          ? ' — é o do Target da planilha.'
          : '. A planilha não traz Target deste ano.'))+'">'+a+'</th>').join('')+
      '</tr><tr>' : '<thead><tr>')+
      '<th>Cliente</th><th style="text-align:left">Projeto</th>'+
      (porTipo ? '<th title="'+esc('Como a planilha classifica a linha na coluna '+
        'TIPO: conversão é oportunidade que se espera fechar, renovação é '+
        'contrato existente que se espera renovar. As duas já estão nas faixas '+
        'de probabilidade do gráfico acima.')+'">Tipo</th>' : '')+
      '<th>Prob.</th>'+
      CONV_ANOS.map(() => '<th>YtD</th><th>Premissado</th><th>Incremento</th>').join('')+
    '</tr></thead><tbody>'+
    corpo+
    '<tr class="sumrow"><td colspan="'+(porTipo ? 3 : 2)+'" style="text-align:left">'+
      'Total · '+APOSTAS_ANO.length+(APOSTAS_ANO.length === 1 ? ' aposta' : ' apostas')+
      '</td><td>—</td>'+
      CONV_ANOS.map(a => trio(soma(APOSTAS_ANO, a, 0), soma(APOSTAS_ANO, a, 1))).join('')+'</tr>'+
    '</tbody></table></div>'+
    /* ⚠️ A NOTA SÓ SAI PORQUE HÁ O QUE DIZER: o incremento total destas linhas é
       EXATAMENTE a distância entre o contratado e o premissado do exercício — o
       gerador trava se deixar de ser. Com assumptions no ano, a distância tem
       DUAS parcelas, e a nota diz qual é a outra. */
    '<p class="card-note" style="margin:10px 0 0">O incremento destas linhas é toda '+
      'a distância entre o contratado e o premissado de '+ano+
      (temAss ? ', fora os assumptions ('+mi(A_.assump.v)+')' : '')+'.'+
      (foraDoAno.length ? ' '+foraDoAno.length+(foraDoAno.length === 1 ? ' aposta marcada não tem' : ' apostas marcadas não têm')+
        ' valor em '+ano+' e não aparece'+(foraDoAno.length === 1 ? '' : 'm')+' aqui: '+
        foraDoAno.map(c => esc(c.cli)).join(', ')+'.' : '')+'</p>'+
    '</div>');
}

/* ═══ Marcar apostas (01/12/2026) ═══════════════════════════════════════════
   Desde que o faturamento sai do cubo as_SalesCube, a base deixou de dizer
   quais oportunidades são aposta de CONVERSÃO ou de RENOVAÇÃO — a coluna M da
   planilha fazia isso. Quem diz agora é esta tabela: oportunidade marcada entra
   no OUTLOOK PREMISSADO pelo valor SEM ponderação; a não marcada, pelo
   ponderado. O gerador (`gen_fat_cubo.py`) lê `dados/apostas.json`.

   ⚠️ GRAVA NO SERVIÇO `api/apostas` DO SERVIDOR DO PAINEL (servidor/apostas_api.js),
   e só é editável quando ele responde — no painel publicado. Aberto do disco
   (ou em qualquer lugar sem o serviço), a tabela é de leitura: botão que não
   grava ensinaria a não confiar nos que gravam.
   ⚠️ SEM SENHA, por decisão do Fábio, até a API nova com login Demo entrar
   em produção. Toda mudança vai para o log do serviço, com IP e o nome digitado.
   ⚠️ O RECÁLCULO É O DO `fat.js` (aplicarMarcasDoServidor), que roda no
   carregamento: salvar recarrega a página, e ela já nasce com o premissado novo. */
const APOSTAS_EDITAVEL = typeof APOSTAS_SERVIDOR !== 'undefined' && !!APOSTAS_SERVIDOR;
const MARCA = {};
if (typeof OPORTUNIDADES !== 'undefined') OPORTUNIDADES.forEach(o => { MARCA[o.id] = o.marca; });
/* o nome de quem marca fica no navegador de quem marcou — conveniência, não
   identidade: sem login, o que identifica de verdade é o IP no log do serviço */
const lerPor = () => { try { return localStorage.getItem('mkPor') || ''; } catch (e) { return ''; } };
const MARCA_ROT = { conversao: 'Conversão', renovacao: 'Renovação' };

function blocoMarcarApostas(){
  if (typeof OPORTUNIDADES === 'undefined') return '';
  const chave = 'marcarApostas';
  const aberto = !!FOLDS[chave];
  /* ⚠️ A MARCA VALE PARA TODOS OS EXERCÍCIOS — é a oportunidade que é aposta,
     não o ano —, por isso a tabela mostra os dois. O escolhido no seletor vem
     PRIMEIRO, que é o que "Marcar apostas com dados de 2027" pede sem esconder
     o efeito da marca no outro ano. */
  const anos = Object.keys((OPORTUNIDADES[0] || {}).anos || {}).map(Number)
    .sort((a, b) => ((b === FAT_ANO) - (a === FAT_ANO)) || a - b);
  const mudadas = OPORTUNIDADES.filter(o => (MARCA[o.id] || null) !== (o.marca || null));
  const nMarc = OPORTUNIDADES.filter(o => MARCA[o.id]).length;
  /* a prévia do premissado com as marcas da tela, por exercício */
  const previa = a => {
    const base = FAT_ANOS[a] || {};
    const agora = OPORTUNIDADES.reduce((s, o) => s + (o.marca ? o.anos[a][1] - o.anos[a][0] : 0), 0);
    const depois = OPORTUNIDADES.reduce((s, o) => s + (MARCA[o.id] ? o.anos[a][1] - o.anos[a][0] : 0), 0);
    return { atual: base.outlook, novo: base.outlook - agora + depois };
  };
  const celMarca = o => {
    const m = MARCA[o.id] || null;
    if (!APOSTAS_EDITAVEL)
      return m ? '<span class="ap-t ap-'+(m === 'renovacao' ? 'r' : 'c')+'">'+MARCA_ROT[m]+'</span>' : '—';
    const b = (t, cls, rot) => '<button type="button" class="mk-b '+cls+(m === t ? ' on' : '')+
      '" data-marca-id="'+esc(o.id)+'" data-marca-tipo="'+(t || '')+'">'+rot+'</button>';
    return '<span class="mk-g">'+b(null, 'mk-n', 'não')+b('conversao', 'mk-c', 'conversão')+
      b('renovacao', 'mk-r', 'renovação')+'</span>';
  };
  const linhas = OPORTUNIDADES.slice()
    .sort((a, b) => (!!MARCA[b.id] - !!MARCA[a.id]) ||
      (((b.anos[FAT_ANO] || [0, 0])[1]) - ((a.anos[FAT_ANO] || [0, 0])[1])) ||
      a.cli.localeCompare(b.cli) || a.proj.localeCompare(b.proj))
    .map(o => '<tr'+(mudadas.indexOf(o) >= 0 ? ' class="mk-mudou"' : '')+'>'+
      '<td>'+esc(o.cli)+'</td><td title="'+esc(o.id)+'">'+esc(o.proj)+'</td>'+
      '<td>'+esc(o.fase || '')+'</td><td>'+pctf(o.prob*100)+'</td>'+
      anos.map(a => '<td>'+mi2(o.anos[a][0])+'</td><td>'+mi2(o.anos[a][1])+'</td>').join('')+
      '<td>'+celMarca(o)+'</td></tr>').join('');
  const orfas = (typeof APOSTAS_ORFAS !== 'undefined' ? APOSTAS_ORFAS : []);
  const ult = APOSTAS_EDITAVEL && APOSTAS_SERVIDOR.atualizado_em
    ? ' · última alteração '+new Date(APOSTAS_SERVIDOR.atualizado_em).toLocaleString('pt-BR',
        { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })+
      (APOSTAS_SERVIDOR.atualizado_por ? ' por '+APOSTAS_SERVIDOR.atualizado_por : '')
    : '';
  const resumo = nMarc+(nMarc === 1 ? ' marcada' : ' marcadas')+' de '+OPORTUNIDADES.length+' oportunidades'+
    (mudadas.length ? ' · '+mudadas.length+' alteração(ões) não salva(s)' : ult);
  return '<div class="sec-title sp fold"><button class="fold-h" type="button" '+
      'data-fold="'+chave+'" aria-expanded="'+aberto+'">'+
      '<span class="chev">▶</span><span>Marcar apostas</span>'+
      '<span class="nn-tag" style="color:var(--ink3)">'+(APOSTAS_EDITAVEL ? 'edição' : 'só leitura')+'</span>'+
      '<span class="dica">'+(aberto ? resumo : 'clique para abrir')+'</span>'+
    '</button></div>'+
    (!aberto ? '' :
    '<div class="card">'+
    '<p class="card-note" style="margin:0 0 10px">Oportunidade marcada como conversão ou '+
      'renovação entra no outlook premissado <b>sem ponderação</b>; as demais, pelo valor '+
      'ponderado.'+(APOSTAS_EDITAVEL ? '' : ' A marcação é feita no painel publicado na rede.')+'</p>'+
    (orfas.length ? '<p class="card-note" style="margin:0 0 10px;color:var(--risk)">'+
      'Marcadas que não entram na conta: '+orfas.map(x => esc(x.cli+' · '+x.proj+' ('+x.motivo+')')).join('; ')+
      '.</p>' : '')+
    '<div class="tblwrap"><table class="wide conv-tbl mk-tbl"><thead>'+
      '<tr class="grp"><th colspan="4"></th>'+anos.map(a => '<th colspan="2" class="ga">'+a+'</th>').join('')+'<th></th></tr>'+
      '<tr><th>Cliente</th><th style="text-align:left">Oportunidade</th><th>Fase</th><th>Prob.</th>'+
      anos.map(() => '<th title="'+esc('Valor ponderado pela probabilidade — o que entra no premissado se a oportunidade NÃO for aposta.')+
        '">Ponderado</th><th title="'+esc('Valor cheio, sem ponderação — o que entra no premissado se ela for marcada como aposta.')+
        '">Sem ponderação</th>').join('')+
      '<th>Aposta</th></tr></thead><tbody>'+linhas+'</tbody></table></div>'+
    (APOSTAS_EDITAVEL ? '<div class="mk-barra">'+
      '<button type="button" class="mk-salvar" data-apostas-salvar'+(mudadas.length ? '' : ' disabled')+'>'+
        'Salvar e recalcular</button>'+
      '<input type="text" id="mkPor" class="mk-por" maxlength="60" placeholder="seu nome (opcional)" '+
        'value="'+esc(lerPor())+'" title="'+esc('Vai para o registro de alterações, junto com a data e o IP.')+'">'+
      '<span class="card-note" id="mkStatus">'+(mudadas.length
        ? anos.map(a => { const p = previa(a);
            return 'premissado '+a+': '+mi(p.atual)+' → '+mi(p.novo); }).join(' · ')
        : 'sem alterações')+'</span></div>' : '')+
    '</div>');
}

/* ═══ Bridge de faturamento — os últimos cinco anos (01/12/2026) ═════════════
   Pedido do Fábio: "depois de Composição do outlook premissado, um gráfico de
   linha com uma bridge de faturamento dos últimos 5 anos". A linha é o total de
   cada ano; a ponte é o que mudou de um para o outro — a variação em cada trecho
   e, embaixo, os clientes que mais a moveram.

   ⚠️ OS ANOS FECHADOS SAEM DO `FAT_HIST` E O CORRENTE SAI DO `FAT`. O corrente é o
   PREMISSADO (o ano não fechou), e lê-lo do FAT é o que faz a bridge acompanhar,
   na hora, uma aposta marcada na tabela acima — ler de outro lugar daria dois
   números para o mesmo ano.

   ⚠️ AS PARCELAS FECHAM COM O TOTAL: cada passagem lista os clientes que mais
   subiram e mais caíram e junta o resto em "demais clientes", de modo que a
   soma da coluna é a variação impressa no gráfico (regra 4).

   ⚠️ O PLANEJAMENTO ESTRATÉGICO TEM OUTRO REALIZADO para 2022–2025 (a planilha
   do plano, não o cubo): X · X · X · X contra X ·
   X · X · X do cubo. A bridge usa o cubo, que é a fonte desta
   aba, e o hint de cada ano diz o valor do PE e a diferença — nunca um dos dois
   calado. */
/* ⚠️ OS ANOS QUE AINDA NÃO FECHARAM SAEM DO `FAT_ANOS` (01/12/2026: "na bridge
   de faturamento já pode aparecer 2027 como projeção"). O corrente é o
   PREMISSADO; o seguinte é a PROJEÇÃO — o premissado dele, que já inclui os
   assumptions e as apostas. Os dois vêm do mesmo bloco que a aba desenha quando
   o seletor está naquele ano, então não há como a bridge e a cascata
   discordarem sobre o mesmo exercício. */
const fatAbertos = () => (typeof FAT_ANOS === 'undefined' ? [FAT_ANO_META]
  : Object.keys(FAT_ANOS).map(Number).filter(a => a >= FAT_ANO_META && FAT_ANOS[a].clientes)
      .sort((a, b) => a - b));
const rotAberto = a => a === FAT_ANO_META ? 'premissado' : 'projeção';
function blocoBridgeFat(){
  if (typeof FAT_HIST === 'undefined' || !FAT_HIST.anos || !FAT_HIST.anos.length) return '';
  const anos = FAT_HIST.anos.concat(fatAbertos());
  const corrente = a => a >= FAT_ANO_META;
  const blocoDe = a => (typeof FAT_ANOS !== 'undefined' && FAT_ANOS[a]) || FAT;
  const tot = a => corrente(a) ? blocoDe(a).outlook : FAT_HIST.total[a];
  const cliAno = (n, a) => corrente(a)
    ? ((blocoDe(a).clientes.find(c => c.n === n) || {}).o || 0)
    : ((FAT_HIST.cli[n] || {})[a] || 0);
  const nomes = [...new Set(Object.keys(FAT_HIST.cli)
    .concat(...fatAbertos().map(a => blocoDe(a).clientes.map(c => c.n))))];
  const peReal = a => {
    if (typeof PE === 'undefined' || !PE.anos || !PE.series || !PE.series.total) return null;
    const i = PE.anos.indexOf(a);
    return i >= 0 && (PE.natureza || {})[a] === 'real' ? PE.series.total[i] : null;
  };
  const vals = anos.map(tot);

  /* ── a linha ─────────────────────────────────────────────────────────── */
  const W = 960, H = 300, L = 56, R = 20, T = 44, B = 46, FOLGA = 48;
  const passo = 20;
  const yMax = Math.ceil(Math.max(...vals) * 1.08 / passo) * passo;
  const yMin = Math.max(0, Math.floor(Math.min(...vals) * 0.8 / passo) * passo);
  /* a FOLGA afasta o primeiro e o último ponto das bordas: colado no eixo, o
     rótulo do primeiro ano cobria a escala e o "premissado" do último saía cortado */
  const x = i => L + FOLGA + i * (W - L - R - 2 * FOLGA) / (anos.length - 1);
  const y = v => T + (yMax - v) / (yMax - yMin) * (H - T - B);
  const halo = 'paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round';
  let g = '';
  for (let v = yMin; v <= yMax + 1e-9; v += passo) {
    g += '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#E6E6E6" stroke-width="1"/>'+
      '<text x="'+(L-10)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="11" fill="#8E8E88">'+nf0.format(v)+'</text>';
  }
  g += '<text x="'+(L-10)+'" y="'+(T-18)+'" text-anchor="end" font-size="11" fill="#8E8E88">R$ mi</text>';
  /* os trechos: realizado contínuo em verde; o que chega no ano corrente
     tracejado em laranja, porque o ponto de chegada ainda é premissa */
  for (let i = 0; i < anos.length - 1; i++) {
    const fim = corrente(anos[i + 1]);
    g += '<line x1="'+x(i)+'" y1="'+y(vals[i])+'" x2="'+x(i+1)+'" y2="'+y(vals[i+1])+'" stroke="'+
      (fim ? 'var(--s-out)' : 'var(--s-real)')+'" stroke-width="2.5"'+(fim ? ' stroke-dasharray="7 5"' : '')+'/>';
    const d = vals[i + 1] - vals[i], pc = vals[i] ? d / vals[i] * 100 : 0;
    const mx = (x(i) + x(i + 1)) / 2, my = (y(vals[i]) + y(vals[i + 1])) / 2;
    const cor = d >= 0 ? 'var(--ok)' : 'var(--risk)';
    g += '<text x="'+mx+'" y="'+(my + 22)+'" text-anchor="middle" font-size="12.5" font-weight="700" fill="'+cor+'" style="'+halo+'">'+
      (sgn(d) + nf1.format(Math.abs(d)))+' mi</text>'+
      '<text x="'+mx+'" y="'+(my + 37)+'" text-anchor="middle" font-size="11" fill="'+cor+'" style="'+halo+'">'+
      '('+spctf(pc)+')</text>';
  }
  anos.forEach((a, i) => {
    const c = corrente(a), pe = peReal(a);
    const ass = c ? ((blocoDe(a).assump || {}).v || 0) : 0;
    const dica = a+': '+mi2(vals[i])+(c
        ? ' — '+rotAberto(a)+' (contratado + apostas'+(ass > 0.0005 ? ' + assumptions '+mi2(ass) : '')+'), o ano ainda não fechou.'
        : ' — realizado.')+
      (pe != null ? '\nNo Planejamento Estratégico: '+mi2(pe)+' (diferença de '+smi2(vals[i] - pe)+').' : '')+
      '\nNa base: cubo as_SalesCube.';
    g += '<g><title>'+esc(dica)+'</title>'+
      '<circle cx="'+x(i)+'" cy="'+y(vals[i])+'" r="6" fill="'+(c ? '#fff' : 'var(--s-real)')+'" stroke="'+
        (c ? 'var(--s-out)' : '#fff')+'" stroke-width="'+(c ? 2.5 : 2)+'"/>'+
      '<text x="'+x(i)+'" y="'+(y(vals[i]) - 13)+'" text-anchor="middle" font-size="13" font-weight="700" fill="#2a2a2a" style="'+halo+'">'+
        nf1.format(vals[i])+'</text>'+
      '<text x="'+x(i)+'" y="'+(H - B + 22)+'" text-anchor="middle" font-size="12" font-weight="600" fill="#4a4a4a">'+a+'</text>'+
      (c ? '<text x="'+x(i)+'" y="'+(H - B + 37)+'" text-anchor="middle" font-size="10.5" fill="var(--s-out)">'+rotAberto(a)+'</text>' : '')+
      '</g>';
  });
  const svg = '<svg class="br-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+
    esc('Faturamento anual de '+anos[0]+' a '+anos[anos.length - 1])+'">'+g+'</svg>';

  /* ── o que moveu cada ano ───────────────────────────────────────────── */
  /* ⚠️ AS SEIS MAIORES VARIAÇÕES, sem cota por sinal. Três altas + três quedas
     falhava no ano que só sobe: em 2022→2023 o "demais clientes" somava +X,
     mais que a Litware e a Coho listadas — o resto escondia o essencial. */
  const N = 6, CORTE = 0.05;
  const colunas = anos.slice(1).map((a, k) => {
    const ant = anos[k];
    const d = tot(a) - tot(ant);
    const mostrados = nomes.map(n => ({ n, d: cliAno(n, a) - cliAno(n, ant) }))
      .filter(m => Math.abs(m.d) >= CORTE)
      .sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, N)
      .sort((p, q) => q.d - p.d);
    const resto = d - mostrados.reduce((s, m) => s + m.d, 0);
    const lin = m => '<div class="br-l"><span>'+esc(m.n)+'</span><b class="'+(m.d >= 0 ? 'br-up' : 'br-dn')+'">'+
      sgn(m.d)+nf1.format(Math.abs(m.d))+'</b></div>';
    return '<div class="br-col"><div class="br-h">'+ant+' → '+a+(corrente(a) ? ' <span>'+rotAberto(a)+'</span>' : '')+'</div>'+
      mostrados.map(lin).join('')+
      (Math.abs(resto) >= 0.0005 ? '<div class="br-l br-resto"><span>demais clientes</span><b>'+sgn(resto)+nf1.format(Math.abs(resto))+'</b></div>' : '')+
      '<div class="br-l br-tot"><span>variação do ano</span><b class="'+(d >= 0 ? 'br-up' : 'br-dn')+'">'+
        sgn(d)+nf1.format(Math.abs(d))+' mi</b></div></div>';
  }).join('');

  return '<div class="sec-title sp" title="'+esc('Faturamento anual da unidade e o que mudou de um ano para o outro. '+
      'Até '+(FAT_ANO_META - 1)+', realizado; '+FAT_ANO_META+', premissado — contratado mais as apostas marcadas —, '+
      'porque o ano ainda não fechou'+(anos[anos.length - 1] > FAT_ANO_META
        ? '; '+anos.filter(a => a > FAT_ANO_META).join(', ')+', projeção — o premissado do exercício, com os assumptions'
        : '')+'. Na base: cubo as_SalesCube.')+'">'+
      '<span class="odot"></span>Bridge de faturamento'+
      '<span class="nn-tag" style="color:var(--ink3)">'+anos[0]+' a '+anos[anos.length - 1]+' · R$ mi</span></div>'+
    '<div class="card">'+svg+
      '<div class="br-sub">O que moveu cada ano · clientes que mais subiram e mais caíram</div>'+
      '<div class="br-grid">'+colunas+'</div>'+
    '</div>';
}

/* ═══ Composição de fomentos — cinco anos, barras agrupadas (01/12/2026) ══════
   Pedido do Fábio: a composição de fomentos vai para DEPOIS da bridge de
   faturamento, "um gráfico de barras verticais (...) mostrando os fomentos de
   cada ano nos últimos 5 anos", com um modelo de barras AGRUPADAS: em cada ano,
   uma barra por fomento, lado a lado, e a legenda no alto.

   ⚠️ MESMAS FONTES DA BRIDGE: anos fechados do `FAT_HIST.fom`, o corrente do
   `FAT.fomentos` (o premissado, que as apostas refazem na hora). E a COR de
   cada fomento é fixa nos cinco anos — cor que muda de ano para ano faria o
   olho comparar o segmento errado.

   ⚠️ VALOR NEGATIVO NÃO VIRA BARRA. O cubo traz estornos pequenos (o LI em 2022
   e 2024, −X e −X): a barra não é desenhada, mas o valor sai impresso,
   entra no "total" do ano e é dito no hint (regra 4). */
function blocoFomentosAnos(){
  if (typeof FAT_HIST === 'undefined' || !FAT_HIST.fom || !FAT_HIST.anos || !FAT_HIST.anos.length) return '';
  const anos = FAT_HIST.anos.concat(fatAbertos());
  const corrente = a => a >= FAT_ANO_META;
  /* os anos abertos (o corrente, premissado; o seguinte, projeção) saem do
     bloco do próprio exercício — o mesmo que a aba desenha no seletor */
  const atual = {};
  fatAbertos().forEach(a => {
    const B_ = (typeof FAT_ANOS !== 'undefined' && FAT_ANOS[a]) || FAT;
    atual[a] = {};
    (B_.fomentos || []).forEach(f => { atual[a][f.n] = { v: f.v * B_.outlook, ldi: f.ldi }; });
  });
  const valor = (n, a) => corrente(a) ? (((atual[a] || {})[n] || {}).v || 0) : (((FAT_HIST.fom[n] || {}).v || {})[a] || 0);
  const ldiAtual = n => fatAbertos().some(a => ((atual[a] || {})[n] || {}).ldi);
  const ldi = n => (FAT_HIST.fom[n] || {}).ldi != null ? FAT_HIST.fom[n].ldi : ldiAtual(n);
  const nomes = [...new Set(Object.keys(FAT_HIST.fom).concat(...fatAbertos().map(a => Object.keys(atual[a]))))]
    .filter(n => anos.some(a => Math.abs(valor(n, a)) >= 0.0005))
    .sort((p, q) => anos.reduce((s, a) => s + valor(q, a), 0) - anos.reduce((s, a) => s + valor(p, a), 0));
  const cor = {};
  nomes.forEach((n, i) => { cor[n] = colorAt(i); });
  const total = a => nomes.reduce((s, n) => s + valor(n, a), 0);

  /* ⚠️ BARRAS AGRUPADAS, NÃO EMPILHADAS: o Fábio mandou o modelo (uma barra por
     série, lado a lado, em cada período). Empilhadas, os fomentos pequenos
     viravam frestas no topo da barra do SUFRAMA. Lado a lado eles continuam
     baixos — o SUFRAMA é ~10× o segundo —, e por isso cada barra leva o valor. */
  const W = 960, H = 320, L = 56, R = 16, T = 30, B = 58;
  const passo = 20;
  const yMax = Math.ceil(Math.max(...anos.map(a => Math.max(...nomes.map(n => valor(n, a))))) * 1.12 / passo) * passo;
  const slot = (W - L - R) / anos.length;
  const gw = slot * 0.82, bw = gw / nomes.length;
  const x0 = i => L + i * slot + (slot - gw) / 2;
  const y = v => T + (yMax - Math.max(v, 0)) / yMax * (H - T - B);
  const halo = 'paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round';
  let g = '';
  for (let v = 0; v <= yMax + 1e-9; v += passo * 2) {
    g += '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#E6E6E6" stroke-width="1"/>'+
      '<text x="'+(L-10)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="11" fill="#8E8E88">'+nf0.format(v)+'</text>';
  }
  g += '<text x="'+(L-10)+'" y="'+(T-12)+'" text-anchor="end" font-size="11" fill="#8E8E88">R$ mi</text>';

  anos.forEach((a, i) => {
    const tot = total(a);
    const negativos = nomes.filter(n => valor(n, a) < -0.0005);
    const foraLdi = nomes.filter(n => !ldi(n)).reduce((s, n) => s + valor(n, a), 0);
    nomes.forEach((n, k) => {
      const v = valor(n, a);
      const bx = x0(i) + k * bw, cx = bx + bw / 2;
      if (v > 0)
        g += '<rect x="'+(bx + 1)+'" y="'+y(v)+'" width="'+Math.max(bw - 2, 1)+'" height="'+Math.max(y(0) - y(v), 0.5)+
          '" fill="'+cor[n]+'"'+(corrente(a) ? ' fill-opacity=".72" stroke="'+cor[n]+'" stroke-dasharray="4 3"' : '')+'>'+
          '<title>'+esc(a+(corrente(a) ? ' ('+rotAberto(a)+')' : '')+' · '+n+': '+mi2(v)+' ('+pctf(tot ? v / tot * 100 : 0)+
            ' do ano) — '+(ldi(n) ? 'Lei de Informática' : 'fora da Lei de Informática'))+'</title></rect>';
      if (Math.abs(v) >= 0.05)
        g += '<text x="'+cx+'" y="'+(y(v) - 5)+'" text-anchor="middle" font-size="10" font-weight="600" fill="#4a4a4a" style="'+halo+'" pointer-events="none">'+
          (v < 0 ? '−' : '')+nf1.format(Math.abs(v))+'</text>';
    });
    const dica = a+(corrente(a) ? ' ('+rotAberto(a)+', o ano não fechou'+
        (a > FAT_ANO_META ? '; inclui os assumptions' : '')+')' : '')+': '+mi2(tot)+
      '\nFora da Lei de Informática: '+mi2(foraLdi)+' ('+pctf(tot ? foraLdi / tot * 100 : 0)+').'+
      (negativos.length ? '\nEstorno (barra não desenhada, dentro do total): '+
        negativos.map(n => n+' '+smi2(valor(n, a))).join(', ')+'.' : '');
    const cxg = x0(i) + gw / 2;
    g += '<g><title>'+esc(dica)+'</title>'+
      '<text x="'+cxg+'" y="'+(H - B + 20)+'" text-anchor="middle" font-size="12" font-weight="600" fill="#4a4a4a">'+a+
        (corrente(a) ? ' <tspan fill="var(--s-out)" font-size="10.5">'+rotAberto(a)+'</tspan>' : '')+'</text>'+
      '<text x="'+cxg+'" y="'+(H - B + 36)+'" text-anchor="middle" font-size="11" fill="#8E8E88">total '+nf1.format(tot)+'</text>'+
      '</g>';
  });

  const legenda = '<div class="fo-leg">'+nomes.map(n =>
    '<span><i style="background:'+cor[n]+'"></i>'+esc(n)+
    '<small>'+(ldi(n) ? 'LdI' : 'fora da LdI')+'</small></span>').join('')+'</div>';
  return '<div class="sec-title sp" title="'+esc('Quanto do faturamento de cada ano veio de cada fomento, e quanto o '+
      'total mudou de um ano para o outro. Até '+(FAT_ANO_META - 1)+', realizado; '+FAT_ANO_META+', premissado'+
      (anos[anos.length - 1] > FAT_ANO_META ? '; '+anos.filter(a => a > FAT_ANO_META).join(', ')+', projeção (com os assumptions)' : '')+'. '+
      'Nomes de fomento e o sinal de Lei de Informática vêm do próprio cubo. Na base: cubo as_SalesCube.')+'">'+
      '<span class="odot"></span>Composição de fomentos'+
      '<span class="nn-tag" style="color:var(--ink3)">'+anos[0]+' a '+anos[anos.length - 1]+' · R$ mi</span></div>'+
    '<div class="card">'+legenda+'<svg class="br-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+
      esc('Faturamento por fomento, de '+anos[0]+' a '+anos[anos.length - 1])+'">'+g+'</svg></div>';
}

function tabelaConversoes(){
  const ord = CONVERSOES.slice().sort((a,b) => (b.o-b.y)-(a.o-a.y));
  return '<div class="card">'+
    '<div class="tblwrap"><table class="narrow">'+
    '<thead><tr><th style="text-align:left">Cliente / projeto</th>'+
    '<th style="width:74px">Prob.</th><th style="width:108px">Incremento</th></tr></thead><tbody>'+
    ord.map(c => {
      const d = c.o - c.y;
      return '<tr><td style="text-align:left">'+esc(c.cli)+
        '<small>'+esc(c.proj)+'</small></td>'+
        '<td>'+pctf(c.prob*100)+'</td>'+
        '<td class="'+(d > 0.0005 ? 'diff-pos' : '')+'">'+(d > 0.0005 ? smi2(d) : '—')+'</td></tr>';
    }).join('')+
    '<tr class="sumrow"><td style="text-align:left">Total</td><td>'+ord.length+'</td>'+
    '<td class="diff-pos">'+smi2(CONV_TOTAL)+'</td></tr>'+
    '</tbody></table></div>'+
  '</div>';
}

/* `A` é o exercício escolhido no seletor (01/12/2026); sem ele, o da meta */
function fatSlices(key, A){
  const B_ = A || FAT;
  const corte = B_.corteOutros;
  const grandes = B_.clientes.filter(c => c[key] >= corte).slice().sort((a,b) => b[key] - a[key]);
  const pequenos = B_.clientes.filter(c => c[key] < corte && Math.abs(c[key]) > 0.0000005);
  const slices = grandes.map(c => ({ n:c.n, v:c[key], c:corCli(c.n) }));
  if (pequenos.length){
    slices.push({ n:'Outros', v:pequenos.reduce((s,c) => s+c[key], 0), c:COR_OUTROS,
      sub: pequenos.map(c => c.n === 'OUTROS' ? 'outros clientes' : c.n).join(' + ') });
  }
  return slices;
}

/* ═══ Clientes: o antes e o depois das premissas ═══════════════════════════
   Uma tabela só no lugar das duas legendas de pizza. `Contratado` é o outlook
   sem depender de nova assinatura; `premissado` é o mesmo outlook com as
   conversões; a coluna do meio é o que falta converter. O quadradinho de cor
   repete a fatia da pizza — quem não tem fatia própria (abaixo do corte) fica
   com o cinza de "Outros", e é assim que a tabela também serve de legenda. */
/* ⚠️ COM ASSUMPTIONS NO ANO, UMA COLUNA A MAIS (01/12/2026). Premissado =
   contratado + a converter (as apostas) + assumptions; sem a coluna, a
   diferença entre contratado e premissado da Northwind em 2027 (X mi) sairia
   inteira como "a converter", que é o que as apostas fazem — e não é. */
function tabelaClientes(cli, somaY, somaO, corte){
  corte = corte == null ? FAT.corteOutros : corte;
  const ass = c => c.a || 0;
  const temAss = cli.some(c => ass(c) > 0.0005);
  const somaA = cli.reduce((s, c) => s + ass(c), 0);
  /* clientes zerados nas duas colunas viravam sete linhas de "R$ X" no meio da
     tabela; ficam citados na nota do card, fora dela */
  const vivos = cli.filter(c => Math.abs(c.y) > 0.0000005 || Math.abs(c.o) > 0.0000005);
  const ord = vivos.slice().sort((a,b) => b.o - a.o || b.y - a.y);
  const cor = c => (c.o >= corte ? corCli(c.n) : COR_OUTROS);
  return '<div class="tblwrap"><table class="narrow"><thead><tr>'+
    '<th style="text-align:left">Cliente</th><th>Contratado</th>'+
    '<th>A converter</th>'+
    (temAss ? '<th title="'+esc('Assumptions do cubo (operação DESAFIO): receita que a unidade assume '+
      'para o exercício sem ainda ter a oportunidade aberta. Entram no premissado pelo valor cheio.')+'">Assumptions</th>' : '')+
    '<th>Premissado</th><th>% do premissado</th></tr></thead><tbody>'+
    ord.map(c => {
      const d = c.o - c.y - ass(c);
      return '<tr><td style="text-align:left"><span class="plkey" style="background:'+cor(c)+
        ';display:inline-block;margin-right:7px;vertical-align:middle"></span>'+esc(c.n)+'</td>'+
        '<td>'+tbv(c.y)+'</td>'+
        '<td class="'+(d > 0.001 ? 'diff-pos' : '')+'">'+(d > 0.001 ? tbd(d) : '—')+'</td>'+
        (temAss ? '<td>'+(ass(c) > 0.0005 ? tbv(ass(c)) : '—')+'</td>' : '')+
        '<td>'+tbv(c.o)+'</td>'+
        '<td>'+pctf(c.o/somaO*100)+'</td></tr>';
    }).join('')+
    '<tr class="sumrow"><td style="text-align:left">Total</td><td>'+tbv(somaY)+'</td>'+
    '<td class="diff-pos">'+tbd(somaO-somaY-somaA)+'</td>'+
    (temAss ? '<td>'+tbv(somaA)+'</td>' : '')+
    '<td>'+tbv(somaO)+'</td><td>100,0%</td></tr>'+
    '</tbody></table></div>';
}

/* ═══ Funil de vendas ═══════════════════════════════════════════════════════
   Cinco faixas, da prospecção ao projeto assinado. Desenho pedido pelo Fábio
   (24/09/2026), com a forma da referência e a identidade do painel.

   ⚠️ ELE MISTURA DUAS BASES, DE PROPÓSITO — e isso precisa estar escrito na
   tela. As quatro faixas de cima são frentes COMERCIAIS do board do Jira; a de
   baixo são linhas da planilha MANAUS PROJETOS OPORTUNIDADES. As de cima não
   têm coluna K e portanto NÃO entram na receita projetada: somar a coluna da
   direita daria 210, que não significa nada. A referência da Demo se
   comporta igual.

   ⚠️ A RECEITA PROJETADA não é a soma das faixas: é o somatório da coluna K de
   todas as linhas da aba datada, que o gerador já guarda em `FAT.ytdytg`, com a
   contagem correspondente em `FAT.nLinhas` (decidido pelo Fábio, 24/09/2026 —
   "só a planilha, coerente com os R$ X"). Não recalcule nenhum dos dois.

   ⚠️ Prospects e Lead são DOIS estágios do board, não um. O `wf` do
   `nn_data.json` junta os dois em `lead` para a aba de Novos Negócios; aqui a
   leitura é por estágio, em `NN.estagios`, achado pelo RÓTULO (regra 1). Hoje
   Prospecção tem 13 frentes e Lead está zerado — faixa zerada mantém o lugar,
   que é o que diz que ela existe e está vazia. */
/* ⚠️ CADA FAIXA DIZ O QUE ELA É (Fábio, 15/10/2026). "Oportunidade Criada" e
   "Proposta Enviada" são etapas de um processo comercial que nem todo leitor do
   painel acompanha, e o nome sozinho não as separa. A descrição é do PASSO, não
   da coluna de onde o número sai. */
const FV_FAIXAS = [
  { rot:'Prospects',           st:'Prospecção',
    d:'Possíveis clientes mapeados, antes de qualquer conversa formal.' },
  { rot:'Lead',                st:'Lead',
    d:'Contato feito e interesse demonstrado — ainda sem escopo definido.' },
  { rot:'Oportunidade Criada', st:'Análise Técnica',
    d:'A demanda virou um escopo concreto e está sendo avaliada tecnicamente '+
      'para virar proposta.' },
  { rot:'Proposta Enviada',    st:'Oportunidade',
    d:'Proposta formal entregue ao cliente, aguardando decisão dele.' }
];
/* contraste do texto pela luminância da própria cor — as faixas de cima são
   claras e texto branco nelas não se lê. Nome próprio para não colidir com o
   `claro()` local do funil da aba de Novos Negócios. */
function fvClaro(hex){
  const h = String(hex).replace('#','');
  return (0.299*parseInt(h.slice(0,2),16) + 0.587*parseInt(h.slice(2,4),16)
        + 0.114*parseInt(h.slice(4,6),16)) > 150;
}
/* ═══ O EXERCÍCIO ESCOLHIDO NA ABA FATURAMENTO (Fábio, 13/10/2026) ═══════════
   A planilha traz dois anos lado a lado — `YtD 2026`/`Outlook 2026` e
   `YtD 2027`/`Outlook 2027` —, e o painel só mostrava o primeiro. O botão ao
   lado do título da seção troca entre eles.

   ⚠️ A LISTA DE ANOS SAI DO `fat.js`, nunca escrita aqui. Ano que a planilha
   ganhar aparece sozinho; ano que ela perder some, em vez de virar um botão que
   abre uma tela vazia. Com um ano só, os botões nem são desenhados.

   ⚠️ E O SELETOR RECORTA SÓ ESTA SEÇÃO. A pizza por cliente, as conversões e os
   fomentos continuam no exercício do Target — o gerador nem produz esses blocos
   para os outros anos. Quando o ano escolhido não é o do Target, a seção diz
   isso em voz alta: dois exercícios na mesma tela sem aviso é exatamente o que a
   regra 4 existe para impedir. */
let FAT_ANO = (typeof FAT_ANO_META !== 'undefined') ? FAT_ANO_META : 2026;
const fatAnos = () => Object.keys(typeof FAT_ANOS !== 'undefined' ? FAT_ANOS : {})
  .map(Number).filter(a => a).sort((a, b) => a - b);
const fatDoAno = () => (typeof FAT_ANOS !== 'undefined' && FAT_ANOS[FAT_ANO]) || FAT;
function botoesAno(){
  const anos = fatAnos();
  if (anos.length < 2) return '';
  return '<span class="anos-sel" role="group" aria-label="Exercício">'+anos.map(a =>
    '<button type="button" class="ano-b'+(a === FAT_ANO ? ' on' : '')+'" '+
    'data-fatano="'+a+'" aria-pressed="'+(a === FAT_ANO)+'" title="'+esc(
      'Troca o exercício da aba: cartões, cascata, funil de vendas, apostas, '+
      'marcação e composição do premissado.\n\n'+
      (a === FAT_ANO_META
        ? 'O de '+a+' é o exercício corrente.'
        : a+' sai do cubo, com os assumptions (operação DESAFIO); a meta é a '+
          'receita projetada do próprio cubo.'))+
    '">'+a+'</button>').join('')+'</span>';
}

function funilVendas(A){
  const assV = (A.assump || {}).v || 0, assN = (A.assump || {}).n || 0;
  const semEstagio = [];
  const faixas = FV_FAIXAS.map(f => {
    const e = (NN.estagios || []).find(x => x.k === f.st);
    if (!e) semEstagio.push(f.st);
    return { rot:f.rot, c:NN_COR[f.st] || '#93A9B3', d:f.d,
             q:e ? e.n : null, v:e ? e.v/1e6 : null };
  });
  /* a cor é a do MESMO estágio na aba de Novos Negócios: a frente que está em
     Oportunidade tem de ser laranja nos dois lugares */
  /* ⚠️ AS QUATRO FAIXAS DE CIMA NÃO TÊM ANO: são frentes comerciais do board do
     Jira, que não se reparte por exercício. Quem muda com o seletor são as duas
     de baixo, que saem da planilha — e é por isso que `A` entra como argumento
     em vez de a função ler o `FAT` global. */
  faixas.push({ rot:'Projeto', c:NN_COR['Projeto'],
                d:'Frentes já ganhas, que viraram projeto contratado e entram no '+
                  'faturamento do exercício.',
                q:A.nProjetos, v:A.projetos });

  const n = faixas.length;
  const linha = (e, i) => {
    /* 100% no topo, 54% na base: degrau fixo. A largura é POSIÇÃO NA JORNADA e
       nunca o valor — as receitas vão de 0 a 167 e o proporcional apagaria as
       faixas de cima.
       ⚠️ O estreitamento foi aferido contra o RÓTULO MAIS LONGO, "Oportunidade
       Criada": a 46% na base ele não cabia na faixa e o clip-path o cortava sem
       nada avisar. Rótulo novo mais comprido exige medir de novo. */
    const w1 = 100 - i * (46 / n), w2 = 100 - (i + 1) * (46 / n);
    const dica = (e.d ? e.d + '\n\n' : '') +
      (e.q == null ? 'Estágio não encontrado no board — a faixa está em branco.'
                   : e.q + ' frente' + (e.q === 1 ? '' : 's') +
                     (e.v == null ? '' : ' · ' + mi(e.v)));
    return '<div class="fv-row" title="'+esc(dica)+'">'+
      '<div class="fv-q">'+(e.q == null ? '—' : e.q)+'</div>'+
      '<div class="fv-mid"><div class="fv-tr" style="background:'+e.c+
        ';clip-path:polygon('+((100-w1)/2)+'% 0, '+((100+w1)/2)+'% 0, '+
        ((100+w2)/2)+'% 100%, '+((100-w2)/2)+'% 100%)">'+
        '<span'+(fvClaro(e.c) ? ' class="esc"' : '')+'>'+esc(e.rot)+'</span></div></div>'+
      '<div class="fv-v">'+(e.v == null ? '—' : mi(e.v))+'</div>'+
    '</div>';
  };

  /* ⚠️ A NOTA EXPLICATIVA FOI RETIRADA a pedido do Fábio (25/09/2026). Ela dizia
     de onde vinha cada faixa e por que a coluna da direita não soma o rodapé.
     O que sobrou aqui é só ALARME: nada é impresso quando está tudo em ordem, e
     por isso o parágrafo inteiro some quando não há o que avisar. As duas
     condições continuam valendo a regra 4 — divergência não pode ficar muda. */
  const nSem = A.nSemTipo || 0;
  const avisos =
    (nSem ? '⚠ '+nSem+' linha(s) sem TIPO na coluna B da planilha — ficam fora '+
            'das faixas e da decomposição da receita projetada. ' : '')+
    (semEstagio.length
      ? '⚠ estágio não encontrado no board: '+semEstagio.map(esc).join(' · ')+
        ' — a faixa está em branco.'
      : '');
  return '<div class="card fv-card"><div class="fv">'+
    '<div class="fv-cab"><span>Qtd.</span><span>Funil de vendas</span><span>Receita</span></div>'+
    '<div class="fv-body">'+faixas.map(linha).join('')+'</div>'+
    /* ⚠️ A RECEITA PROJETADA INCLUI OS ASSUMPTIONS, como a do [SG] Vendas e
       Funil (01/12/2026): em 2027 ela é X de projeto + X de oportunidade
       ponderada + X de assumptions = X — e é ESTA a meta de 2027. */
    '<div class="fv-pe" title="'+esc(
      'Toda a receita que a unidade projeta para o exercício: o que já está '+
      'contratado mais o que as oportunidades devem trazer'+
      (assV > 0.0005 ? ', mais os assumptions ('+mi(assV)+', '+assN+' linhas)' : '')+'.\n\n'+
      'Não é a soma da coluna ao lado. As quatro faixas de cima são frentes '+
      'comerciais do board do Jira; só "Projeto" e esta linha saem do cubo — '+
      'somar a coluna daria um número que não significa nada.')+
      '"><span>'+(A.nLinhas + assN)+'</span><span>Receita projetada</span>'+
      '<span>'+mi(A.ytdytg + assV)+'</span></div>'+
    (avisos ? '<p class="fv-nota fv-alerta">'+avisos+'</p>' : '')+
  '</div></div>';
}

function renderFat(){
  /* ⚠️ A ABA INTEIRA SEGUE O EXERCÍCIO ESCOLHIDO desde 01/12/2026 (antes era só
     a cascata). Bloco reduzido de uma versão anterior do gerador — sem
     `clientes` — cai no da meta, que é o que esta aba sempre mostrou. */
  const A0 = fatDoAno();
  const AC = A0.clientes ? A0 : FAT;
  const cli = AC.clientes;
  const somaY = cli.reduce((s,c) => s+c.y, 0), somaO = cli.reduce((s,c) => s+c.o, 0);
  const somaA = cli.reduce((s,c) => s+(c.a || 0), 0);

  /* O waterfall vinha da Visão geral, que saiu do painel (18/09/2026). Ele
     ocupa aqui o lugar dos três scorecards que resumiam meta, outlook e
     premissado: o gráfico diz o mesmo e ainda mostra os dois gaps. */
  /* ── as três faixas de oportunidade, empilhadas sobre o OUTLOOK ─────────────
     Cada faixa parte de onde a anterior terminou, e o número escrito nela é o
     valor DA FAIXA, não o acumulado. O topo da última cai exatamente no OUTLOOK
     PREMISSADO — o gerador trava se não cair (ver gen_fat.py).

     A ordem e os rótulos saem de `FAT.opt`, que o gerador monta a partir da
     coluna 13 (TIPO) e da 7 (PROB) da aba datada. Faixa zerada NÃO é escondida:
     mantém o lugar no eixo e mostra "0" — é o caso do 100%, em que a conversão
     já está inteira dentro do contratado, e do 90-95%, cujas três linhas são
     oportunidades que ainda não entraram no outlook. */
  const OPT_ROT = { '100':'OPORT. (100%)', '90-95':'OPORT. (90-95%)', '0-90':'OPORT. (0-90%)' };
  const OPT_COR = { '100':FUNIL_COR.opt100, '90-95':FUNIL_COR.opt95, '0-90':FUNIL_COR.opt90 };
  /* a base da pilha é PROJETOS (coluna B da planilha), não o YtD total: quem é
     Oportunidade na coluna B saiu da barra OUTLOOK e está nas faixas.
     A faixa empilha o `y` (YtD), e não o `o` (Outlook) — ver o comentário do
     gap, logo abaixo: é isso que separa os dois gaps. */
  /* ⚠️ `A` É O EXERCÍCIO ESCOLHIDO, não o `FAT` global: tudo o que a aba
     desenha sai dele, exceto a bridge e os fomentos, que mostram todos os anos. */
  const A = A0;
  const temMeta = A.meta != null;
  let _pilha = A.projetos;
  const barrasOpt = (A.opt || []).map(f => {
    const de = _pilha; _pilha += f.y;
    return { n:OPT_ROT[f.k] || f.k, from:de, to:_pilha, show:f.y, c:OPT_COR[f.k] || FUNIL_COR.base };
  });
  /* ⚠️ OS ASSUMPTIONS EMPILHAM DEPOIS DAS OPORTUNIDADES, como na cascata do
     [SG] Vendas e Funil: Assump. (KAM), Assump. (nKAM) e LET, pelas colunas
     KAMDesafio e LET do cubo. Só existem onde o cubo os tem (2027); em 2026 a
     lista é vazia e a cascata sai igual à de sempre. */
  const ass = A.assump || { v:0, n:0, partes:[], itens:[] };
  const barrasAss = (ass.partes || []).map(p => {
    const de = _pilha; _pilha += p.v;
    /* ⚠️ SEM toUpperCase NO RÓTULO INTEIRO: "nKAM" virava "NKAM" e perdia o "não" */
    return { n:p.rot.replace(/^Assump\./, 'ASSUMP.').replace(/^Assumptions$/, 'ASSUMPTIONS'),
             from:de, to:_pilha, show:p.v, c:FUNIL_COR[p.k] || FUNIL_COR.ass || '#9A85C9' };
  });
  /* GAP DE FUNIL, pela definição do Fábio (24/09/2026):
         meta − OUTLOOK − opt100 − opt90-95 − opt0-90
     Sai calculado, nunca escrito.

     ⚠️ O QUE FAZ OS DOIS GAPS SEREM DIFERENTES é a faixa empilhar o YtD e não o
     Outlook. Na planilha os dois gaps não vêm de classificações diferentes —
     vêm de COLUNAS DE VALOR diferentes: `GAP Funil` é Target − YtD total (col K)
     e `GAP Premissado` é Target − Outlook total (col N). A diferença entre eles
     é o que as conversões ainda vão somar.
     Empilhando o Outlook, a pilha fecharia no premissado e as barras 6 e 8
     mostrariam o mesmo número. Empilhando o YtD, a pilha fecha no YtD total e o
     gap daqui bate com o da planilha. */
  const gapFunil = temMeta
    ? A.meta - A.projetos - (A.opt || []).reduce((s, f) => s + f.y, 0) - (ass.v || 0) : null;
  /* ⚠️ PREMISSADO ACIMA DA META é o caso normal de 2027, e não defeito: a meta
     desse ano É a receita projetada (contratado ponderado + assumptions), e o
     premissado soma a ela o incremento das apostas. O gap fica negativo, e
     uma barra de gap com altura negativa não existe — ela vira "acima da
     meta", em verde, da meta até o premissado. */
  const acima = temMeta && A.gapPremissado < -0.0005;

  /* ⚠️ SEM TARGET, AS TRÊS BARRAS QUE DEPENDEM DELE NÃO SÃO DESENHADAS — não
     são desenhadas em zero, nem contra uma meta deduzida. A planilha tem UMA
     linha "Target", do exercício de 2026; inventar a de 2027 (repetindo a de
     2026, extrapolando o outlook, o que for) poria na tela um alvo que ninguém
     definiu, ao lado de números reais e com a mesma aparência deles.
     O que sobra — contratado, as três faixas e o premissado — é tudo medido, e
     o rodapé do gráfico diz por que as outras faltam. */
  funnelBars('svgFunil', {
    title: (temMeta ? 'META X ' : '') + 'PROJETOS + OPORTUNIDADES',
    subtitle:'(em milhões de reais)',
    /* sem meta, a régua do gráfico é o maior valor que ele de fato desenha */
    ref: temMeta ? A.meta : Math.max(_pilha, A.outlook),
    fmt: v => (v === 0 ? '0' : nf1.format(v)),
    bars: (temMeta
      ? [{ n:'META',            from:0,           to:A.meta,     show:A.meta,     c:FUNIL_COR.meta }] : [])
      .concat([
      { n:'OUTLOOK',            from:0,           to:A.projetos, show:A.projetos, c:FUNIL_COR.base },
    ], barrasOpt, barrasAss, temMeta
      /* parte do topo da ÚLTIMA FAIXA, que é onde a subtração da fórmula para */
      ? [{ n:'GAP DE FUNIL',    from:_pilha,      to:A.meta,     show:gapFunil,   c:FUNIL_COR.gap  }] : [], [
      { n:'OUTLOOK PREMISSADO', from:0,           to:A.outlook,  show:A.outlook,  c:FUNIL_COR.out  },
    ], temMeta
      ? [acima
          ? { n:'ACIMA DA META',  from:A.meta,      to:A.outlook,  show:-A.gapPremissado, c:FUNIL_COR.acima || '#2E7D32' }
          : { n:'GAP PREMISSADO', from:A.outlook,   to:A.meta,     show:A.gapPremissado, c:FUNIL_COR.gap }] : [])
  });

  /* ⚠️ O `<h2>Faturamento Demo — 2026</h2>` SAIU (Fábio,
     14/10/2026). Ele era, porém, a única coisa na tela que dizia de que
     exercício a aba fala — e com o seletor de ano ligado isso importa: as
     seções de baixo (conversões, composição por cliente, fomentos) NÃO seguem o
     seletor, continuam no ano do Target.
     Por isso o ano passou a aparecer no título dessas seções, e só quando os
     dois divergem: com 2026 escolhido não há o que avisar, e rótulo que repete
     o óbvio ensina a não ler os que importam. */
  /* ⚠️ DESDE 01/12/2026 A ABA INTEIRA SEGUE O SELETOR, então a pastilha do ano
     nas seções de baixo diz o ano MOSTRADO — e só aparece fora do exercício
     corrente, que é quando ela informa alguma coisa. */
  const selOutro = FAT_ANO !== FAT_ANO_META;
  const doTgt = selOutro ? ' <span class="nn-tag">' + FAT_ANO + '</span>' : '';
  const apAno = apostasDoAno(FAT_ANO);
  return ''+

    '<div class="sec-title" title="'+esc(
      'O quanto a receita já contratada e a projetada chegam perto da meta do ano.\n\n' +
      'OUTLOOK é o que já está contratado; as faixas acima dele são as ' +
      'oportunidades ainda em negociação, repartidas pela chance de fechar' +
      (ass.v > 0.0005 ? ', e depois os assumptions do cubo (KAM, nKAM e LET)' : '') + '. ' +
      'Empilhadas, fecham na receita projetada, e o que falta até a meta é o ' +
      'gap de funil.\n\n' +
      'Contratado ' + mi(A.ytdytg) + (ass.v > 0.0005 ? ' · assumptions ' + mi(ass.v) : '') +
      (temMeta ? ' · gap de funil ' + mi(gapFunil) : '') +
      ' — premissado ' + mi(A.outlook) + (temMeta ? (acima ? ' · acima da meta em ' + mi(-A.gapPremissado)
                                                            : ' · gap ' + mi(A.gapPremissado)) : '') + '.' +
      (selOutro && temMeta
        ? '\n\nExercício de ' + FAT_ANO + ': a meta é a ' + (A.metaRot || A.metaFonte) +
          ' — por isso o gap de funil fecha em zero: os assumptions são o que cobre a distância.'
        : ''))+
      '"><span class="odot"></span>Evolução do faturamento contra a meta'+
      botoesAno()+'</div>'+
    /* três colunas (pedido do Fábio, 24/09/2026): os scorecards empilhados, a
       cascata e o funil de vendas. O medidor do premissado saiu do card da Meta
       e ganhou card próprio — dizer a mesma coisa nos dois lugares era ruído. */
    '<div class="sidegrid3">'+
      '<div class="scol">'+
        /* ⚠️ O CARTÃO DA META DIZ QUE NÃO TEM META, em vez de sumir ou zerar.
           Cartão ausente faz a coluna encolher e ninguém pergunta por quê;
           zerado vira "a meta é zero". O `n/d` com o motivo escrito embaixo é a
           mesma saída dos cartões de alocação indireta (regra 5). */
        /* ⚠️ A PROCEDÊNCIA DA META VAI NO CARTÃO (14/10/2026). A de 2026 sai da
           linha "Target" da planilha; a de 2027 foi informada pelo Fábio antes
           de chegar à aba. As duas são metas de verdade, mas não têm a mesma
           origem — e um alvo que veio de uma conversa, impresso como se tivesse
           saído da planilha, é exatamente o que a regra 5 proíbe. */
        /* ⚠️ A META DE 2027 É A RECEITA PROJETADA DO CUBO (Fábio, 01/12/2026), e
           ela anda com o cubo todo dia. O cartão diz isso no rodapé, e o hint
           traz a procedência inteira (regra 5). */
        (temMeta
          ? mcard({lead:true, v:mi(A.meta), l:'Meta '+FAT_ANO,
                   t:'A receita que a unidade se comprometeu a faturar no exercício.\n\n'+
                     'De onde vem: '+(A.metaFonte || 'Target do exercício')+'.',
                   x: A.metaRot || A.metaFonte || 'Target do exercício'})
          : mcard({lead:true, v:'n/d', cls:'pend', l:'Meta '+FAT_ANO,
                   t:'A receita que a unidade se comprometeu a faturar no exercício.\n\n'+
                     'Ninguém definiu a de '+FAT_ANO+' ainda, e repetir a de '+FAT_ANO_META+
                     ' daria um alvo chutado com cara de medido. Sem ela, a seção sai '+
                     'sem barra de meta e sem os dois gaps.',
                   x:'a planilha não traz Target de '+FAT_ANO+' — só o de '+FAT_ANO_META}))+
        mcard({v:mi(A.outlook), l:'Outlook premissado',
               t:'A receita que a unidade espera faturar no ano, já contando as '+
                 'conversões que ela assume como certas'+
                 (ass.v > 0.0005 ? ' e os assumptions do cubo ('+mi(ass.v)+')' : '')+'.\n\n'+
                 'É a projeção mais otimista das duas: o contratado puro, sem '+
                 (ass.v > 0.0005 ? 'apostas nem assumptions' : 'essas conversões')+', é '+mi(A.ytdytg)+'.',
               x: temMeta
                 ? pctf(A.outlook/A.meta*100)+' da meta · '+(acima
                     ? 'acima dela em <b>'+mi(-A.gapPremissado)+'</b>'
                     : 'gap de <b>'+mi(A.gapPremissado)+'</b>')
                 : 'contratado <b>'+mi(A.ytdytg)+'</b> · sem meta de '+FAT_ANO+' para comparar',
               meter: temMeta ? A.outlook/A.meta*100 : null})+
        /* contagem, não dinheiro: é quantas apostas o premissado do ano assume.
           ⚠️ NO EXERCÍCIO CORRENTE fica o cartão de sempre (conversões, que é
           o que a aritmética dos gaps soma como "Conversões"); nos demais, as
           apostas — conversão e renovação — que têm incremento NAQUELE ano,
           contadas pelo mesmo `apostasDoAno` que a aritmética lê. */
        (FAT_ANO === FAT_ANO_META
          ? mcard({v:CONVERSOES.length, l:'Conversões consideradas',
                   t:'Oportunidades que a unidade dá como praticamente fechadas e '+
                     'já soma ao outlook premissado, embora o contrato ainda não '+
                     'esteja assinado.\n\nÉ uma contagem de frentes, não um valor: '+
                     'juntas somam '+mi(CONV_TOTAL)+'.',
                   x:'somam <b>'+mi(CONV_TOTAL)+'</b> sobre o projeto contratado'})
          : mcard({v:apAno.n, l:'Apostas consideradas',
                   t:'Oportunidades marcadas como aposta de conversão ou de renovação '+
                     'que têm valor em '+FAT_ANO+'. Entram no premissado sem ponderação.\n\n'+
                     'É uma contagem de frentes, não um valor: juntas somam '+
                     mi(apAno.conv + apAno.renov)+' sobre o ponderado.',
                   x:'somam <b>'+mi(apAno.conv + apAno.renov)+'</b> sobre o ponderado'}))+
      '</div>'+
      '<div class="card">'+
        '<div class="chartbox">'+
        '<svg id="svgFunil" role="img" aria-label="Meta de faturamento contra o projeto contratado, o outlook premissado e os dois gaps"></svg>'+
        '</div>'+
        /* max-width:none — a régua de 96ch é para texto corrido; aqui o
           parágrafo é legenda do gráfico e quebrava no meio da largura dele */
        /* enxuto por pedido do Fábio (24/09/2026): o gráfico já se explica, a
           nota só precisa dizer o que é cada bloco e de onde vem cada gap */
        /* ⚠️ OS DOIS PARÁGRAFOS DE RODAPÉ SAÍRAM (Fábio, 14/10/2026). O primeiro
           — "Contratado X · gap de funil Y — premissado Z · gap W" — repetia em
           texto corrido os quatro números que as barras do gráfico logo acima
           já imprimem. O segundo era o aviso do exercício de 2027.
           ⚠️ O QUE O AVISO CARREGAVA NÃO SE PERDEU, e não podia: a procedência
           da meta de 2027 está no próprio cartão ("informada pelo Fábio em
           14/10/2026", no lugar de "Target do exercício"), e o resto — que a
           pizza e as conversões logo abaixo continuam sendo o exercício do
           Target — está no `title` do título da seção e no de cada botão de
           ano. Dois exercícios na mesma tela sem nada dizendo isso é a regra 4;
           o que mudou foi o lugar do aviso, não a existência dele. */
      '</div>'+
      funilVendas(A)+
    '</div>'+

    /* A aritmética dos gaps e os fomentos vêm logo abaixo dos scorecards: são a
       leitura imediata dos três números de cima — como a meta se decompõe e de
       qual incentivo ela depende — e não o detalhe por cliente, que vem depois. */
    /* ⚠️ A COMPOSIÇÃO DE FOMENTOS SAIU DAQUI (01/12/2026): virou as barras de
       cinco anos logo depois da bridge de faturamento (`blocoFomentosAnos`), a
       pedido do Fábio. A aritmética dos gaps ficou sozinha e ocupa a linha. */
    /* ⚠️ A ARITMÉTICA É DO EXERCÍCIO ESCOLHIDO (01/12/2026), e as parcelas
       fecham com a base da barra (regra 4): contratado + assumptions +
       conversões + renovações + gap = meta. Quando o premissado passa da meta
       — o caso de 2027, cuja meta é a receita projetada —, a base passa a ser o
       premissado e o excedente é dito em vez de virar segmento negativo. */
    (!temMeta ? '' :
    '<div class="sec-title"><span class="odot"></span>A aritmética dos dois gaps'+doTgt+'</div>'+
    '<div class="card">'+
      decomposed(acima ? A.outlook : A.meta, [
        {n:'Outlook',          v:A.ytdytg,          c:'#2E7D32', sub:'contratado e projetado, sem depender de novas assinaturas'}
      ].concat(ass.v > 0.0005 ? [
        {n:'Assumptions',      v:ass.v,             c:FUNIL_COR.kam || '#8E6CC2',
         sub:'receita assumida no cubo sem oportunidade aberta: '+
           (ass.itens || []).map(x => x.cli+' '+nf1.format(x.v)).join(' · ')}] : [],
        apAno.conv > 0.0005 ? [
        {n:'Conversões',       v:apAno.conv,        c:'#F7941D',
         sub:'ainda a somar: '+apAno.nomesConv.join(' · ')}] : [],
        apAno.renov > 0.0005 ? [
        {n:'Renovações',       v:apAno.renov,       c:'#FFB74D',
         sub:'ainda a somar: '+apAno.nomesRenov.join(' · ')}] : [],
        acima ? [] : [
        {n:'Gap premissado',   v:A.gapPremissado,   c:'#BF360C', sub:'o que resta descoberto mesmo com as apostas fechadas'}]
      ), mi)+
      (acima ? '<p class="card-note" style="margin:10px 0 0">O premissado de '+FAT_ANO+' passa da meta ('+
        mi(A.meta)+', a '+esc(A.metaRot || 'meta')+') em <b>'+mi(-A.gapPremissado)+
        '</b> — exatamente o incremento das apostas.</p>' : '')+
    '</div>')+

    /* Antes eram duas pizzas lado a lado — contratado e premissado — cada uma
       com sua legenda. As duas legendas diziam quase a mesma coisa; o que
       interessa é o antes e o depois da premissa, que uma tabela só mostra
       melhor. Fica a pizza do premissado (o número que vale) e, no lugar da
       legenda, a tabela com as duas colunas e o delta. A tabela de faturamento
       por cliente que ficava no fim da aba era essa mesma tabela e saiu. */
    /* As conversões vêm ANTES da composição por cliente (ordem pedida pelo
       Fábio em 18/09/2026): elas são o que explica a diferença entre o
       contratado e o premissado, então a tabela precede a pizza que já mostra
       o premissado pronto. */
    tabelaConv(FAT_ANO)+
    blocoMarcarApostas()+

    '<div class="sec-title sp"><span class="odot"></span>Composição do outlook premissado'+doTgt+
      '<span class="nn-tag" style="color:var(--ink3)">contratado '+mi(somaY)+
      (somaA > 0.0005 ? ' + assumptions '+mi(somaA) : '')+' → premissado '+mi(somaO)+
      '</span></div>'+
    '<div class="card">'+
      pieChart('svgPieOut', fatSlices('o', AC), mi,
               { legMin:470, teto:480, legenda:tabelaClientes(cli, somaY, somaO, AC.corteOutros) })+
    '</div>'+

    blocoBridgeFat()+
    blocoFomentosAnos()+

    '';
}

/* ═══ ABA 3 — DOM ══════════════════════════════════════════════════════════ */
/* ═══ Fragmentação da alocação ═════════════════════════════════════════════
   Uma barra de 100% por pessoa, dividida entre os projetos em que ela está.
   O que a visão responde é "quem está inteiro num projeto e quem está partido":
   por isso a ordem é pelo número de projetos, e não alfabética, e as pessoas
   partidas vêm com o nome em negrito. A barra é sempre 1 FTE — quem soma menos
   que isso aparece com o resto hachurado, não com a barra cheia. */
/* códigos fora do mapa de projetos: cada um com seu degrau de neutro, longe dos
   dois ardósia que os sete projetos consumiram (#455A64 e #6C8794). Sem tabela,
   todos caíam no mesmo cinza e duas alocações diferentes viravam uma. */
const FORA_PEA_COR = { '04513':'#7E939E', '04856':'#A3B4BC', 'softex':'#C6D0D5' };
function alocCor(x){
  /* hex literal, não var(--n2): o txtOn precisa ler a luminância da cor.
     ⚠️ Os dois cinzas de fora da PEA não podem repetir cor de projeto: com sete
     projetos, a paleta já usa até #6C8794 (Greensense) — sobram os dois degraus
     mais claros. */
  return x.id ? PROJ_COLOR[x.id] : (FORA_PEA_COR[x.cod] || '#E0E4E7');
}
function alocNome(x){
  const p = x.id && PROJ.find(q => q.id === x.id);
  return p ? p.n : x.n;
}
/* estado da aba: mês escolhido na fragmentação e se ela está aberta */
const ALOCV = { mes: ALOC_BASE, aberto: false };

const mesLab = ym => (ALOC_MESES.find(m => m.ym === ym) || ALOC_MESES[0]).lab;
const mesIdx = ym => ALOC_MESES.findIndex(m => m.ym === ym);

/* pessoas alocadas em um mês, no formato que as barras esperam */
function alocPessoas(ym){
  return ALOC.filter(a => a.m[ym]).map(a => {
    const itens = a.m[ym];
    return { n:a.n, ate:a.ate, p:itens, tot:Math.round(itens.reduce((s,x) => s+x.v, 0)*1e4)/1e4 };
  });
}

/* ═══ Alocações DOM ════════════════════════════════════════════════════════
   A mesma matriz da subaba "Alocações de RHs no Tempo" do DRH, recortada no
   departamento DOM e **ordenada por quem fica desalocado primeiro** — que é a
   pergunta desta aba: para quem a gestão precisa ter a próxima frente pronta.

   Lê o `RHA`, e não o `ALOC` da aba: são duas fontes diferentes do mesmo Power
   BI, com janelas diferentes (o `ALOC` começa no mês vigente, o `RHA` um mês
   antes), e misturá-las daria dois totais de DOM na mesma tela. O rodapé diz
   qual das duas está sendo lida aqui. */
const RAD = { abertos: {} };

function blocoAlocDom(){
  const DEP = 'DPT1';   // the DOM department (codes are anonymized in the demo data)
  const nM = RHA.meses.length;
  const ultimo = (p) => {
    for (let i = nM - 1; i >= 0; i--) if (p.tot[i] > 0) return i;
    return -1;
  };
  /* quem acaba primeiro no topo; empate desempata pelo nome */
  const pessoas = RHA.pessoas.filter(p => p.d === DEP)
    .map(p => ({ p, ate: ultimo(p) }))
    .filter(x => x.ate >= 0)
    .sort((a,b) => a.ate - b.ate || a.p.n.localeCompare(b.p.n,'pt-BR'));

  const totMes = RHA.meses.map((_, i) =>
    pessoas.reduce((s,x) => s + x.p.tot[i], 0));
  /* quantos ficam sem alocação a cada mês — a leitura que a ordenação serve */
  const acabamEm = {};
  pessoas.forEach(x => { acabamEm[x.ate] = (acabamEm[x.ate] || 0) + 1; });

  /* ⚠️ A janela começa no mês ANTERIOR ao vigente, então quem termina no
     primeiro mês NÃO vai ficar livre: já está. São dois estados diferentes e
     misturá-los faria a urgência passar por previsão. O mês corrente é achado
     pelo calendário, não por índice fixo — a janela anda todo mês. */
  const hoje = new Date();
  const chaveHoje = hoje.getFullYear() + 'M' + String(hoje.getMonth()+1).padStart(2,'0');
  const iAtual = Math.max(0, RHA.meses.indexOf(chaveHoje));
  const jaLivres = pessoas.filter(x => x.ate < iAtual).length;

  const corpo = pessoas.length ? pessoas.map(({p, ate}) => {
    const aberto = !!RAD.abertos[p.n];
    const ja = ate < iAtual;
    let html = '<tr class="ra-p'+(aberto ? ' on' : '')+(ja ? ' ra-ja' : '')+'">'+
      '<td class="l ra-nome"><button type="button" class="ra-mais" data-radp="'+esc(p.n)+'" '+
        'aria-expanded="'+aberto+'" aria-label="'+(aberto ? 'Recolher' : 'Expandir')+' '+esc(p.n)+'">'+
        (aberto ? '−' : '+')+'</button>'+
        '<span><b>'+esc(p.n)+'</b>'+(p.c ? '<small>'+esc(p.c)+'</small>' : '')+'</span></td>'+
      '<td class="l ra-ate2">'+esc(RHA.rotulos[ate])+
        (ja ? '<span class="ra-tag">sem alocação</span>' : '')+'</td>'+
      p.tot.map(v => rhaCel(v, true)).join('')+'</tr>';
    if (aberto) html += p.p.map(l =>
      '<tr class="ra-j"><td class="l ra-nome"><span class="ra-ind"></span>'+
        esc(RHA.projetos[l.j])+'</td><td class="l ra-ate2">'+esc(l.t)+'</td>'+
      l.a.map(v => rhaCel(v, false)).join('')+'</tr>').join('');
    return html;
  }).join('')
    : '<tr><td colspan="'+(2+nM)+'" class="l" style="color:var(--ink4)">'+
      'Nenhuma pessoa do '+DEP+' com alocação na janela.</td></tr>';

  /* os próximos vencimentos contam só o que ainda está por vir */
  const proximos = Object.keys(acabamEm).map(Number).filter(i => i >= iAtual)
    .sort((a,b) => a-b).slice(0,3)
    .map(i => '<b>'+acabamEm[i]+'</b> em '+esc(RHA.rotulos[i]));

  return '<div class="sec-title sp"><span class="odot"></span>Alocações DOM'+
      '<span class="nn-tag" style="color:var(--ink3)">'+pessoas.length+
      ' pessoas · ordenadas por quem fica livre primeiro</span></div>'+
    '<div class="card">'+
      /* o achado fica, a explicação de como ler sai (Fábio, 03/10/2026) */
      '<p class="card-note" style="margin:0 0 10px">'+
        (jaLivres ? '<b>'+jaLivres+'</b> já sem alocação. ' : '')+
        (proximos.length ? 'Próximos vencimentos: '+proximos.join(', ')+'.' : '')+'</p>'+
      '<div class="tblwrap ra-tbl ra-dom"><table class="wide"><thead><tr>'+
        '<th class="l">Colaborador</th><th class="l">Até</th>'+
        RHA.rotulos.map(m => '<th>'+esc(m)+'</th>').join('')+
      '</tr></thead><tbody>'+corpo+'</tbody>'+
      (pessoas.length ? '<tfoot><tr><td class="l">Total</td><td></td>'+
        totMes.map(v => '<td>'+nf2.format(v)+'</td>').join('')+'</tr></tfoot>' : '')+
      '</table></div>'+
      '<p class="card-note" style="margin:10px 0 0"><span title="'+esc(
        'Fonte: '+(RHA.meta.arquivos||[]).join(', ')+', recorte Departamento = '+DEP+'.\n'+
        'É a mesma base da subaba "Alocações de RHs no Tempo" do DRH, onde ela aparece para a '+
        'filial inteira. Não é a mesma extração que alimenta os demais blocos desta aba: '+
        'aquela começa no mês vigente, esta um mês antes.')+
        '" style="border-bottom:1px dotted var(--ink4);cursor:help">Fonte: base de alocação de RHs, '+
        'recorte '+DEP+'</span></p>'+
    '</div>';
}

/* ═══ Matriz de runway — até quando cada pessoa tem alocação ═══════════════
   DESATIVADA em 21/09/2026: a pedido do Fábio, o bloco virou a tabela
   `blocoAlocDom()` acima, com o "+" por projeto. Fica aqui inteira porque a
   leitura visual de runway (comprimento da barra = tempo restante) não tem
   equivalente na tabela; se fizer falta, é só voltar a chamá-la.

   Uma linha por colaborador e uma coluna por mês da extração. A barra vai do
   primeiro mês até o último em que a pessoa aparece com alocação: é o mês em
   que a gestão precisa ter a próxima frente pronta para ela. Ninguém some e
   volta na base (verificado no gerador), então a barra é sempre contínua. */
function blocoRunwayDesativado(){
  const nMes = ALOC_MESES.length;
  const pessoas = ALOC.slice().sort((a,b) => a.ate - b.ate || a.n.localeCompare(b.n,'pt-BR'));
  /* o rateio que colore a barra é o do mês corrente da extração */
  const split = a => (a.m[ALOC_BASE] || a.m[Object.keys(a.m)[0]] || []);
  /* uma entrada de legenda por projeto que aparece de fato, na ordem do mapa */
  const vistos = [];
  pessoas.forEach(a => split(a).forEach(x => {
    if (!vistos.some(v => v.cod === x.cod)) vistos.push(x);
  }));
  vistos.sort((a,b) => (a.id ? PROJ_BY_SIZE.findIndex(p => p.id === a.id) : 90) -
                       (b.id ? PROJ_BY_SIZE.findIndex(p => p.id === b.id) : 90));

  const eixo = '<div class="rw-eixo" style="grid-template-columns:repeat('+nMes+',1fr)">'+
    ALOC_MESES.map(m => '<span>'+m.lab+'</span>').join('')+'</div>';

  return '<div class="sec-title sp"><span class="odot"></span>Até quando cada pessoa tem alocação</div>'+
    '<div class="card">'+
      '<div class="aloc-legend">'+vistos.map(x =>
        '<span><i style="background:'+alocCor(x)+'"></i>'+esc(alocNome(x))+'</span>').join('')+
        '<span><i class="livre" style="background:#eee"></i>não alocado</span></div>'+
      '<div class="rw-wrap"><div class="rw">'+
        '<div class="rw-row rw-head"><div class="rw-nome">Colaborador</div>'+eixo+
        '<div class="rw-nome" style="text-align:right">Até</div></div>'+
        pessoas.map(a => {
          const n = mesIdx(a.ate)+1;            // meses de alocação restantes
          const larg = n/nMes*100;              // comprimento da barra = tempo
          const itens = split(a);
          const tot = itens.reduce((s,x) => s+x.v, 0);
          const livre = Math.max(0, 1 - tot);
          /* a barra é dupla leitura: o comprimento é o runway, e dentro dele as
             faixas repartem 1 HC entre os projetos da pessoa. O tooltip abre a
             composição inteira, porque faixa fina não dá para ler nem clicar. */
          const dica = esc(a.n)+' — alocado até '+mesLab(a.ate)+' ('+n+
            (n === 1 ? ' mês' : ' meses')+')\nRateio de '+mesLab(ALOC_BASE)+':\n'+
            itens.map(x => '· '+alocNome(x)+': '+pctf(x.v*100)+' ('+nf2.format(x.v)+' HC)').join('\n')+
            (livre > 0.005 ? '\n· não alocado: '+pctf(livre*100) : '')+
            '\nTotal: '+nf2.format(tot)+' HC';
          /* as faixas são % da própria barra, que já tem a largura do runway */
          const faixas = itens.map(x =>
              '<i style="width:'+(x.v*100).toFixed(2)+'%;background:'+alocCor(x)+'"></i>').join('')+
            (livre > 0.005 ? '<i class="livre" style="width:'+(livre*100).toFixed(2)+'%"></i>' : '');
          return '<div class="rw-row'+(n <= 4 ? ' urg' : '')+'">'+
            '<div class="rw-nome" title="'+esc(a.n)+'">'+esc(a.n)+'</div>'+
            '<div class="rw-track" title="'+dica+'">'+
              '<span class="rw-fill" style="width:'+larg.toFixed(2)+'%">'+faixas+'</span>'+
              '<span class="grade"></span>'+
            '</div>'+
            '<div class="rw-ate">'+mesLab(a.ate)+'</div></div>';
        }).join('')+
      '</div></div>'+
    '</div>';
}


/* ═══ Fragmentação da alocação por pessoa ══════════════════════════════════
   Bloco recolhido por padrão — é uma lista de 60 linhas e só interessa quando
   se quer olhar pessoa a pessoa. Abre no clique do título e traz o filtro de
   mês, porque o rateio entre projetos muda ao longo da extração. */
function blocoAlocacao(){
  const ym = String(ALOCV.mes);
  const pessoas = alocPessoas(ym).sort((a,b) => (b.p.length - a.p.length) || a.n.localeCompare(b.n,'pt-BR'));
  const multi = pessoas.filter(a => a.p.length > 1);
  const vistos = [];
  pessoas.forEach(a => a.p.forEach(x => { if (!vistos.some(v => v.cod === x.cod)) vistos.push(x); }));
  vistos.sort((a,b) => (a.id ? PROJ_BY_SIZE.findIndex(p => p.id === a.id) : 90) -
                       (b.id ? PROJ_BY_SIZE.findIndex(p => p.id === b.id) : 90));
  const aberto = ALOCV.aberto;

  const corpo = !aberto ? '' :
    '<div class="card">'+
      '<div class="mes-chips">'+ALOC_MESES.map(m =>
        '<button type="button" data-alocmes="'+m.ym+'" aria-pressed="'+(m.ym === ALOCV.mes)+'">'+
        m.lab+'</button>').join('')+'</div>'+
      '<div class="aloc-legend">'+vistos.map(x =>
        '<span><i style="background:'+alocCor(x)+'"></i>'+esc(alocNome(x))+'</span>').join('')+
        '<span><i class="livre" style="background:#eee"></i>não alocado</span></div>'+
      '<div class="aloc-grid">'+pessoas.map(a => {
        const livre = Math.max(0, 1 - a.tot);
        return '<div class="aloc-row'+(a.p.length > 1 ? ' multi' : '')+'">'+
          '<div class="aloc-nome" title="'+esc(a.n)+'">'+esc(a.n)+'</div>'+
          '<div class="aloc-bar">'+
            a.p.map(x => {
              const c = alocCor(x), pc = x.v*100;
              return '<i style="width:'+pc.toFixed(1)+'%;background:'+c+';color:'+txtOn(c)+'" title="'+
                esc(alocNome(x))+' — '+pctf(pc)+'">'+(pc >= 16 ? nf0.format(pc)+'%' : '')+'</i>';
            }).join('')+
            (livre > 0.005 ? '<i class="livre" style="width:'+(livre*100).toFixed(1)+
              '%" title="não alocado — '+pctf(livre*100)+'"></i>' : '')+
          '</div>'+
          '<div class="aloc-fte'+(livre > 0.005 ? ' parcial' : '')+'">'+nf2.format(a.tot)+'</div></div>';
      }).join('')+'</div>'+
    '</div>';

  return '<div class="sec-title sp fold"><button class="fold-h" type="button" data-fold="aloc" '+
      'aria-expanded="'+aberto+'"><span class="chev">▶</span>'+
      '<span>Fragmentação da alocação por pessoa</span>'+
      '<span class="dica">'+(aberto ? mesLab(ALOCV.mes)+' · '+multi.length+' em mais de um projeto'
                                    : 'clique para abrir')+'</span></button></div>'+
    corpo;
}

/* ═══ Ficha de projeto — subabas do DOM ════════════════════════════════════
   Mesma leitura do painel de projetos do DOM: cabeçalho com os três semáforos,
   quatro quadrantes (tempo, budget, headcount e avaliação) e, embaixo, riscos e
   destaques. Tudo que é número vem da PEA e da planilha de alocação; riscos,
   destaques e a observação do budget são texto do líder de projeto e ficam com
   estado vazio explícito enquanto não chegam — não invento conteúdo. */
function domProjeto(p){
  const notas = (typeof PROJ_NOTAS !== 'undefined' && PROJ_NOTAS[p.id]) || {};
  const ini = dFrom(p.ini), fim = dFrom(p.fim);
  const DIA = 864e5;
  const totD = Math.round((fim - ini) / DIA);
  const pasD = clamp(Math.round((TODAY - ini) / DIA), 0, totD);
  const tp = timePct(p.ini, p.fim);
  const exec26 = p.out26 > 0 ? p.real / p.out26 * 100 : 0;
  const execTot = p.out > 0 ? p.realTot / p.out * 100 : 0;
  const ocup = p.hcPlan > 0 ? p.hcAloc / p.hcPlan * 100 : null;

  /* score derivado: semáforo de prazo, semáforo de custo e ocupação de HC.
     Nada de entrada manual — o que não temos não entra na conta. */
  const nota = f => f === 'ok' ? 100 : f === 'warn' ? 55 : 20;
  const dimC = nota(p.st.prazo), dimB = nota(p.st.custo);
  const dimH = ocup == null ? null : clamp(Math.round(ocup), 0, 100);
  const dims = [dimC, dimB].concat(dimH == null ? [] : [dimH]);
  const score = Math.round(dims.reduce((a,b) => a+b, 0) / dims.length);
  const faixa = score >= 80 ? {l:'Saudável', c:'ok'} : score >= 55 ? {l:'Atenção', c:'warn'} : {l:'Crítico', c:'risk'};
  const estrelas = n => { const c = Math.round(n/20); return '★'.repeat(c) + '☆'.repeat(5-c); };
  const cls = v => v >= 80 ? 'ok' : v >= 55 ? 'warn' : 'risk';

  return '<div class="proj-head">'+
      '<div><h3>'+esc(p.n)+'</h3><p>'+esc(p.cli)+' · '+p.ini+' – '+p.fim+' · Líder: '+esc(p.lider)+'</p></div>'+
      '<div class="proj-sem">'+
        '<div><span>Prazo</span>'+pillFlag(p.st.prazo)+'</div>'+
        '<div><span>Custo</span>'+pillFlag(p.st.custo)+'</div>'+
        '<div><span>Escopo</span>'+pillFlag(p.st.escopo)+'</div>'+
      '</div>'+
    '</div>'+

    '<div class="quad">'+
      /* 1 — tempo */
      '<div class="card"><div class="qtit"><span class="qnum">1</span>Timeline do projeto</div>'+
        '<div class="tl-datas"><span>'+p.ini+'</span><b>Hoje — '+MES_HOJE+'</b><span>'+p.fim+'</span></div>'+
        /* centralizado só quando o preenchimento cobre o rótulo inteiro; abaixo
           disso ele sai para a direita da barra, em tinta escura sobre o trilho */
        '<div class="tl-bar'+(tp >= 60 ? '' : ' baixo')+'"><i style="width:'+tp+'%"></i>'+
          '<span'+(tp >= 60 ? '' : ' style="justify-content:flex-start;padding-left:calc('+tp+'% + 9px)"')+
          '>'+tp+'% decorrido</span>'+
          '<span class="tl-hoje" style="left:'+tp+'%"></span></div>'+
        '<div class="tl-tiles">'+
          '<div class="tl-tile"><b>'+int(totD)+'</b><span>dias totais</span></div>'+
          '<div class="tl-tile on"><b>'+int(pasD)+'</b><span>dias decorridos</span></div>'+
          '<div class="tl-tile ok"><b>'+int(totD-pasD)+'</b><span>dias restantes</span></div>'+
        '</div>'+
      '</div>'+

      /* 2 — budget */
      '<div class="card"><div class="qtit"><span class="qnum">2</span>Budget</div>'+
        '<div class="kv"><span>Planejado (PEA)</span><b style="color:var(--s-plan)">'+comp(p.plan)+'</b></div>'+
        '<div class="kv"><span>Outlook total</span><b style="color:var(--or)">'+comp(p.out)+'</b></div>'+
        '<div class="kv"><span>Outlook 2026</span><b style="color:var(--pos)">'+comp(p.out26)+'</b></div>'+
        '<div class="kv"><span>Realizado 2026</span><b style="color:var(--s-real)">'+comp(p.real)+'</b></div>'+
        '<div class="kv"><span>Realizado total</span><b>'+comp(p.realTot)+'</b></div>'+
        /* ⚠️ A REFERÊNCIA SAI DO CALENDÁRIO, não escrita à mão (09/10/2026).
           Estava fixa em X% — oito dozes avos —, e ela é a fração do ano já
           decorrida: em outubro são X%. O número errado não aparecia só no
           texto, decidia também a COR da barra (`exec26 >= 66.7`), então um
           projeto em 70% saía verde num mês em que já devia estar em 75%. */
        '<p class="card-note" style="margin:10px 0 4px;max-width:none">Realizado 2026 sobre o outlook do ano '+
          '— referência de <b>'+pctf(ANO_DECORRIDO)+'</b> do exercício decorrido.</p>'+
        '<div class="meter'+(exec26 >= ANO_DECORRIDO ? ' g' : '')+'"><i style="width:'+clamp(exec26,0,100).toFixed(1)+'%"></i></div>'+
        '<div class="kv" style="border:none;padding-top:6px"><span>Execução 2026</span><b>'+pctf(exec26)+'</b></div>'+
        '<div class="kv" style="border:none;padding:0"><span>Execução do contrato</span><b>'+pctf(execTot)+'</b></div>'+
        (notas.obs ? '<div class="nota-obs">'+esc(notas.obs)+'</div>' : '')+
      '</div>'+

      /* 3 — headcount */
      '<div class="card"><div class="qtit"><span class="qnum">3</span>Headcount</div>'+
        (p.hcPlan > 0
          ? '<div class="hc-big">'+nf1.format(p.hcAloc)+'<small>de '+p.hcPlan+' HCs planejados</small></div>'+
            '<p class="card-note" style="margin:8px 0 8px;max-width:none">Alocação de '+DATA_ALOC.slice(0,5)+', período 2026M09.</p>'+
            /* barra própria, não progressBars: naquela grade o trilho fica sem
               largura dentro de um cartão estreito como este */
            '<div class="kv" style="border:none;padding:0 0 3px"><span>Planejado</span><b>'+p.hcPlan+' HC</b></div>'+
            '<div class="meter" style="margin-top:0"><i style="width:100%;background:var(--s-plan)"></i></div>'+
            '<div class="kv" style="border:none;padding:10px 0 3px"><span>Alocado (set)</span><b>'+
              nf1.format(p.hcAloc)+' HC</b></div>'+
            '<div class="meter" style="margin-top:0"><i style="width:'+clamp(ocup,0,100).toFixed(1)+
              '%;background:'+PROJ_COLOR[p.id]+'"></i></div>'+
            '<div class="kv" style="border-top:1px solid var(--line2);margin-top:10px;padding-top:8px">'+
              '<span>Ocupação</span><b>'+pctf(ocup)+'</b></div>'
          : '<div class="hc-big">'+nf1.format(p.hcAloc)+'<small>HCs em campo</small></div>'+
            '<div class="hc-vazio" style="margin-top:10px"><span>👥</span><span>Sem meta formal de quadro na PEA: '+
            'o projeto não entra nas barras de ocupação.</span></div>')+
      '</div>'+

      /* 4 — avaliação */
      '<div class="card"><div class="qtit"><span class="qnum">4</span>Avaliação do projeto</div>'+
        '<div class="score">'+
          '<div><div class="stars">'+estrelas(score)+'</div>'+
          '<div class="sl" style="text-align:left;margin-top:3px">Pontuação geral</div></div>'+
          '<div style="text-align:right"><div class="sv" style="color:var(--'+
            (faixa.c === 'ok' ? 'ok' : faixa.c === 'warn' ? 'pos' : 'risk')+')">'+score+'</div>'+
          '<div class="sl">'+faixa.l+'</div></div>'+
        '</div>'+
        '<div class="dims">'+
          '<div class="dim '+cls(dimC)+'"><b>'+dimC+'</b><span>Cronograma</span></div>'+
          '<div class="dim '+cls(dimB)+'"><b>'+dimB+'</b><span>Budget</span></div>'+
          (dimH == null
            ? '<div class="dim" style="background:var(--soft);color:var(--ink4)"><b style="color:var(--ink4)">—</b><span>Headcount</span></div>'
            : '<div class="dim '+cls(dimH)+'"><b>'+dimH+'</b><span>Headcount</span></div>')+
        '</div>'+
        '<p class="card-note" style="margin:10px 0 0;max-width:none">Média dos semáforos de prazo e custo '+
        (dimH == null ? '(sem meta de HC, o headcount fica fora da conta).' : 'e da ocupação de headcount.')+'</p>'+
      '</div>'+
    '</div>'+

    '<div class="two-col">'+
      '<div><div class="sec-title"><span class="odot"></span>Alertas de risco</div>'+
      '<div class="card">'+((notas.riscos && notas.riscos.length)
        ? notas.riscos.map(r => '<div class="risk-item risk-'+(r.t === 'alto' ? 'high' : 'med')+'">'+
            '<span>'+(r.t === 'alto' ? '🔴' : '🟡')+'</span><div>'+
            '<div class="risk-title">'+esc(r.n)+'</div>'+
            '<div class="risk-action">'+esc(r.acao)+(r.owner ? ' · <b>'+esc(r.owner)+'</b>' : '')+'</div></div></div>').join('')
        : '<div class="vazio"><span>✅</span><span>Nenhum alerta registrado para este projeto. '+
          'Riscos são texto do líder de projeto — não saem da PEA.</span></div>')+
      '</div></div>'+
      '<div><div class="sec-title"><span class="odot"></span>Destaques</div>'+
      '<div class="card">'+((notas.highlights && notas.highlights.length)
        ? notas.highlights.map(h => '<div class="hl-item"><span class="hl-dot"></span><span class="hl-text">'+
            esc(h)+'</span></div>').join('')
        : '<div class="vazio"><span>✏️</span><span>Aguardando o preenchimento do líder de projeto. '+
          'Assim que os destaques chegarem à pasta, entram aqui.</span></div>')+
      '</div></div>'+
    '</div>';
}

function renderDom(){
  /* Subabas: a visão do departamento e uma ficha por projeto vigente, na mesma
     ordem do Gantt (encerramento mais próximo primeiro). */
  const abas = [{id:'geral', lab:'Visão DOM'}].concat(
    PROJ_ORD.map(p => ({id:p.id, lab:p.n})));
  const nav = subNav('dom', abas);
  if (SUB.dom !== 'geral'){
    const p = PROJ.find(x => x.id === SUB.dom) || PROJ_ORD[0];
    return nav + domProjeto(p);
  }

  const ordered = PROJ_ORD;
  const sum = k => PROJ.reduce((s,p) => s + p[k], 0);
  const out26 = sum('out26'), real = sum('real'), realTot = sum('realTot'), outTot = sum('out');
  const hcAloc = sum('hcAloc'), hcPlan = sum('hcPlan');

  /* donut + legenda + barras de ocupação, no padrão do dashboard de origem */
  const donut = hcDonut('svgHc', ordered.map(p => ({n:p.n, v:p.hcAloc, c:PROJ_COLOR[p.id]})),
                        nf1.format(hcAloc), 'HCs alocados');
  const hcCard =
    '<div class="hcwrap">'+
      '<div class="hcdonut">'+donut+'</div>'+
      '<div class="hclegs">'+
        ordered.map(p => '<div class="hcleg"><i style="background:'+PROJ_COLOR[p.id]+'"></i>'+
          '<span>'+esc(p.n)+'</span><b style="color:'+PROJ_COLOR[p.id]+'">'+nf1.format(p.hcAloc)+' HC</b></div>').join('')+
        '<div class="hctot">Total: <b>'+nf1.format(hcAloc)+' HCs alocados</b> de '+nf1.format(DOM_HC_TOTAL)+' no DOM</div>'+
      '</div>'+
    '</div>'+
    '<div class="hcbars">'+
      ordered.filter(p => p.hcPlan > 0).map(p =>
        '<div class="hcbar"><div class="n" title="'+esc(p.n)+'">'+esc(p.n)+'</div>'+
        '<div class="t"><i style="width:'+clamp(p.hcAloc/p.hcPlan*100,0,100).toFixed(1)+
        '%;background:'+PROJ_COLOR[p.id]+'"></i></div>'+
        '<div class="v">'+nf1.format(p.hcAloc)+'/'+p.hcPlan+'</div></div>').join('')+
    '</div>'+
    '<p class="card-note" style="margin:12px 0 0" title="'+esc(
      nf1.format(DOM_HC_TOTAL-hcAloc)+' HCs do departamento estão em estágio e sustentabilidade, '+
      'fora do mapa de projetos.\nBase: alocação de colaboradores de '+DATA_ALOC.slice(0,5)+
      ', período 2026M09 — '+ALOC.length+' pessoas somando '+nf2.format(DOM_HC_TOTAL)+' HC no DOM.')+
    '"><b>'+ALOC.length+'</b> pessoas · <b>'+nf2.format(DOM_HC_TOTAL)+'</b> HC no DOM · '+
    nf1.format(DOM_HC_TOTAL-hcAloc)+' fora do mapa de projetos</p>';

  return nav + '<div class="pane-intro"><h2>Carteira de projetos do DOM</h2></div>'+

    domScorecards()+

    '<div class="sec-title"><span class="odot"></span>Duração dos projetos em execução</div>'+
    '<div class="card">'+ganttBlock()+'</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Planejado x outlook por projeto</div>'+
    domPlanOutlook('svgDomPO2')+

    '<div class="two-col wide">'+
      '<div><div class="sec-title"><span class="odot"></span>Realizado 2026 x outlook 2026</div>'+
      '<div class="card"><p class="card-note">Execução dentro do exercício corrente.</p>'+
        progressBars(ordered.map(p => ({n:p.n, v:p.real, ref:p.out26, c:PROJ_COLOR[p.id]})), {total:'Total DOM'})+
      '</div></div>'+
      '<div><div class="sec-title"><span class="odot"></span>Realizado x outlook — total do projeto</div>'+
      '<div class="card"><p class="card-note">Execução sobre o ciclo completo do contrato, do início ao encerramento previsto.</p>'+
        progressBars(ordered.map(p => ({n:p.n, v:p.realTot, ref:p.out, c:PROJ_COLOR[p.id]})), {total:'Total DOM'})+
      '</div></div>'+
    '</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Headcount — alocação DOM (Set/2026)</div>'+
    '<div class="card">'+hcCard+'</div>'+

    blocoAlocDom()+

    blocoAlocacao()+

    '<div class="sec-title sp"><span class="odot"></span>Tabela — projetos vigentes</div>'+
    '<div class="card"><div class="tblwrap"><table class="wide">'+
      '<thead><tr><th>Projeto</th><th>Período</th><th>Planejado</th><th>Outlook</th><th>Outlook 2026</th>'+
      '<th>Realizado 2026</th><th>Exec. 2026</th><th>Exec. total</th><th>HC</th><th>Status</th></tr></thead><tbody>'+
      ordered.map(p => '<tr><td>'+esc(p.n)+'<small>'+esc(p.cli)+' · '+esc(p.lider)+'</small></td>'+
        '<td>'+p.ini+' – '+p.fim+'<small>'+timePct(p.ini,p.fim)+'% decorrido</small></td>'+
        '<td>'+comp(p.plan)+'</td><td>'+comp(p.out)+'</td><td>'+comp(p.out26)+'</td><td>'+comp(p.real)+'</td>'+
        '<td>'+pctf(p.real/p.out26*100)+'</td><td>'+pctf(p.realTot/p.out*100)+'</td>'+
        '<td>'+nf1.format(p.hcAloc)+(p.hcPlan?' / '+p.hcPlan:'')+'</td>'+
        '<td>'+pillFlag(p.st.prazo === 'warn' && p.st.custo === 'warn' ? 'risk'
                      : (p.st.prazo === 'warn' || p.st.custo === 'warn') ? 'warn' : 'ok')+'</td></tr>').join('')+
      '<tr class="sumrow"><td>Total — '+PROJ.length+' projetos vigentes</td><td>—</td><td>'+comp(sum('plan'))+'</td>'+
      '<td>'+comp(sum('out'))+'</td><td>'+comp(out26)+'</td><td>'+comp(real)+'</td>'+
      '<td>'+pctf(real/out26*100)+'</td><td>'+pctf(realTot/outTot*100)+'</td>'+
      '<td>'+nf1.format(hcAloc)+' / '+nf0.format(hcPlan)+'</td><td></td></tr>'+
      '</tbody></table></div>'+
    '</div>';
}

/* ═══ ABA 4 — SG&A (com filtro por centro de custo) ════════════════════════ */
let sgaSel = null;   // null = todos os centros de custo

function sgaView(){
  if (!sgaSel) return Object.assign({}, SGA.total, {nome:'Todos os centros de custo', ext:null});
  const c = SGA.ccs.find(x => x.sheet === sgaSel);
  return Object.assign({}, c, {nome:c.curto});
}

function renderSga(){
  const ccs = SGA.ccs.slice().sort((a,b) => b.plan - a.plan);
  const v = sgaView();
  const filtrado = !!sgaSel;
  const selIdx = filtrado ? ccs.findIndex(c => c.sheet === sgaSel) : -1;

  lineChartSga(v);
  vGroupedBars('svgSgaPO', {
    labels: ccs.map(c => c.curto),
    a: { name:'Planejado', color:'#1565C0', data: ccs.map(c => c.plan) },
    b: { name:'Outlook',   color:'#F7941D', data: ccs.map(c => c.out)  },
    diffs: ccs.map(c => c.desvio),
    diffMin: 100000, diffMinLabel: 'R$ 0,1 mi',
    unit: 'Mi R$', selected: selIdx,
    tick: x => nf1.format(x/1e6),
    top:  x => nf2.format(x/1e6),
    fmt:  x => brl(x),
    diffFmt: d => smi2(d/1e6)
  });

  /* ⚠️ O MÊS DO "REALIZADO" SAI DO DADO, nunca escrito à mão (09/10/2026). Ele
     estava fixo em "Jan–Ago" em três lugares — dois aqui e um no deck — e a PEA
     Internos fechou setembro: o cartão dizia Jan–Ago sobre uma soma de nove
     meses, e a curva ao lado já desenhava o verde até Set. Número certo com
     rótulo velho é pior que número velho: quem lê não tem como desconfiar.
     `SGA.closed` é quantos meses fecharam e `SGA.meses` são os nomes deles. */
  const rotYtd = (() => {
    const m = SGA.meses || [], n = SGA.closed || 0;
    if (!n || !m.length) return 'Realizado no ano';
    return n === 1 ? 'Realizado em ' + m[0] : 'Realizado ' + m[0] + '–' + m[Math.min(n, m.length) - 1];
  })();

  const chips = '<div class="chips"><span class="chiplab">Centro de custo</span>'+
    '<button class="chip" data-cc="" aria-pressed="'+(!filtrado)+'" type="button"><span class="sw"></span>Todos</button>'+
    ccs.map(c => '<button class="chip" data-cc="'+c.sheet+'" aria-pressed="'+(sgaSel===c.sheet)+'" type="button">'+
      '<span class="sw"></span>'+esc(c.curto)+'</button>').join('')+
    '</div>';

  return '<div class="pane-intro"><h2>SG&amp;A — projetos internos e centros de custo</h2></div>'+

    '<div class="metrics-grid">'+
      mcard({lead:true, v:comp(v.out), l:'Outlook 2026',
             t:'Quanto se espera gastar no ano inteiro: o que já foi executado '+
               'mais o que ainda está previsto até dezembro.'})+
      mcard({v:comp(v.plan), l:'Planejado 2026', cls:'neutral',
             t:'O orçamento aprovado para o ano. É o alvo contra o qual o '+
               'outlook e o realizado se medem.'})+
      mcard({v:(Math.abs(v.desvio)<1 ? '—' : scomp(v.desvio)), l:'Desvio projetado', cls:dcls(v.desvio)||'neutral',
             t:'O quanto o outlook do ano se afasta do orçamento: outlook menos '+
               'planejado.\n\nTailspin é gasto acima do aprovado; negativo é '+
               'economia projetada.',
             x:spctf(v.desvioPct)+' &nbsp;'+pillOf(v.desvioPct)})+
      mcard({v:comp(v.realYtd), l:rotYtd, cls:'neutral',
             t:'O que já foi efetivamente gasto nos meses que a PEA fechou.'})+
      mcard({v:pctf(v.realYtd/v.plan*100), l:'Execução do orçamento', cls:'neutral',
             t:'Quanto do orçamento do ano já foi consumido.\n\nCompara-se com a '+
               'fração do ano já decorrida: executar bem acima dela é gasto '+
               'adiantado, bem abaixo é orçamento parado.',
             meter: v.realYtd/v.plan*100, mg:true})+
    '</div>'+
    chips+
    (filtrado ? '<p class="card-note" style="margin:-6px 0 14px">Indicadores e curva mensal filtrados por <b>'+esc(v.nome)+
      '</b> ('+esc(v.ext)+'). O gráfico de barras e a tabela seguem mostrando todos os centros de custo, com este em destaque.</p>' : '')+

    '<div class="sec-title"><span class="odot"></span>Curva mensal — planejado, outlook e realizado</div>'+
    '<div class="card">'+
      legend([{n:'Planejado',c:'#1565C0',dash:true},{n:'Outlook (YTD+YTG)',c:'#F7941D',line:true},{n:'Realizado — meses fechados',c:'#2E7D32',line:true}])+
      '<div class="chartbox"><svg id="svgMo" role="img" aria-label="Curva mensal de planejado, outlook e realizado do SG&amp;A em 2026"></svg>'+
      '<div class="tip" id="tipMo"></div></div>'+
      '<p class="card-note" style="margin:10px 0 0">Área sombreada: projeção.</p>'+
    '</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Planejado x outlook por centro de custo</div>'+
    '<div class="card">'+
      legend([{n:'Planejado',c:'#1565C0'},{n:'Outlook',c:'#F7941D'}])+
      '<div class="chartbox"><svg id="svgSgaPO" role="img" aria-label="Planejado e outlook por centro de custo"></svg></div>'+
    '</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Execução do outlook por centro de custo</div>'+
    '<div class="card">'+
      /* ⚠️ A referência é a fração do exercício ATÉ O FECHAMENTO DA PEA, e por
         isso sai de `SGA.closed` e não do calendário: aqui o que se compara é o
         realizado da PEA, que vai até o mês que ela fechou — não até hoje. */
      '<p class="card-note">Realizado contra o outlook · referência <b>'+
      pctf((SGA.closed||0)/12*100)+'</b>, a fração do exercício até o '+
      'fechamento de '+esc(SGA.fechamento||'—')+'.</p>'+
      progressBars(ccs.slice().sort((a,b) => (b.realYtd/b.out) - (a.realYtd/a.out))
        .map(c => ({n:c.curto, v:c.realYtd, ref:c.out})), {total:'Total SG&A'})+
    '</div>'+

    '<div class="sec-title sp"><span class="odot"></span>Tabela — centros de custo</div>'+
    '<div class="card"><div class="tblwrap"><table class="wide">'+
      '<thead><tr><th>Centro de custo</th><th>Planejado</th><th>Outlook</th><th>Desvio</th><th>Desvio %</th>'+
      '<th>'+esc(rotYtd)+'</th><th>Exec. vs planejado</th><th>Status</th></tr></thead><tbody>'+
      ccs.map(c => '<tr'+(sgaSel===c.sheet?' class="sel"':'')+'><td>'+esc(c.curto)+'<small>'+esc(c.ext)+'</small></td>'+
        '<td>'+brl(c.plan)+'</td><td>'+brl(c.out)+'</td>'+
        '<td class="'+dcls(c.desvio)+'">'+(Math.abs(c.desvio)<1?'—':scomp(c.desvio))+'</td>'+
        '<td class="'+dcls(c.desvioPct)+'">'+(Math.abs(c.desvioPct)<0.05?'—':spctf(c.desvioPct))+'</td>'+
        '<td>'+brl(c.realYtd)+'</td><td>'+pctf(c.realYtd/c.plan*100)+'</td><td>'+pillOf(c.desvioPct)+'</td></tr>').join('')+
      '<tr class="sumrow"><td>Total SG&amp;A</td><td>'+brl(SGA.total.plan)+'</td><td>'+brl(SGA.total.out)+'</td>'+
      '<td class="'+dcls(SGA.total.desvio)+'">'+scomp(SGA.total.desvio)+'</td>'+
      '<td class="'+dcls(SGA.total.desvioPct)+'">'+spctf(SGA.total.desvioPct)+'</td>'+
      '<td>'+brl(SGA.total.realYtd)+'</td><td>'+pctf(SGA.total.realYtd/SGA.total.plan*100)+'</td>'+
      '<td>'+pillOf(SGA.total.desvioPct)+'</td></tr>'+
      '</tbody></table></div></div>';
}

/* ═══ ABA 4b — PROJETOS INCENTIVADOS (grupo ATIVOS da PEA) ══════════════════
   Pedido do Fábio (28/10/2026): *"uma aba com todos esses projetos incentivados
   ativos, exportando sempre a última extensão vigente de cada"*, e *"uma tabela
   igualzinho a Tabela — centros de custo da aba SG&A"*.

   ⚠️ A TABELA É A MESMA FUNÇÃO DE LEITURA, não uma cópia parecida. As duas abas
   leem PEAs, que têm a mesma forma de aba, e por isso o `gen_proj_ativos.py`
   devolve os mesmos campos do `gen36_sga.py` (plan, out, desvio, desvioPct,
   realYtd). Um `<tr>` escrito duas vezes divergiria na primeira coluna nova —
   é a lição do `linhasVagas` do DRH.

   ⚠️ E "ATIVO" É CLASSIFICAÇÃO DO PROPHIX, não nossa: a dimensão Projeto PEA
   vem agrupada entre os separadores ATIVOS e INATIVOS, e é isso que o
   `baixar_prophix.js` lê. Projeto que mudar de grupo entra ou sai da aba
   sozinho (regra 3). */
function rotuloRealizado(d){
  /* ⚠️ O MÊS SAI DO DADO, nunca escrito à mão — a lição de 09/10/2026, em que
     "Jan–Ago" sobreviveu ao fechamento de setembro em três lugares. */
  const m = d.meses || [], n = d.closed || 0;
  if (!n || !m.length) return 'Realizado no ano';
  return n === 1 ? 'Realizado em ' + m[0] : 'Realizado ' + m[0] + '–' + m[Math.min(n, m.length) - 1];
}

/* ⚠️ `null` É AUSÊNCIA, E AUSÊNCIA IMPRIME "—" — nunca zero. Nove dos dezenove
   projetos vêm com `#VALUE!` na coluna de Outlook da própria PEA; tratá-los
   como zero daria "desvio −100%" num projeto que ninguém disse que vai gastar
   menos. A coluna de Outlook continua fechando com o total porque quem não tem
   não soma nada; o que não dá para calcular é o DESVIO do total, e ele também
   sai "—". */
function celNum(v, fmt, cls){
  if (v === null || v === undefined) return '<td class="muted">—</td>';
  return '<td'+(cls?' class="'+cls(v)+'"':'')+'>'+fmt(v)+'</td>';
}

/* ⚠️ A LINHA DE TOTAL PODE SOMAR DUAS POPULAÇÕES, e aí ela tem de dizer qual é
   cada uma. Com nove projetos sem outlook na origem, o Planejado soma 19 e o
   Outlook soma 10, lado a lado, na mesma linha: quem lê subtrai os dois e acha
   erro. O "—" do desvio avisa que a conta não dá, mas não diz por quê — é o
   `outNota` que diz, com a contagem embaixo do próprio número (regra 4). */
function tabelaPea(linhas, total, rotCol, rotYtd, rotTotal){
  const linha = (c, sum) =>
    '<tr'+(sum?' class="sumrow"':'')+'><td>'+esc(c.curto)+
      (sum ? '' : '<small>'+esc(c.ext||'')+(c.periodo ? ' · '+esc(c.periodo) : '')+'</small>')+'</td>'+
    '<td>'+brl(c.plan)+'</td>'+
    (sum && c.outNota ? '<td>'+brl(c.out)+'<small>'+esc(c.outNota)+'</small></td>' : celNum(c.out, brl))+
    celNum(c.desvio, v => Math.abs(v)<1 ? '—' : scomp(v), dcls)+
    celNum(c.desvioPct, v => Math.abs(v)<0.05 ? '—' : spctf(v), dcls)+
    '<td>'+brl(c.realYtd)+'</td>'+
    '<td>'+(c.plan?pctf(c.realYtd/c.plan*100):'—')+'</td>'+
    '<td>'+(c.desvioPct===null||c.desvioPct===undefined ? '' : pillOf(c.desvioPct))+'</td></tr>';

  return '<div class="card"><div class="tblwrap"><table class="wide">'+
    '<thead><tr><th>'+esc(rotCol)+'</th><th>Planejado</th><th>Outlook</th><th>Desvio</th><th>Desvio %</th>'+
    '<th>'+esc(rotYtd)+'</th><th>Exec. vs planejado</th><th>Status</th></tr></thead><tbody>'+
    linhas.map(c => linha(c, false)).join('')+
    linha(Object.assign({}, total, {curto: rotTotal}), true)+
    '</tbody></table></div></div>';
}

/* ⚠️ DESATIVADA EM 04/11/2026 — ninguém a chama. A aba "Projetos Incentivados"
   saiu da barra a pedido do Fábio; o nome diz isso para a próxima leitura não
   gastar tempo procurando quem a usa. Ver a nota no `TABS`. */
function renderProjADesativada(){
  const P = (PROJA.projs || []).slice().sort((a,b) => b.plan - a.plan);
  const T = PROJA.total || {};
  if (!P.length)
    return '<div class="pane-intro"><h2>Projetos Incentivados</h2></div>'+
      '<div class="card"><p class="card-note">A PEA dos projetos ativos não chegou nesta semana.</p></div>';

  /* ⚠️ RESSALVA, NÃO EXPLICAÇÃO — e por isso ela fica na tela e só aparece
     quando há o que dizer. Com 19 projetos, cada um com a sua extensão e a sua
     vigência, o fechamento PODE divergir; somar realizados de janelas
     diferentes num total só, sem avisar, é o que a regra 4 proíbe. */
  const fora = PROJA.fechamentosDiferentes || [];
  const aviso = fora.length
    ? '<p class="card-note" style="margin:-6px 0 14px">'+fora.length+
      (fora.length>1?' projetos fecham':' projeto fecha')+' em mês diferente de <b>'+
      esc(PROJA.fechamento||'—')+'</b>: '+
      fora.map(x => esc(x.nome)+' ('+esc(x.fechamento)+')').join(', ')+
      '. A coluna de realizado de cada um vai até o fechamento DELE.</p>'
    : '';

  /* ⚠️ RESSALVA DE OUTRA NATUREZA, e por isso em tarja: o número está certo
     para a extensão exportada, mas essa extensão não é mais a vigente — e a aba
     promete a vigente. A rotina exporta pelo mapa gravado e não reconfere (é o
     que torna o download de uma passada só); quem percebe é o gerador, lendo a
     linha de extensões do cabeçalho. */
  /* ⚠️ O DEFEITO É DA ORIGEM, e a tela diz isso com todas as letras. Não é
     leitura nossa que falhou: a PEA traz `#VALUE!` na coluna de Outlook desses
     projetos, e a linha YTD+YTG deles só tem o realizado. Nomear quais são é o
     que permite ao Fábio cobrar de quem mantém a PEA. */
  const semOut = (PROJA.projs||[]).filter(x => x.out === null || x.out === undefined);
  const avisoOut = semOut.length
    ? '<div class="card" style="border-color:#E2A33C;background:#FFF8F0;margin-bottom:14px">'+
      '<p class="card-note" style="margin:0"><b>'+semOut.length+' de '+(PROJA.projs||[]).length+
      ' projetos estão sem outlook na PEA</b> — a origem traz <code>#VALUE!</code> '+
      'na coluna de total do Outlook: '+semOut.map(x => esc(x.nome)).join(', ')+
      '. Eles entram na tabela com o planejado e o realizado, e com “—” no outlook.</p></div>'
    : '';

  const velhas = PROJA.extensaoVelha || [];
  const avisoExt = velhas.length
    ? '<div class="card" style="border-color:#E2A33C;background:#FFF8F0;margin-bottom:14px">'+
      '<p class="card-note" style="margin:0"><b>Mapa de extensões desatualizado.</b> '+
      velhas.map(x => esc(x.nome)+' está na extensão '+String(x.exportada).padStart(2,'0')+
        ' e a vigente é a '+String(x.vigente).padStart(2,'0')).join('; ')+
      '. Os valores abaixo são os da extensão exportada.</p></div>'
    : '';

  return '<div class="pane-intro"><h2>Projetos Incentivados — os ativos da PEA</h2></div>'+

    '<div class="metrics-grid">'+
      mcard({lead:true, v:comp(T.out),
             l:'Outlook '+(PROJA.ano||'')+(T.semOutlook?' · '+(P.length-T.semOutlook)+' de '+P.length:''),
             t:'Quanto se espera gastar no exercício nos projetos ativos.'+
               (T.semOutlook?' Soma apenas os '+(P.length-T.semOutlook)+' projetos cuja PEA '+
                'traz outlook: nos outros a origem vem com #VALUE!.':'')})+
      mcard({v:comp(T.plan), l:'Planejado '+(PROJA.ano||''), cls:'neutral',
             t:'O que o orçamento das extensões vigentes previu para o exercício, '+
               'nos 12 meses de '+(PROJA.ano||'')+' que cada extensão cobre.'})+
      mcard({v:(T.desvio===null||T.desvio===undefined)?'—':scomp(T.desvio), l:'Desvio',
             cls:(T.desvio===null||T.desvio===undefined)?'neutral':dcls(T.desvio),
             t:(T.desvio===null||T.desvio===undefined)
               ? 'Não calculado: parte dos projetos está sem outlook na PEA, e o '+
                 'desvio seria o plano de todos menos o outlook de alguns.'
               : 'Outlook menos planejado. Tailspin é gasto acima do orçado.'})+
      mcard({v:comp(T.realYtd), l:rotuloRealizado(PROJA),
             t:'O que já foi executado até o mês de fechamento da PEA.',
             meter: T.plan ? T.realYtd/T.plan*100 : 0, mg:true})+
    '</div>'+
    avisoExt+
    avisoOut+
    aviso+

    '<div class="sec-title sp"><span class="odot"></span>Tabela — projetos incentivados</div>'+
    tabelaPea(P, T.semOutlook
        ? Object.assign({}, T, {outNota:'soma '+(P.length-T.semOutlook)+' de '+P.length+' projetos'})
        : T,
      'Projeto', rotuloRealizado(PROJA), 'Total dos '+P.length+' ativos')+

    '<p class="card-note">Fonte: PEA Incentivados do Prophix, grupo <b>ATIVOS</b>, '+
    'com a <b>última extensão</b> de cada projeto — a classificação e a extensão '+
    'vigente são da própria PEA. Fechamento '+esc(PROJA.fechamento||'—')+'.'+
    ((PROJA.semDados||[]).length ? ' Fora da tabela: '+
      (PROJA.semDados||[]).map(esc).join(', ')+' — a extensão vigente não alcança '+
      (PROJA.ano||'o exercício')+'.' : '')+
    ((PROJA.semTotal||[]).length ? ' <b>Sem bloco "Total de Gastos"</b>: '+
      (PROJA.semTotal||[]).map(esc).join(', ')+'.' : '')+
    '</p>';
}

function bindSgaChips(){
  document.querySelectorAll('#pane-sga [data-cc]').forEach(b => {
    b.onclick = () => {
      const cc = b.dataset.cc || null;
      sgaSel = (cc && cc === sgaSel) ? null : cc;
      const pane = document.getElementById('pane-sga');
      pane.innerHTML = renderSga();
      bindSgaChips();
      drawCharts(pane);
    };
  });
}

/* ═══ ABA 5 — ÁREAS DE APOIO ═══════════════════════════════════════════════ */
/* ═══ DRH ══════════════════════════════════════════════════════════════════
   Os scorecards do quadro são usados em dois lugares — na Visão geral e na
   subaba Quadro da aba DRH — então moram numa função só. */
/* data ISO da planilha -> dd/mm/aaaa. dbrDate espera um Date; aqui a fonte é
   sempre a string do JSON da rampa. */
const isoBr = d => d ? d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4) : '—';

/* ═══ A rampa na Visão geral ═══════════════════════════════════════════════
   Três números, na mesma definição da aba DRH: em andamento é tudo que não foi
   fechado com contratação nem cancelado, incluindo as antecipadas. */
/* ═══ A rampa na Visão geral ═══════════════════════════════════════════════
   Uma coluna por cliente com vaga aberta, em POSIÇÕES — que é o que vira
   contratação. A parte de baixo é o que já tem requisição na Gupy; a de cima,
   o que foi antecipado. Sob cada nome vai o nº de vagas (requisições), porque
   é a diferença entre os dois números que confunde: uma requisição pode pedir
   várias pessoas, e uma só da Fabrikam pede doze. */
function rampaAbertas(){
  const A = vagasAbertas(); if (!A) return '';
  const linhas = A.linhas.slice().sort((a,b) => b.tot - a.tot);
  return '<div class="sec-title"><span class="odot"></span>Vagas abertas por cliente'+
    '<span class="nn-tag" style="color:var(--ink3)">'+A.vagas+' vagas · '+
    A.ante+' antecipadas</span></div>'+
    '<div class="card">'+
      vStackBars('svgAbertas', {
        alt:'Vagas abertas por cliente, separando o que já tem requisição na Gupy do que foi antecipado',
        unit:'vagas',
        rows: linhas.map(c => ({
          rot: c.cli,
          segs: [{n:'com requisição na Gupy', v:c.tot - c.ante, c:'#1565C0'},
                 {n:'antecipadas', v:c.ante, c:'#6A3FBF'}],
        })),
      })+
      '<div class="legend" style="margin:6px 0 0">'+
        '<span class="lg"><i class="key" style="background:#1565C0"></i>Com requisição na Gupy</span>'+
        '<span class="lg"><i class="key" style="background:#6A3FBF"></i>Antecipada — trabalhada antes de a requisição sair</span>'+
      '</div>'+
      '<p class="card-note" style="margin:10px 0 0;max-width:none">Cada barra é uma contagem de '+
      '<b>vagas</b> — requisições abertas na Gupy com status <b>Em aprovação</b>, <b>Publicada</b>, '+
      '<b>Publicada Não Listada</b> ou <b>Antecipação de Rampa</b>, mais as '+A.ante+' antecipadas, '+
      'que ainda não têm requisição. Congeladas, reprovadas e encerradas sem contratação ficam de '+
      'fora. O detalhe de cada uma está na aba <b>DRH</b>, subaba <b>Vagas</b>.</p>'+
    '</div>';
}
/* ═══ Quadro de pessoal ═════════════════════════════════════════════════════
   ⚠️ TUDO SAI DA BASE DE RH desde 25/09/2026 — decisão do Fábio: "os números
   precisam bater". Antes o quadro era um bloco escrito à mão (`DRH.total` e
   companhia) e nenhuma parcela fechava com nenhum total: 564 de headcount com
   516+50=566 de diretos+indiretos e 474+88=562 de CLTs+estagiários. Agora é uma
   fonte só — a mesma que desenha os três gráficos da subaba "RHs em
   departamentos" —, então cartão e gráfico não têm como discordar.

   O que a base responde e o que não responde:
     total, estagiários, doutores, doutorandos, mestres, mestrandos → sim
     CLT                → derivado: a base não traz tipo de contrato, só dá para
                          afirmar "não é estagiário". O cartão diz isso.
     diretos/indiretos  → NÃO. Não existe na base, e na de alocação a mesma
                          pessoa tem projeto Direto e Indireto ao mesmo tempo:
                          não é recorte de headcount. Os dois cartões saíram. */
/* Diretos e indiretos, da base de "Alocações de RHs no Tempo" (pedido do Fábio,
   25/09/2026). São contados SÓ entre quem está no cadastro, e por isso fecham
   com o headcount: 510 + 41 + 3 + 8 = 562 em 25/09/2026.

   ⚠️ O MÊS NÃO É O CORRENTE, E NÃO PODE SER. A partição `Indireto` do Power BI
   só trouxe ago/26 — de set/26 em diante ela vem inteira zerada. Lido no mês
   corrente, "indiretos" daria ZERO sem nada acusar. Por isso a leitura procura
   o mês MAIS RECENTE da janela que tenha alguma alocação indireta, e o painel
   imprime qual foi. Sem nenhum, devolve null e os cartões saem "n/d". */
/* ⚠️ A TITULAÇÃO SAI DAQUI TAMBÉM, e de propósito (pedido do Fábio, 02/10/2026):
   doutores, doutorandos, mestres e mestrandos contam SÓ quem está alocado como
   RH direto. Fazer essa contagem noutro lugar criaria uma SEGUNDA definição de
   "direto", e o dia em que as duas divergissem ninguém saberia qual está certa.
   É o mesmo mês, o mesmo recorte e a mesma passada.
   Quem está em projeto Direto E Indireto no mesmo mês fica de fora dos dois
   (`ambos`), como já ficava do cartão "RHs diretos".

   ⚠️ O DENOMINADOR DEIXOU DE SER "TODOS OS DIRETOS" EM 13/10/2026 (Fábio): é o
   **pesquisador** — colaborador a partir de júnior, em alocação direta, com
   formação completa (a partir de graduado). As duas primeiras condições vêm
   marcadas de fábrica em `p.pq` (régua explícita no `gen_rh.py`, que grita o
   valor que não souber classificar); a terceira é a alocação, que só existe
   aqui. Por isso `pesq` sai desta mesma passada, e não de uma segunda contagem.
   O NUMERADOR ANDA JUNTO: doutor que não é pesquisador sairia do numerador sem
   estar no denominador, e a porcentagem passaria de 100 sem ninguém entender.
   Hoje isso move um número — uma Trainee mestranda, que sai dos mestrandos. */
function drhDiretos(){
  if (typeof RHA === 'undefined' || !RHA || !RHA.pessoas) return null;
  if (typeof RH === 'undefined' || !RH || !RH.pessoas) return null;
  const forma = {}, pq = {};
  RH.pessoas.forEach(p => { forma[p.nome] = p.form || ''; pq[p.nome] = !!p.pq; });
  const rot = RHA.rotulos || [];
  let mes = -1;
  for (let i = rot.length - 1; i >= 0; i--) {
    if (RHA.pessoas.some(p => p.p.some(pr => pr.t === 'Indireto' && pr.a[i] > 0))) { mes = i; break; }
  }
  if (mes < 0) return null;
  let so = {Direto:0, Indireto:0}, ambos = 0, semNoMes = 0, naMatriz = 0, pesq = 0;
  const form = {}, formP = {};
  RHA.pessoas.forEach(p => {
    if (!(p.n in forma)) return;
    naMatriz++;
    const t = new Set(p.p.filter(pr => pr.a[mes] > 0).map(pr => pr.t));
    if (t.has('Direto') && t.has('Indireto')) ambos++;
    else if (t.has('Direto')) {
      so.Direto++;
      const f = forma[p.n]; if (f) form[f] = (form[f] || 0) + 1;
      if (pq[p.n]) { pesq++; if (f) formP[f] = (formP[f] || 0) + 1; }
    }
    else if (t.has('Indireto')) so.Indireto++;
    else semNoMes++;
  });
  return {mes:rot[mes], dir:so.Direto, ind:so.Indireto, ambos:ambos, form:form,
          pesq:pesq, formP:formP,
          semNoMes:semNoMes, semAlocacao:RH.meta.total - naMatriz};
}

function drhScorecards(){
  const M = (typeof RH !== 'undefined' && RH && RH.meta) ? RH.meta : null;
  if (!M) return '<div class="vazio">Base de RH não carregada.</div>';
  const nForm = k => {
    const f = (RH.form || []);
    return ((Array.isArray(f) ? f.find(x => x.k === k) : null) || {}).n || 0;
  };
  const T = M.total;
  const D = drhDiretos();
  /* ⚠️ SEM `meter` (Fábio, 03/10/2026): a barrinha do rodapé saiu dos oito
     cartões do quadro. Ela repetia, em 7px de altura, a mesma porcentagem que a
     linha logo acima já escreve — e era ela que obrigava o conteúdo a caber na
     metade de cima do cartão, deixando o resto vazio. Sem a barra, o cartão é
     número + rótulo + porcentagem, e o corpo cresce para ocupar o espaço. */
  const card = (v, l, x, t) => mcard({v:int(v), l:l, cls:'neutral', t:t,
                                      x:x || (pctf(v/T*100)+' do quadro')});
  const cardD = (v, l, x, t) => v == null
    ? mcard({v:'n/d', cls:'pend', l:l, t:t,
             x:'a base de alocação não trouxe alocação indireta'})
    : card(v, l, x, t);

  /* ⚠️ TITULAÇÃO É SOBRE OS PESQUISADORES, não sobre o quadro nem sobre todos os
     diretos (Fábio, 13/10/2026). O cartão DIZ qual é a base em cada caso — e por
     isso pode mudar de base sem enganar: sem o cruzamento com a alocação ele cai
     para os pesquisadores do quadro, e sem a régua cai para o quadro inteiro,
     escrevendo o que está contando das três vezes. Número que troca de
     denominador em silêncio é pior do que número ausente (regra 5). */
  const R = (RH.meta && RH.meta.pesq) || null;
  const notaPesq = 'Pesquisador: colaborador a partir de júnior, em alocação direta, '+
    'com formação completa (a partir de graduado).'+
    (R ? ' Senioridades: '+R.senioridades.join(', ')+'. Formações: '+R.formacoes.join(', ')+'.' +
         (R.naoClassificadas && R.naoClassificadas.length
            ? ' ⚠️ Fora da régua, e por isso fora do denominador: '+R.naoClassificadas.join('; ')+'.'
            : '')
       : '');
  /* ⚠️ O HINT ABRE PELO QUE O CARTÃO É, e só depois define o denominador
     (Fábio, 15/10/2026). "Doutorando" e "Doutor" são coisas diferentes, e o
     rótulo sozinho não diz se a titulação está concluída ou em curso. */
  const O_QUE_E = {
    'Doutorado':   'Pesquisadores que já concluíram o doutorado.',
    'Doutorando':  'Pesquisadores com o doutorado em curso, ainda sem defesa.',
    'Mestrado':    'Pesquisadores que já concluíram o mestrado.',
    'Mestrando':   'Pesquisadores com o mestrado em curso, ainda sem defesa.',
  };
  const cardF = (k, l) => {
    const dica = (O_QUE_E[k] ? O_QUE_E[k] + '\n\n' : '') + notaPesq;
    if (D && D.pesq) {
      const v = D.formP[k] || 0;
      return mcard({v:int(v), l:l, cls:'neutral', t:dica,
                    x:pctf(v/D.pesq*100)+' dos '+int(D.pesq)+' pesquisadores'});
    }
    /* reserva 1: sem a base de alocação não dá para aplicar "alocação direta",
       mas as outras duas condições estão no cadastro e continuam valendo */
    const P = (RH.pessoas || []).filter(p => p.pq);
    if (P.length) {
      const v = P.filter(p => p.form === k).length;
      return mcard({v:int(v), l:l, cls:'neutral', t:dica,
                    x:pctf(v/P.length*100)+' dos '+int(P.length)+' pesquisadores do quadro'});
    }
    /* ⚠️ reserva 2: aqui o denominador é o QUADRO, então o hint não pode dizer
       "pesquisadores" — seria trocar de população sem avisar (regra 5). */
    return card(nForm(k), l, null,
      'Pessoas do quadro ' + (/ando$/.test(k) ? 'com o ' + k.toLowerCase().replace(/ando$/, 'ado') +
        ' em curso.' : 'que já concluíram o ' + k.toLowerCase() + '.') +
      '\n\nSem a régua de pesquisador, o denominador cai para o quadro inteiro.');
  };

  /* A ORDEM DO MARKUP É A ORDEM DA GRADE (4 colunas, 2 linhas, o cartão grande
     ocupando a coluna 1 nas duas). Linha 1 termina em Doutores · Doutorandos e
     linha 2 em Mestres · Mestrandos, que é o pareamento pedido: titulação
     concluída ao lado da em curso. Mexer na ordem aqui desfaz o par. */
  return '<div class="sgrid q5">'+
    /* o cartão grande ficou só com o número e o rótulo (Fábio, 02/10/2026): a
       linha que repetia "472 CLTs e 90 estagiários" dizia o que os dois cartões
       ao lado já dizem */
    mcard({tall:true, lead:true, v:int(T), l:'Headcount total',
           t:'Todas as pessoas do quadro da unidade de Manaus, em qualquer '+
             'vínculo: CLTs e estagiários.'})+
    /* ── linha 1: contrato · alocação · titulação concluída e em curso ── */
    card(M.naoEstagiarios, 'CLTs', pctf(M.naoEstagiarios/T*100)+' do quadro',
      'Quem está no quadro com contrato efetivo, por oposição a estágio.\n\n'+
      'A base de RH não traz o tipo de contrato: o que dá para afirmar é que '+
      'estas pessoas não são estagiárias, e é isso que o cartão conta.')+
    cardD(D && D.dir, 'RHs diretos', D ? pctf(D.dir/T*100)+' do quadro · em '+D.mes : '',
      'Pessoas alocadas em projetos que o cliente paga — é a mão de obra que '+
      'gera receita.\n\nQuem está só em atividade de apoio aparece no cartão de '+
      'indiretos; quem está nos dois no mesmo mês não entra em nenhum dos dois.')+
    cardF('Doutorado', 'Doutores')+
    cardF('Doutorando', 'Doutorandos')+
    /* ── linha 2, na mesma ordem de coluna ── */
    card(M.estagiarios, 'Estagiários', pctf(M.estagiarios/T*100)+' do quadro',
      'Quem está na casa em contrato de estágio — em geral dois anos, ao fim '+
      'dos quais pode ser efetivado como CLT.')+
    cardD(D && D.ind, 'RHs indiretos', D ? pctf(D.ind/T*100)+' do quadro · em '+D.mes : '',
      'Pessoas alocadas em atividades de apoio, que sustentam a operação mas '+
      'não são faturadas a um cliente.')+
    cardF('Mestrado', 'Mestres')+
    cardF('Mestrando', 'Mestrandos')+
  '</div>';
}

/* Quadro de pessoal, vagas e destaques — o que vinha do Weekly Report do DRH e
   morava em Áreas de Apoio. Virou a primeira subaba da aba DRH. */
/* ═══ Vagas abertas, pela planilha de rampa ════════════════════════════════
   Antes esta tabela vinha do Weekly Report do DRH, que traz um resumo digitado
   à mão por cliente. A planilha de rampa tem a mesma informação por requisição,
   com modalidade e data — mais fina e sempre na data da extração. As três
   famílias de estágio da planilha (regular, temporário e obrigatório) entram
   numa coluna só; bolsista tem coluna própria porque não é estágio nem CLT. */
/* ⚠️ A AGREGAÇÃO MORA NO MÓDULO DA RAMPA desde 04/10/2026 (`RAMPA.abertas`).
   Ela existia aqui também, e eram duas contas da mesma coisa: quando as tabelas
   passaram a responder ao filtro — o que só o módulo sabe fazer — manter a
   segunda cópia seria garantir que as duas telas divergissem no primeiro
   ajuste. Esta função ficou como atalho para quem só quer o total do painel. */
function vagasAbertas(){
  return window.RAMPA && RAMPA.abertas ? RAMPA.abertas() : null;
}

/* ═══ Contratações na Visão geral (pedido do Fábio, 02/10/2026) ══════════════
   Os mesmos quatro cartões do fim da subaba Rampa, aqui em 2×2 e com a BASE
   INTEIRA — esta subaba não tem filtro, então o número é o do ano todo.

   ⚠️ A CONTA NÃO É REESCRITA AQUI. `RAMPA.contratacoes()` é a mesma função que
   desenha os cartões da subaba Rampa; se ela mudar, os dois lugares mudam
   juntos. Dois totais de contratação divergindo entre duas subabas do mesmo
   painel é o tipo de coisa que quem lê trata como erro — e estaria certo.

   O markup repete o `.kpi` da rampa de propósito: são os mesmos cartões, e o
   CSS deles já está escopado em `#pane-drh`, onde esta subaba também vive. */
function drhContratacoes(){
  if (!window.RAMPA || !RAMPA.contratacoes) return null;
  const fech = RAMPA.fechadas();
  const C = RAMPA.contratacoes(fech);
  const p = (n, d) => d ? pctf(n/d*100) : '—';
  /* Seis cartões, 3×2 (Fábio, 02/10/2026). Os bolsistas ganharam cartão próprio
     no lugar da frase que os explicava — e com isso CLT + estágio + bolsista
     fecha exatamente o total, que é o que a frase vinha dizer. */
  const kpis = [
    {n:int(C.tot), l:'Total de contratações', d:'vagas fechadas na base', c:'f',
     t:'Vagas da rampa que terminaram com alguém contratado, no ano inteiro.\n\n'+
       'CLT, estágio e bolsa somados fecham exatamente este total.'},
    {n:int(C.clt), l:'CLTs contratados',      d:p(C.clt, C.tot)+' das contratações', c:'',
     t:'Quem entrou com contrato efetivo, por oposição a estágio e bolsa.'},
    {n:int(C.est), l:'Estagiários contratados', d:p(C.est, C.tot)+' das contratações', c:'',
     t:'Quem entrou em contrato de estágio — regular, temporário ou obrigatório.'},
    /* ⚠️ A EXPLICAÇÃO DOS DENOMINADORES VIROU TOOLTIP (Fábio, 03/10/2026). Ela
       estava num parágrafo embaixo dos cartões, e num painel executivo ninguém
       lê parágrafo. Sai da tela mas não do painel: quem estranhar o número passa
       o mouse e acha a conta, que é o que a regra 4 exige. */
    {n:int(C.efet), l:'Estagiários efetivados',
     d:C.totEst ? p(C.efet, C.totEst)+' dos '+int(C.totEst)+' estagiários do quadro'
                : 'base de RH não carregada', c:'a',
     t:'Estagiários da casa que, ao fim do estágio, foram contratados como CLT.\n\n'+
       'A taxa é sobre o ESTOQUE de estagiários do quadro, não sobre quem entrou '+
       'no período: o estágio dura dois anos, então quem entra num ano não é '+
       'efetivado nesse mesmo ano.'},
    {n:int(C.bol), l:'Bolsistas contratados', d:p(C.bol, C.tot)+' das contratações', c:'',
     t:'Quem entrou com bolsa de pesquisa — não é estágio nem CLT, e por isso '+
       'tem cartão próprio: sem ele os dois de cima não somariam o total.'},
    /* ⚠️ denominador diferente, e o cartão diz qual — ver o comentário em
       contarContratacoes: a base de RH não tem bolsistas, então não há estoque
       para espelhar os 90 estagiários */
    /* ⚠️ O SUBTÍTULO NOMEIA A ORIGEM, e não é preciosismo: "dos 11 aproveitamentos
       de bolsista" logo abaixo de "8 bolsistas contratados" fez o Fábio perguntar
       o que eram os 11 (02/10/2026) — um denominador MAIOR que o cartão de cima,
       o que se lê como erro. Os conjuntos não se contêm: 8 é por MODALIDADE
       (entrou como bolsista) e 11 é por ORIGEM (veio de bolsa). A nota abaixo
       imprime a conta inteira. */
    {n:int(C.bolEfet), l:'Bolsistas efetivados',
     d:C.bolApr ? p(C.bolEfet, C.bolApr)+' das '+int(C.bolApr)+
                  ' com origem “Aproveitamento de Bolsista”'
                : 'sem aproveitamento de bolsista na base', c:'a',
     t:'Bolsistas da casa que foram contratados como CLT ao fim da bolsa.\n\n'+
       'O denominador é maior que o cartão ao lado porque os dois recortes não se '+
       'contêm:\n'+int(C.bol)+' entraram COMO bolsista (modalidade) e '+int(C.bolApr)+
       ' VIERAM de bolsa (origem).\n'+int(C.bolAmbos)+' estão nos dois · '+
       int(C.bolEfet)+' vieram de bolsa e entraram como CLT (é a efetivação) · '+
       int(C.bol - C.bolAmbos)+' entraram como bolsista por outra origem.\n'+
       'A base de RH não tem bolsistas, então não há estoque a usar como nos estagiários.'},
  ];
  return {C:C, cards: kpis.map(k =>
    '<div class="kpi '+k.c+'"'+(k.t ? ' title="'+esc(k.t)+'"' : '')+
    '><div class="n">'+k.n+'</div><div class="l">'+k.l+'</div>'+
    '<div class="d">'+k.d+'</div></div>').join('')};
}

/* ═══ Senioridade em SEIS faixas, agrupadas pelo Fábio (03/10/2026) ══════════
   A base traz 13 senioridades e a pizza saía com 13 fatias: cinco delas abaixo
   de 3%, indistinguíveis, e uma legenda que ocupava mais tela que o gráfico.

   ⚠️ O AGRUPAMENTO É DECISÃO DE NEGÓCIO, não nossa leitura (regra 3) — veio do
   Fábio nestes termos, e é por isso que está escrito como mapa explícito e não
   como heurística de nome. `OUTROS` é o resto por definição: senioridade nova na
   base cai nele sem quebrar nada, e aparece na legenda com o nome que a origem
   deu. A ORDEM é a da escada (Sênior → Estagiário), não a do tamanho: é assim
   que se lê um quadro de pessoal.                                            */
const SEN_GRUPO = [
  {g: 'Senior',     de: ['Senior', 'PL', 'Coordenador', 'DTL', 'GEX'], c: HUES[1]},
  {g: 'Consultor',  de: ['Consultor', 'Especialista'],                 c: HUES[3]},
  {g: 'Pleno',      de: ['Pleno'],                                     c: HUES[2]},
  {g: 'Junior',     de: ['Junior'],                                    c: HUES[0]},
  {g: 'Estagiário', de: ['Estagiario'],                                c: HUES[4]},
];
function drhPizzaSenioridade(){
  if (typeof RH === 'undefined' || !RH || !Array.isArray(RH.sen) || !RH.sen.length) return null;
  const achar = k => (RH.sen.find(x => x.k === k) || {}).n || 0;
  const usadas = new Set();
  const fatias = SEN_GRUPO.map(G => {
    G.de.forEach(k => usadas.add(k));
    return {n: G.g, v: G.de.reduce((s, k) => s + achar(k), 0), c: G.c};
  });
  /* o resto, com os nomes que a origem deu — no tooltip, para a legenda não crescer */
  const resto = RH.sen.filter(x => !usadas.has(x.k));
  const outros = resto.reduce((s, x) => s + x.n, 0);
  if (outros) fatias.push({n: 'Outros', v: outros, c: COR_OUTROS,
                           sub: resto.map(x => x.k).join(' · ')});
  return pieChart('svgSenDrh', fatias, int, {legMin:200, teto:360});
}
function drhQuadro(){
  const A = vagasAbertas();
  /* ⚠️ A NOTA EXPLICATIVA FOI RETIRADA a pedido do Fábio (25/09/2026). Ela dizia
     de que base vinha cada cartão e imprimia a conta que fecha no headcount
     (510 + 41 + 3 + 8 = 562). O que sobrou na tela é o essencial e cabe no
     próprio cartão: os de alocação declaram o mês (`em ago/26`), e o cartão
     grande mostra as duas parcelas fechando no total.
     Se a base de alocação deixar de trazer mês com alocação indireta, os dois
     cartões saem "n/d" com a explicação neles — não há como ficar zero calado. */
  const K = drhContratacoes();
  const PZ = drhPizzaSenioridade();
  return '<div class="sec-title"><span class="odot"></span>Quadro de pessoal</div>'+
    drhScorecards()+

    /* ───────── Contratações + senioridade, lado a lado ───────── */
    '<div class="two-col wide sp">'+
      '<div><div class="sec-title"><span class="odot"></span>Contratações 2026</div>'+
      '<div class="card">'+(K
        ? '<div class="kpis grade2">'+K.cards+'</div>'
        : '<div class="vazio">Painel de rampa não carregado.</div>')+
      '</div></div>'+

      '<div><div class="sec-title"><span class="odot"></span>Colaboradores por senioridade</div>'+
      '<div class="card">'+(PZ || '<div class="vazio">Base de RH não carregada.</div>')+'</div>'+
      '</div>'+
    '</div>'+
    /* Vagas abertas ocupa a largura toda e os Destaques vêm ABAIXO, com as três
       listas lado a lado (pedido do Fábio, 19/09/2026). Antes eram duas colunas:
       a tabela de vagas ficava espremida em metade da tela e os destaques
       empilhados numa coluna estreita, obrigando a rolar. */
    /* o mesmo bloco da subaba Vagas, aqui sem filtro — ver RAMPA.blocoAbertas */
    '<div>'+ (window.RAMPA ? RAMPA.blocoAbertas() :
      '<div class="card"><div class="vazio">Painel de rampa não carregado.</div></div>') +
      /* Os destaques passaram a vir do Staff_Template, no mesmo molde das áreas
         de apoio: Status, Próximos passos e Riscos. O `DRH.highlights` antigo
         continua sendo a reserva — se a semana não trouxer o slide, o painel
         mostra o que tinha em vez de esvaziar a seção. */
      '<div><div class="sec-title sp"><span class="odot"></span>Destaques da semana</div>'+
      (typeof DRH_STAFF !== 'undefined' && DRH_STAFF.topicos && DRH_STAFF.topicos.length
        /* mesmo `hl-cols` das áreas de apoio: Status, Próximos passos e Riscos
           lado a lado, e a coluna que a área não preencheu entra vazia em vez de
           sumir — senão a linha desalinha e ninguém nota que faltou */
        ? '<div class="hl-cols">'+DRH_STAFF.topicos.map(tp =>
            '<div class="card"><div class="hl-topico">'+esc(tp.t)+'</div>'+
            (tp.itens.length ? tp.itens.map(hlItem).join('')
                             : '<div class="hl-vazio">não preenchido nesta semana</div>')+
            '</div>').join('')+'</div>'
        : '<div class="card">'+DRH.highlights.map(h =>
            '<div class="hl-item"><span class="hl-dot"></span><span class="hl-text">'+esc(h)+'</span></div>').join('')+
          '</div>')+
      '</div>'+
    '</div>';
}

/* ═══ DRH · RHs em departamentos ═══════════════════════════════════════════
   A mesma leitura da aba homônima do relatório institucional do Power BI,
   recortada em Manaus: o total, as três distribuições e a lista inteira.

   Os filtros e o clique se combinam em vez de brigar: escolher um departamento
   refaz os três gráficos e a tabela; clicar numa barra é o mesmo que escolher
   no seletor; clicar numa pessoa não filtra nada — ela DESTACA, nos três
   gráficos, a barra do departamento, da formação e da senioridade dela. São
   duas perguntas diferentes ("como está distribuído" e "onde esta pessoa se
   encaixa") e uma não pode apagar a outra. */
const RHF = { dep:'', sen:'', form:'', q:'', pessoa:'' };

function rhFiltradas(){
  const q = RHF.q.trim().toLowerCase();
  return RH.pessoas.filter(p =>
    (!RHF.dep  || (p.dep  || '(não informado)') === RHF.dep) &&
    (!RHF.sen  || (p.sen  || '(não informado)') === RHF.sen) &&
    (!RHF.form || (p.form || '(não informado)') === RHF.form) &&
    (!q || (p.nome+' '+p.car+' '+p.curso+' '+p.pl+' '+p.mat).toLowerCase().includes(q)));
}

/* uma barra horizontal por categoria, ordenada do maior para o menor.
   `sel` é o valor escolhido no filtro; `dest` é o da pessoa clicada. */
function rhBarras(campo, titulo, lista, sel, dest){
  const max = Math.max(...lista.map(x => x.n), 1);
  const tot = lista.reduce((s,x) => s + x.n, 0);
  return '<div class="card rh-card"><div class="rh-h">'+esc(titulo)+
      '<span>'+lista.length+(lista.length === 1 ? ' categoria' : ' categorias')+'</span></div>'+
    (lista.length
      ? '<div class="rh-bars">'+lista.map(x =>
          '<button type="button" class="rh-bar'+(sel === x.k ? ' on' : '')+
            (dest === x.k ? ' dest' : '')+'" data-rhf="'+campo+'" data-rhv="'+esc(x.k)+'" '+
            'aria-pressed="'+(sel === x.k)+'" '+
            'title="'+esc(x.k)+' — '+x.n+' de '+tot+' ('+pctf(x.n/tot*100)+')">'+
            '<span class="rh-k">'+esc(x.k)+'</span>'+
            '<span class="rh-t"><i style="width:'+(x.n/max*100).toFixed(1)+'%"></i></span>'+
            '<span class="rh-v">'+x.n+'</span></button>').join('')+'</div>'
      : '<div class="vazio">Nada no recorte atual.</div>')+
    '</div>';
}

function drhRhDep(){
  const P = rhFiltradas();
  const VZ = '(não informado)';
  const conta = (ch) => {
    const d = {};
    P.forEach(p => { const k = p[ch] || VZ; d[k] = (d[k] || 0) + 1; });
    return Object.entries(d)
      .sort((a,b) => (a[0] === VZ) - (b[0] === VZ) || b[1] - a[1] || a[0].localeCompare(b[0],'pt-BR'))
      .map(([k,n]) => ({k, n}));
  };
  const dep = conta('dep'), form = conta('form'), sen = conta('sen');
  const quem = RHF.pessoa ? RH.pessoas.find(p => p.mat === RHF.pessoa) : null;

  /* os seletores listam SEMPRE o universo inteiro, não o recorte: uma lista que
     encolhe conforme se filtra impede de trocar de escolha sem antes limpar */
  const opcoes = (ch, sel) => {
    const tot = {};
    RH.pessoas.forEach(p => { const k = p[ch] || VZ; tot[k] = (tot[k] || 0) + 1; });
    return Object.keys(tot).sort((a,b) => (a === VZ) - (b === VZ) || tot[b] - tot[a] ||
        a.localeCompare(b,'pt-BR'))
      .map(k => '<option value="'+esc(k)+'"'+(sel === k ? ' selected' : '')+'>'+
        esc(k)+' ('+tot[k]+')</option>').join('');
  };

  const ativos = [RHF.dep && 'Departamento: '+RHF.dep, RHF.sen && 'Senioridade: '+RHF.sen,
                  RHF.form && 'Formação: '+RHF.form, RHF.q.trim() && 'Busca: "'+RHF.q.trim()+'"']
                 .filter(Boolean);

  const linhas = P.length
    ? P.map(p =>
        '<tr class="'+(RHF.pessoa === p.mat ? 'rh-sel' : '')+'" data-rhp="'+esc(p.mat)+'">'+
          '<td>'+esc(p.mat)+'</td><td class="l">'+esc(p.nome)+'</td>'+
          '<td class="l">'+esc(p.dep)+'</td><td class="l">'+esc(p.car || '—')+'</td>'+
          '<td class="l">'+esc(p.sen || '—')+'</td><td class="l">'+esc(p.form || '—')+'</td>'+
          '<td class="l">'+esc(p.curso || '—')+'</td>'+
          '<td class="l">'+esc(p.pl || '—')+'</td><td>'+esc(p.adm || '—')+'</td></tr>').join('')
    : '<tr><td colspan="9" class="l" style="color:var(--ink4)">'+
      'Nenhum colaborador no recorte atual.</td></tr>';

  return '<div class="sec-h2"><h3>RHs em departamentos</h3>'+
      '<p>Colaboradores da filial '+esc(RH.meta.filial)+'.</p></div>'+

    /* ── caixa de filtros ── */
    '<div class="card rh-filtros">'+
      '<label>Departamento<select id="rh-dep"><option value="">Todos</option>'+
        opcoes('dep', RHF.dep)+'</select></label>'+
      '<label>Senioridade<select id="rh-sen"><option value="">Todas</option>'+
        opcoes('sen', RHF.sen)+'</select></label>'+
      '<label>Formação<select id="rh-form"><option value="">Todas</option>'+
        opcoes('form', RHF.form)+'</select></label>'+
      '<label class="cresce">Buscar<input id="rh-q" type="search" '+
        'placeholder="nome, cargo, curso, PL ou matrícula" value="'+esc(RHF.q)+'"></label>'+
      '<button type="button" id="rh-limpar" class="rh-limpar"'+
        (ativos.length || RHF.pessoa ? '' : ' disabled')+'>Limpar</button>'+
    '</div>'+

    /* ── scorecard ── */
    '<div class="metrics-grid">'+
      mcard({lead:true, v:int(P.length), l:'Colaboradores',
             t:'Pessoas do cadastro de RH da unidade — quem tem matrícula, '+
               'independentemente de estar alocado em projeto.\n\n'+
               'É por isso que este número difere do da subaba de alocação: lá '+
               'se contam linhas da matriz, não pessoas do quadro.',
             x: ativos.length
                ? 'no recorte · <b>'+int(RH.meta.total)+'</b> na filial inteira'
                : 'total da filial '+esc(RH.meta.filial)})+
      mcard({v:int(dep.length), l:'Departamentos', cls:'neutral',
             t:'Quantas áreas diferentes da unidade aparecem no recorte atual.',
             x: dep.length ? 'maior: <b>'+esc(dep[0].k)+'</b> com '+dep[0].n : ''})+
      mcard({v:int(sen.length), l:'Senioridades', cls:'neutral',
             t:'Quantos níveis de carreira diferentes aparecem no recorte — de '+
               'estagiário a diretor.',
             x: sen.length ? 'maior: <b>'+esc(sen[0].k)+'</b> com '+sen[0].n : ''})+
      mcard({v:int(form.length), l:'Formações', cls:'neutral',
             t:'Quantos níveis de formação diferentes aparecem no recorte — de '+
               '2º grau a doutorado, concluído ou em curso.',
             x: form.length ? 'maior: <b>'+esc(form[0].k)+'</b> com '+form[0].n : ''})+
    '</div>'+

    (ativos.length ? '<p class="card-note">Filtro ativo — '+esc(ativos.join(' · '))+'.</p>' : '')+
    (quem ? '<p class="card-note">Destacando <b>'+esc(quem.nome)+'</b>: '+
       esc(quem.dep)+' · '+esc(quem.sen || '—')+' · '+esc(quem.form || '—')+'.</p>' : '')+

    /* ── as três distribuições ── */
    '<div class="rh-cols">'+
      rhBarras('dep',  'Colaboradores × Departamento', dep,  RHF.dep,  quem && quem.dep)+
      rhBarras('form', 'Colaboradores × Formação',     form, RHF.form, quem && (quem.form || VZ))+
      rhBarras('sen',  'Colaboradores × Senioridade',  sen,  RHF.sen,  quem && (quem.sen || VZ))+
    '</div>'+

    /* ── a lista ── */
    '<div class="sec-title sp"><span class="odot"></span>Lista de colaboradores'+
      '<span class="nn-tag" style="color:var(--ink3)">'+int(P.length)+' de '+
      int(RH.meta.total)+'</span></div>'+
    '<div class="card"><div class="tblwrap rh-tbl"><table class="wide"><thead><tr>'+
      '<th>Matrícula</th><th class="l">Nome</th><th class="l">Departamento</th>'+
      '<th class="l">Cargo</th><th class="l">Senioridade</th><th class="l">Formação</th>'+
      '<th class="l">Curso</th><th class="l">PL</th><th>Admissão</th>'+
    '</tr></thead><tbody>'+linhas+'</tbody></table></div>'+
    '<p class="card-note" style="margin:10px 0 0"><span title="'+esc(
      'Fonte: '+RH.meta.arquivo+', aba "RHs em departamentos" do relatório institucional, '+
      'recortada em '+RH.meta.filial+'. '+int(RH.meta.foraDaFilial)+
      ' linhas de outras filiais ficaram de fora.')+
      '" style="border-bottom:1px dotted var(--ink4);cursor:help">Fonte: base de RH, recorte '+
      esc(RH.meta.filial)+'</span></p></div>';
}

/* ═══ DRH · Alocações de RHs no Tempo ══════════════════════════════════════
   A matriz do Power BI: uma linha por pessoa, uma coluna por mês, e o "+" que
   abre os projetos em que ela está alocada com o percentual de cada um.

   A janela de meses é a que o `baixar_bi_rh.js` recortou na origem — o mês
   ANTERIOR ao vigente e doze à frente — e anda sozinha com o calendário. O
   seletor de mês aqui dentro é um recorte DA janela, não uma segunda janela.

   ⚠️ Nem toda linha é uma pessoa. O relatório traz também posições planejadas
   ainda não preenchidas ("Coordenador II", "Estagiário"), que não existem no
   cadastro e por isso caem em "(sem cadastro)". Não são erro de junção e não
   são escondidas — são headcount previsto, e sumir com elas subestimaria a
   demanda. O rodapé da subaba diz quantas são. */
const RAF = { dep:'', proj:'', tipo:'', de:0, ate:0, q:'', abertos:{} };
RAF.ate = Math.max(0, (RHA.meses || []).length - 1);

function rhaFiltradas(){
  const q = RAF.q.trim().toLowerCase();
  const de = RAF.de, ate = RAF.ate;
  return RHA.pessoas.filter(p => {
    if (RAF.dep && p.d !== RAF.dep) return false;
    if (q && !(p.n + ' ' + (p.c||'') + ' ' + p.d).toLowerCase().includes(q)) return false;
    const linhas = p.p.filter(l =>
      (!RAF.tipo || l.t === RAF.tipo) &&
      (!RAF.proj || RHA.projetos[l.j] === RAF.proj));
    if (!linhas.length) return false;
    /* quem não tem nenhuma alocação na faixa de meses escolhida sai da lista —
       uma linha inteira de zeros não diz nada e empurra o resto para baixo */
    for (let i = de; i <= ate; i++)
      if (linhas.some(l => l.a[i] > 0)) return true;
    return false;
  });
}

/* linhas visíveis de uma pessoa, já com os filtros de projeto e tipo */
function rhaLinhas(p){
  return p.p.filter(l =>
    (!RAF.tipo || l.t === RAF.tipo) &&
    (!RAF.proj || RHA.projetos[l.j] === RAF.proj));
}

/* a célula de percentual. A faixa de cor é a mesma leitura do relatório:
   cheio (≥100%), parcial, e vazio quando não há alocação naquele mês. */
function rhaCel(v, forte){
  if (!v) return '<td class="ra-z"></td>';
  const pc = v * 100;
  const cls = pc >= 99.5 ? 'ra-ok' : 'ra-par';
  return '<td class="'+cls+(forte ? ' ra-b' : '')+'">'+pctf(pc)+'</td>';
}

function drhRhAloc(){
  const P = rhaFiltradas();
  const de = RAF.de, ate = RAF.ate;
  const meses = RHA.rotulos.slice(de, ate + 1);
  const nm = meses.length;

  /* os seletores listam o universo inteiro, não o recorte (mesma razão da
     subaba de departamentos: lista que encolhe impede de trocar de escolha) */
  const contar = (fn) => {
    const d = {};
    RHA.pessoas.forEach(p => fn(p, (k) => { if (k) d[k] = (d[k] || 0) + 1; }));
    return Object.entries(d).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0],'pt-BR'));
  };
  const deps = contar((p, add) => add(p.d));
  const projs = contar((p, add) => [...new Set(p.p.map(l => RHA.projetos[l.j]))].forEach(add));
  const tipos = contar((p, add) => [...new Set(p.p.map(l => l.t))].forEach(add));
  const opc = (lista, sel) => lista.map(([k,n]) =>
    '<option value="'+esc(k)+'"'+(sel === k ? ' selected' : '')+'>'+esc(k)+' ('+n+')</option>').join('');
  const opcMes = (sel) => RHA.rotulos.map((r,i) =>
    '<option value="'+i+'"'+(sel === i ? ' selected' : '')+'>'+esc(r)+'</option>').join('');

  /* o total por mês é a soma do HC alocado — é o número do rodapé da matriz */
  const totMes = [];
  for (let i = de; i <= ate; i++)
    totMes.push(P.reduce((s,p) => s + rhaLinhas(p).reduce((t,l) => t + l.a[i], 0), 0));

  const semCad = P.filter(p => p.d === '(sem cadastro)').length;

  /* ⚠️ A CONTA QUE FECHA COM A SUBABA DE DEPARTAMENTOS.
     Os dois números medem coisas diferentes e batem um contra o outro na cara
     de quem lê: lá são 562 colaboradores do CADASTRO; aqui são 586 LINHAS da
     matriz de alocação. Sem a conta explícita, parece erro. Ela é:
        cadastro          = quem tem alocação + quem não tem nenhuma
        linhas da matriz  = quem tem alocação + o que não está no cadastro
     Tudo calculado, nada escrito à mão — se os arquivos mudarem, muda junto. */
  const noCad = new Set((typeof RH !== 'undefined' ? RH.pessoas : [])
    .map(x => x.nome.toLowerCase()));
  const comCad = RHA.pessoas.filter(x => noCad.has(x.n.toLowerCase())).length;
  const foraDoCad = RHA.pessoas.length - comCad;
  const cadSemAloc = noCad.size ? noCad.size - comCad : 0;
  const ativos = [RAF.dep && 'Departamento: '+RAF.dep, RAF.proj && 'Projeto: '+RAF.proj,
                  RAF.tipo && 'Tipo: '+RAF.tipo, RAF.q.trim() && 'Busca: "'+RAF.q.trim()+'"',
                  (de || ate !== RHA.meses.length-1) &&
                    'Meses: '+RHA.rotulos[de]+' a '+RHA.rotulos[ate]].filter(Boolean);

  const corpo = P.length ? P.map(p => {
    const ls = rhaLinhas(p);
    const aberto = !!RAF.abertos[p.n];
    const tot = [];
    for (let i = de; i <= ate; i++) tot.push(ls.reduce((s,l) => s + l.a[i], 0));
    let html = '<tr class="ra-p'+(aberto ? ' on' : '')+'">'+
      '<td class="l ra-nome"><button type="button" class="ra-mais" data-rap="'+esc(p.n)+'" '+
        'aria-expanded="'+aberto+'" aria-label="'+(aberto ? 'Recolher' : 'Expandir')+' '+esc(p.n)+'">'+
        (aberto ? '−' : '+')+'</button>'+
        '<span><b>'+esc(p.n)+'</b>'+(p.c ? '<small>'+esc(p.c)+'</small>' : '')+'</span></td>'+
      '<td class="l ra-dep">'+esc(p.d)+'</td>'+
      '<td class="l ra-tipo" title="'+esc([...new Set(ls.map(l => l.t))].join(', '))+'">'+
        esc([...new Set(ls.map(l => l.t))].join(', '))+'</td>'+
      tot.map(v => rhaCel(v, true)).join('')+'</tr>';
    if (aberto) html += ls.map(l =>
      '<tr class="ra-j"><td class="l ra-nome"><span class="ra-ind"></span>'+
        esc(RHA.projetos[l.j])+'</td>'+
      '<td class="l ra-dep"></td><td class="l ra-tipo" title="'+esc(l.t)+'">'+esc(l.t)+'</td>'+
      l.a.slice(de, ate+1).map(v => rhaCel(v, false)).join('')+'</tr>').join('');
    return html;
  }).join('')
    : '<tr><td colspan="'+(3+nm)+'" class="l" style="color:var(--ink4)">'+
      'Ninguém alocado no recorte atual.</td></tr>';

  return '<div class="sec-h2"><h3>Alocações de RHs no Tempo</h3>'+
      '<p>Alocação de cada pessoa, mês a mês, na filial '+esc(RHA.meta.filial)+
      ' — de <b>'+esc(RHA.rotulos[0])+'</b> a <b>'+
      esc(RHA.rotulos[RHA.rotulos.length-1])+'</b>.</p></div>'+

    '<div class="card rh-filtros">'+
      '<label>Departamento<select id="ra-dep"><option value="">Todos</option>'+
        opc(deps, RAF.dep)+'</select></label>'+
      '<label class="cresce">Nº e nome do projeto<select id="ra-proj"><option value="">Todos</option>'+
        opc(projs, RAF.proj)+'</select></label>'+
      '<label>Tipo de alocação<select id="ra-tipo"><option value="">Todos</option>'+
        opc(tipos, RAF.tipo)+'</select></label>'+
      '<label>Mês de<select id="ra-de">'+opcMes(de)+'</select></label>'+
      '<label>até<select id="ra-ate">'+opcMes(ate)+'</select></label>'+
      '<label class="cresce">Buscar<input id="ra-q" type="search" '+
        'placeholder="nome, cargo ou departamento" value="'+esc(RAF.q)+'"></label>'+
      '<button type="button" id="ra-limpar" class="rh-limpar"'+
        (ativos.length ? '' : ' disabled')+'>Limpar</button>'+
    '</div>'+

    '<div class="metrics-grid">'+
      mcard({lead:true, v:int(P.length), l:'Linhas na matriz',
             t:'Cada linha é uma pessoa ou uma posição que recebe alocação na '+
               'janela de meses.\n\nNÃO é o headcount do quadro: entram aqui '+
               'posições planejadas e ainda não preenchidas, e gente que já saiu '+
               'mas teve alocação na janela — e fica de fora quem está no '+
               'cadastro sem nenhuma alocação.',
             x: ativos.length
                ? 'no recorte · <b>'+int(RHA.pessoas.length)+'</b> na janela inteira'
                : 'pessoas e posições com alocação — <b>não</b> é o headcount do cadastro'})+
      mcard({v:nf2.format(totMes[0] || 0), l:'HC alocado em '+esc(meses[0] || '—'), cls:'neutral',
             t:'Quantas pessoas-equivalente estão alocadas neste mês.\n\n'+
               'Não é contagem de gente: alguém a 50% em dois projetos pesa 1, e '+
               'uma linha que junta várias posições pesa mais que 1.',
             x:'soma dos percentuais do mês'})+
      mcard({v:nf2.format(totMes[nm-1] || 0), l:'HC alocado em '+esc(meses[nm-1] || '—'), cls:'neutral',
             t:'O mesmo cálculo no último mês da faixa escolhida — comparado com '+
               'o cartão ao lado, mostra se a alocação está crescendo ou caindo.',
             x:'último mês da faixa escolhida'})+
      mcard({v:int(new Set(P.flatMap(p => rhaLinhas(p).map(l => l.j))).size), l:'Projetos', cls:'neutral',
             t:'Quantas frentes diferentes recebem alocação no recorte atual.',
             x:'com pelo menos uma alocação no recorte'})+
    '</div>'+

    (ativos.length ? '<p class="card-note">Filtro ativo — '+esc(ativos.join(' · '))+'.</p>' : '')+

    /* ⚠️ A CONTA QUE EXPLICA OS DOIS TOTAIS VIROU TOOLTIP (Fábio, 03/10/2026).
       Ela nasceu porque ele mesmo estranhou os scorecards das duas subabas não
       baterem, e continua valendo — mas eram 484 caracteres de parágrafo. Agora
       é uma linha clicável de olho: quem estranhar acha a conta, quem não
       estranhar não tropeça nela. */
    (noCad.size ? '<p class="card-note"><span title="'+esc(
      int(RHA.pessoas.length)+' é linha da matriz de alocação; '+int(noCad.size)+
      ' é colaborador do cadastro (subaba anterior).\n'+
      int(comCad)+' estão nas duas · '+int(cadSemAloc)+' no cadastro sem alocação na janela · '+
      int(foraDoCad)+' fora do cadastro (posições planejadas e gente fora do quadro).\n'+
      int(comCad)+' + '+int(cadSemAloc)+' = '+int(noCad.size)+'   ·   '+
      int(comCad)+' + '+int(foraDoCad)+' = '+int(RHA.pessoas.length)+'\n\n'+
      'O HC alocado não é contagem de gente: é a soma dos percentuais, e uma linha que junta '+
      'várias posições (como "Estagiário") pesa mais que 1.')+
      '" style="border-bottom:1px dotted var(--ink4);cursor:help">Por que '+
      int(RHA.pessoas.length)+' aqui e '+int(noCad.size)+' na subaba anterior</span></p>' : '')+

    '<div class="card"><div class="tblwrap ra-tbl"><table class="wide"><thead><tr>'+
      '<th class="l">Nome</th><th class="l">Departamento</th><th class="l">Tipo</th>'+
      meses.map(m => '<th>'+esc(m)+'</th>').join('')+
    '</tr></thead><tbody>'+corpo+'</tbody>'+
    (P.length ? '<tfoot><tr><td class="l">Total</td><td></td><td></td>'+
      totMes.map(v => '<td>'+nf2.format(v)+'</td>').join('')+'</tr></tfoot>' : '')+
    '</table></div>'+
    '<p class="card-note" style="margin:10px 0 0"><span title="'+esc(
      'Fonte: '+(RHA.meta.arquivos||[]).join(', ')+
      ' — um export por tipo de alocação, porque o tipo não vem como coluna do Power BI.'+
      (RHA.meta.tiposVazios && RHA.meta.tiposVazios.length
        ? '\nSem nenhuma linha em '+RHA.meta.filial+': '+RHA.meta.tiposVazios.join(', ')+'.' : '')+
      (semCad ? '\n\n'+semCad+' linhas aparecem como "(sem cadastro)": posições planejadas ainda '+
        'não preenchidas (como "Coordenador II" ou "Estagiário") e pessoas fora do quadro atual. '+
        'Ficam à vista de propósito — são headcount previsto.' : ''))+
      '" style="border-bottom:1px dotted var(--ink4);cursor:help">Fonte: base de alocação de RHs'+
      (semCad ? ' · '+semCad+' linhas sem cadastro' : '')+'</span></p></div>';
}

/* Os eventos da subaba. Tudo passa por `pintarAba`, que remonta o HTML — daí
   os seletores serem religados a cada render. A busca é o único que não pode
   remontar a cada tecla: o campo perderia o foco e o cursor no meio da palavra.
   Por isso ela espera a digitação parar (280ms) e repõe o foco depois. */
function bindRhDep(){
  const pane = document.getElementById('pane-drh');
  if (!pane) return;
  const q = (s) => pane.querySelector(s);
  const troca = (campo, valor) => { RHF[campo] = valor; RHF.pessoa = ''; pintarAba('drh'); };

  [['#rh-dep','dep'], ['#rh-sen','sen'], ['#rh-form','form']].forEach(([sel, campo]) => {
    const e = q(sel); if (e) e.onchange = () => troca(campo, e.value);
  });

  const busca = q('#rh-q');
  if (busca) {
    let t = null;
    busca.oninput = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const pos = busca.selectionStart;
        RHF.q = busca.value; RHF.pessoa = '';
        pintarAba('drh');
        const novo = document.querySelector('#pane-drh #rh-q');
        if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch (e) {} }
      }, 280);
    };
  }

  const limpar = q('#rh-limpar');
  if (limpar) limpar.onclick = () => {
    RHF.dep = RHF.sen = RHF.form = RHF.q = RHF.pessoa = '';
    pintarAba('drh');
  };

  /* clicar na barra é o mesmo que escolher no seletor; clicar de novo desmarca */
  pane.querySelectorAll('[data-rhf]').forEach(b => {
    b.onclick = () => {
      const campo = b.dataset.rhf, v = b.dataset.rhv;
      troca(campo, RHF[campo] === v ? '' : v);
    };
  });

  /* a pessoa NÃO filtra: destaca. Clicar na mesma de novo tira o destaque. */
  pane.querySelectorAll('[data-rhp]').forEach(tr => {
    tr.onclick = () => {
      RHF.pessoa = RHF.pessoa === tr.dataset.rhp ? '' : tr.dataset.rhp;
      pintarAba('drh');
    };
  });
}

function bindRhAloc(){
  const pane = document.getElementById('pane-drh');
  if (!pane) return;
  const q = (s) => pane.querySelector(s);

  [['#ra-dep','dep'], ['#ra-proj','proj'], ['#ra-tipo','tipo']].forEach(([sel, campo]) => {
    const e = q(sel);
    if (e) e.onchange = () => { RAF[campo] = e.value; pintarAba('drh'); };
  });

  /* de/até: escolher um "de" depois do "até" (ou o contrário) deixaria a faixa
     invertida e a tabela sem nenhuma coluna — o outro extremo acompanha */
  const de = q('#ra-de'), ate = q('#ra-ate');
  if (de) de.onchange = () => {
    RAF.de = +de.value;
    if (RAF.ate < RAF.de) RAF.ate = RAF.de;
    pintarAba('drh');
  };
  if (ate) ate.onchange = () => {
    RAF.ate = +ate.value;
    if (RAF.de > RAF.ate) RAF.de = RAF.ate;
    pintarAba('drh');
  };

  const busca = q('#ra-q');
  if (busca) {
    let t = null;
    busca.oninput = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const pos = busca.selectionStart;
        RAF.q = busca.value;
        pintarAba('drh');
        const novo = document.querySelector('#pane-drh #ra-q');
        if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch (e) {} }
      }, 280);
    };
  }

  const limpar = q('#ra-limpar');
  if (limpar) limpar.onclick = () => {
    RAF.dep = RAF.proj = RAF.tipo = RAF.q = '';
    RAF.de = 0; RAF.ate = RHA.meses.length - 1;
    pintarAba('drh');
  };

  /* o "+" de cada pessoa. Os abertos ficam em RAF.abertos e sobrevivem ao
     remonte — trocar de filtro não fecha o que se estava olhando. */
  pane.querySelectorAll('[data-rap]').forEach(b => {
    b.onclick = () => {
      const n = b.dataset.rap;
      if (RAF.abertos[n]) delete RAF.abertos[n]; else RAF.abertos[n] = 1;
      pintarAba('drh');
    };
  });
}

/* A aba DRH junta duas fontes: o Weekly Report semanal (subaba Quadro) e o
   Painel de Rampa, que vive noutra planilha e entra aqui inteiro — as subabas
   dele são renderizadas pelo próprio código do painel (window.RAMPA), com o CSS
   escopado em #pane-drh.

   ⚠️ A ORDEM É MONTADA POR REFERÊNCIA A OUTRA SUBABA, nunca por índice: a rampa
   pode reordenar as dela sem nos avisar.
   · "Vagas" vem logo depois de "Visão geral" (Fábio, 04/10/2026) — antes era a
     quarta, depois de Rampa e Clientes.
   · "RHs em departamentos" e "Alocações" são nossas e entram ANTES de
     "Desligamentos". Até 04/10 a âncora delas era "logo depois de Vagas"; com a
     Vagas indo para a frente, essa âncora as levaria junto, e não é o pedido. */
function renderDrh(){
  const sub = SUB.drh;
  /* ⚠️ `oculta` SAI DA BARRA, mas a subaba continua existindo: o código dela é
     chamado de outros lugares (a Visão geral monta o funil da rampa e as
     contratações mês a mês com as funções da subaba "Rampa"). Filtrar aqui, na
     dona da barra, é o que permite escondê-la sem arrancar nada.
     Não há risco de a tela abrir numa subaba invisível: `SUB.drh` nasce em
     'quadro', e a navegação só oferece o que está na barra. */
  const daRampa = (window.RAMPA ? RAMPA.abas : [])
    .filter(a => !a.oculta).map(a => ({id:a.id, lab:a.lab}));
  const nossas = [{id:'rhdep', lab:'RHs em departamentos'},
                  {id:'rhaloc', lab:'Alocações de RHs no Tempo'}];

  const vagas = daRampa.filter(a => a.id === 'vagas');
  const resto = daRampa.filter(a => a.id !== 'vagas');
  const iDesl = resto.findIndex(a => a.id === 'desl');
  const corte = iDesl >= 0 ? iDesl : resto.length;
  const abas = [{id:'quadro', lab:'Visão geral'}]
    .concat(vagas, resto.slice(0, corte), nossas, resto.slice(corte));

  const cabec = '<div class="pane-intro"><h2>DRH</h2></div>'+
    subNav('drh', abas);
  if (sub === 'quadro') return cabec + drhQuadro();
  if (sub === 'rhdep')  return cabec + drhRhDep();
  if (sub === 'rhaloc') return cabec + drhRhAloc();
  if (!window.RAMPA) return cabec + '<div class="card"><div class="vazio">Painel de rampa não carregado.</div></div>';
  /* ⚠️ As duas tabelas de vagas abertas da subaba "Vagas" NÃO são inseridas
     daqui (04/10/2026). Elas vivem dentro do módulo da rampa, logo abaixo do
     cabeçalho e dos filtros, porque precisam responder a eles: o painel
     hospedeiro não fica sabendo quando um seletor muda. Ver RAMPA.blocoAbertas. */
  return cabec + '<div class="drh-rampa">'+RAMPA.html(sub)+'</div>';
}

function renderApoio(){
  const nossa = DGR.itens.filter(i => i.f === 'nossa'), parceiro = DGR.itens.filter(i => i.f === 'parceiro');
  const semMoto = DGR.itens.filter(i => !i.moto);
  const contoso = DGR.itens.filter(i => /contoso/i.test(i.p));

  return '<div class="pane-intro"><h2>Áreas de apoio — DGR, AIP, DTI e APC</h2></div>'+

    /* ───────── DGR ───────── */
    '<div class="sec-h2"><h3>DGR</h3><p>Contratos e convênios em andamento, por frente responsável.</p></div>'+
    '<div class="sgrid c3">'+
      mcard({tall:true, lead:true, v:int(DGR.total), l:'Total em andamento',
             t:'Contratos e convênios que ainda não foram assinados nem '+
               'arquivados — a carteira viva do DGR.',
             x:'<b>'+DGR.requerAcao+'</b> sob nossa responsabilidade e <b>'+DGR.aguardandoParceiro+'</b> aguardando o parceiro'})+
      mcard({v:int(DGR.requerAcao), l:'Requer nossa atenção', cls:'diff-pos',
             t:'Contratos parados do NOSSO lado: esperam análise jurídica ou de '+
               'negócio da Demo para andar.\n\nÉ o que dá para destravar '+
               'internamente.',
             x:pctf(DGR.requerAcao/DGR.total*100)+' da carteira · análise jurídica ou de negócio',
             meter:DGR.requerAcao/DGR.total*100})+
      mcard({v:int(DGR.aguardandoParceiro), l:'Aguardando parceiro', cls:'neutral',
             t:'Contratos parados do lado DE FORA: a bola está com o parceiro, e '+
               'não há o que fazer aqui além de cobrar.',
             x:pctf(DGR.aguardandoParceiro/DGR.total*100)+' da carteira · pendente de parecer externo',
             meter:DGR.aguardandoParceiro/DGR.total*100})+
      /* as quatro barras medem a MESMA coisa: participação na carteira inteira.
         Com denominadores diferentes, o cartão de 6 saía com barra maior que o
         de 9 logo acima dele. */
      mcard({v:int(DGR.requerAcaoSemMoto), l:'Requer nossa atenção<sup>*</sup>', cls:'diff-pos',
             t:'O mesmo cartão acima, sem os contratos da Northwind — que são '+
               'muitos e de fluxo próprio, e por isso escondem o movimento do '+
               'resto da carteira.\n\nAs quatro barras medem participação na '+
               'carteira INTEIRA, para poderem ser comparadas entre si.',
             x:'de '+DGR.requerAcao+' no total · '+(DGR.requerAcao-DGR.requerAcaoSemMoto)+' são Northwind',
             meter:DGR.requerAcaoSemMoto/DGR.total*100})+
      mcard({v:int(DGR.aguardParceiroSemMoto), l:'Aguardando parceiro<sup>*</sup>', cls:'neutral',
             t:'O mesmo cartão acima, sem os contratos da Northwind — que são '+
               'muitos e de fluxo próprio, e por isso escondem o movimento do '+
               'resto da carteira.\n\nAs quatro barras medem participação na '+
               'carteira INTEIRA, para poderem ser comparadas entre si.',
             x:'de '+DGR.aguardandoParceiro+' no total · '+(DGR.aguardandoParceiro-DGR.aguardParceiroSemMoto)+' são Northwind',
             meter:DGR.aguardParceiroSemMoto/DGR.total*100})+
    '</div>'+
    /* O asterisco continua ligando esta nota aos dois cartões acima; o texto
       encurtou a pedido do Fábio (23/09/2026) e a interpolação saiu com ele. */
    '<p class="card-note" style="margin:-6px 0 14px"><sup>*</sup> Desconsiderando contratos Northwind</p>'+

    '<div class="sec-title"><span class="odot"></span>Contratos &amp; convênios em andamento<sup>*</sup></div>'+
    '<div class="card">'+
      '<p class="card-note">Contratos não-Northwind</p>'+
      '<div class="tblwrap"><table class="wide">'+
        '<thead><tr><th>Parceiro</th><th>Projeto</th><th>Assunto</th><th>Status</th><th>Frente</th></tr></thead><tbody>'+
        semMoto.map(i => '<tr><td>'+esc(i.p)+'</td><td style="text-align:left">'+esc(i.p2)+'</td>'+
          '<td style="text-align:left">'+esc(i.a)+'</td><td style="text-align:left">'+esc(i.s)+'</td>'+
          '<td>'+(i.f==='nossa' ? '<span class="pill pill-warn">Ação nossa</span>'
                                : '<span class="pill pill-neutral">Parceiro</span>')+'</td></tr>').join('')+
      '</tbody></table></div>'+
      /* frase derivada da própria tabela: escrita à mão, envelhecia junto com o status */
      (contoso.length ? '<p class="card-note" style="margin:10px 0 0">'+
        (contoso.length > 1 ? 'Os '+contoso.length+' itens' : 'O item')+' da <b>Contoso</b> '+
        (contoso.length > 1 ? 'seguem' : 'segue')+' com pendência contratual aberta: '+
        contoso.map(i => esc(i.p2)+' — <b>'+esc(i.s.toLowerCase())+'</b>').join('; ')+'.</p>' : '')+
    '</div>'+

    /* ───────── AIP, APC, ACM e DTI ─────────
       As quatro vêm do mesmo Staff_Template_Sxx.pptx, um slide cada, e saem no
       mesmo formato: Status, Próximos passos e Riscos. Sem base na pasta, a
       seção mostra o cartão de pendência — nunca some sem explicação. */
    areaDestaques({sigla:'AIP', nome:(typeof INFRA !== 'undefined' && INFRA.nome) || 'AIP',
      resumo:'Obras, facilities e CAPEX predial.',
      arquivo:'Staff_Template', dados:typeof INFRA !== 'undefined' ? INFRA : null})+
    areaDestaques({sigla:'APC', nome:(typeof APC !== 'undefined' && APC.nome) || 'APC',
      resumo:'Compras, contratos e requisições em andamento.',
      arquivo:'Staff_Template', dados:typeof APC !== 'undefined' ? APC : null})+
    areaDestaques({sigla:'ACM', nome:(typeof ACM !== 'undefined' && ACM.nome) || 'ACM',
      resumo:'Comunicação interna, marca empregadora e campanhas.',
      arquivo:'Staff_Template', dados:typeof ACM !== 'undefined' ? ACM : null})+
    areaDestaques({sigla:'DTI', nome:(typeof DTI !== 'undefined' && DTI.nome) || 'DTI',
      resumo:'Principais ações de tecnologia da informação em andamento.',
      arquivo:'Staff_Template', dados:typeof DTI !== 'undefined' ? DTI : null});
}

/* Uma área de apoio que se resume a destaques por tópico — o formato da Infra,
   reaproveitado. Sem base na pasta, o bloco fica marcado como pendente em vez
   de sumir: quem abre a aba precisa ver que a seção existe e o que falta. */
function hlItem(h){
  /* item simples (Infra, DTI) ou rotulado (APC: status, próximo passo, risco) */
  if (typeof h === 'string')
    return '<div class="hl-item"><span class="hl-dot"></span><span class="hl-text">'+esc(h)+'</span></div>';
  /* ⚠️ `k` é OPCIONAL. Os itens de risco do Staff_Template vêm como
     `{v, risco:true}`, sem assunto — e imprimir `esc(h.k)` sem conferir escrevia
     a palavra "undefined" na frente de cada risco, no DRH e nas áreas de apoio.
     Quem não tem assunto não ganha rótulo; não inventa um. */
  return '<div class="hl-item'+(h.risco ? ' risco' : '')+'"><span class="hl-dot"></span>'+
    '<span class="hl-text">'+(h.k ? '<b class="hl-k">'+esc(h.k)+'</b>' : '')+esc(h.v)+'</span></div>';
}
function areaDestaques(o){
  const tem = o.dados && o.dados.topicos && o.dados.topicos.length;
  /* As três listas ficam LADO A LADO (pedido do Fábio, 18/09/2026): empilhadas,
     obrigavam a rolar para comparar o status de uma frente com o próximo passo
     dela. A coluna que a área não preencheu entra vazia, e não sumindo — senão
     a linha desalinha e o leitor não percebe que faltou. */
  /* ⚠️ ÁREA SEM SLIDE FICA EM BRANCO (Fábio, 25/09/2026). Antes o bloco anterior
     era mantido e a aba misturava semanas em silêncio. Agora o gerador regrava a
     área vazia com `semSlide:true`, e aqui ela aparece com a seção montada e sem
     conteúdo — a seção continua à vista para se ver que a área existe e não
     entregou, que é diferente de sumir da aba. */
  const semSlide = o.dados && o.dados.semSlide;
  return '<div class="sec-h2 sp"><h3>'+esc(o.nome)+'</h3><p>'+esc(o.resumo)+
    (semSlide ? ' <b style="color:#BF360C">⚠ a área não entregou o slide desta semana</b>' : '')+
    '</p></div>'+
    '<div class="sec-title"><span class="odot"></span>Frentes em andamento</div>'+
    (tem
      ? '<div class="hl-cols">'+o.dados.topicos.map(tp => {
          /* o slide às vezes repete a mesma frase em STATUS e PRÓXIMOS PASSOS —
             mostrar duas vezes parece defeito do painel, não da origem */
          const vis = tp.itens.filter((h, i) => typeof h === 'string' ||
            !tp.itens.some((g, j) => j < i && typeof g !== 'string' && g.v === h.v));
          return '<div class="card"><div class="hl-topico">'+esc(tp.t)+'</div>'+
            (vis.length ? vis.map(hlItem).join('')
                        : '<div class="vazio" style="padding:6px 0">'+
                          (semSlide ? 'Sem slide nesta semana.' : 'A área não preencheu.')+
                          '</div>')+
            '</div>';
        }).join('')+'</div>'
      : '<div class="card"><div class="mcard pending" style="margin:0"><div class="mv pend">—</div>'+
        '<div class="ml">Aguardando a base</div>'+
        '<div class="mx">'+PEND+' nenhum arquivo <b>'+esc(o.arquivo)+'</b> na pasta da semana</div></div></div>');
}

__NN_ABA__

__INFRA_ABA__

/* ═══ Navegação ════════════════════════════════════════════════════════════
   ⚠️ `SO_ABA` É A CHAVE DO PAINEL RECORTADO (Fábio, 04/10/2026). Vazia no
   executivo; no `Dashboard_DRH.html` vale 'drh', e aí a barra tem uma aba só.

   Ela filtra a lista DEPOIS do literal, de propósito: o literal referencia
   `renderFat`, `renderNN` e as demais, e tirar uma entrada daqui não bastaria —
   o `build.py` teria de remover também as funções, e é código, não dado. O que
   o recorte precisa garantir é que os DADOS das outras abas não entrem no
   arquivo, e disso cuida o build (ver BLOCOS_POR_ABA). Sem dado, nenhuma dessas
   funções é chamada: a aba não existe na barra. */
const SO_ABA = '__SO_ABA__';
/* ⚠️ `SO_ABA` VIROU UMA LISTA DE ABAS (22/10/2026), e não mais o nome de uma.
   Até aqui o único painel recortado era o do DRH, com uma aba só, e o nome do
   perfil e o id da aba eram a mesma palavra. Com os perfis de acesso — um deles
   com quatro abas — o painel precisa de uma lista, e `t.id === SO_ABA` nunca
   casaria. A marca continua sendo uma string porque o `build.py` só substitui
   texto; quem a reparte é esta linha. */
const SO_ABAS = SO_ABA ? SO_ABA.split(',').map(s => s.trim()).filter(Boolean) : null;
/* ⚠️ QUAL ARQUIVO É ESTE. Com o login do Demo na frente, todo mundo acessa
   o MESMO endereço e o proxy escolhe o arquivo pelo grupo — então, no dia em
   que alguém disser "estou vendo a tela errada", não há URL que responda. Este
   `PERFIL` responde: abre o console e ele diz qual recorte o servidor entregou.
   Custa uma linha e é a única forma de conferir a escolha do proxy de fora. */
const PERFIL = '__PERFIL__';
/* `true` só quando o painel está atrás do proxy — ver SSO_ATIVO no build.py */
const SSO = __SSO__;
if (SSO) {
  const bs = document.getElementById('btnSair');
  if (bs) bs.style.display = '';
}
const TABS = [
  { id:'home',  lab:'Início',          render:renderHome },
  { id:'fat',   lab:'Faturamento',     render:renderFat },
  { id:'nn',    lab:'Novos Negócios',  render:renderNN },
  { id:'dom',   lab:'DOM',             render:renderDom },
  { id:'drh',   lab:'DRH',             render:renderDrh },
  { id:'sga',   lab:'SG&A',            render:renderSga },
  /* ⚠️ "Projetos Incentivados" SAIU DA BARRA em 04/11/2026, a pedido do Fábio.
     O código ficou inteiro — `renderProjADesativada`, o `PROJA` do
     `tpl_script1.js`, o `pane-proja` do `tpl_body.html`, o gerador e o bloco em
     `dados/proj_ativos.json` —, como `renderGeralDesativada` e
     `blocoModalidadeDesativado`. Devolvê-la é acrescentar a linha aqui e a do
     `HOME_ITENS`, e renomear a função de volta.
     ℹ️ Ela lia a PEA inteira do grupo ATIVOS, ao lado do SG&A: as duas mostram
     a mesma tabela, uma de projetos incentivados e a outra de centros de custo.
  { id:'proja', lab:'Projetos Incentivados', render:renderProjADesativada }, */
  { id:'apoio', lab:'Áreas de Apoio',  render:renderApoio },
  { id:'infra', lab:'INFRA',          render:renderInfra },
  /* ⚠️ O PE entra por ÚLTIMO na barra, e de propósito: as seis abas de cima são
     a semana, e esta é o ciclo de cinco anos. Pô-la no meio faria a navegação
     alternar entre dois horizontes sem avisar. */
  { id:'pe',    lab:'Planej. Estratégico', render:renderPe }
].filter(t => !SO_ABAS || SO_ABAS.indexOf(t.id) >= 0);
const built = {};

/* ═══ Subabas ══════════════════════════════════════════════════════════════
   Segundo nível de navegação, hoje no DOM (uma ficha por projeto) e no DRH
   (quadro + as cinco visões do painel de rampa). O estado vive aqui e a troca
   re-renderiza a aba inteira — mesmo caminho do filtro por centro de custo do
   SG&A, que já funcionava assim. */
const SUB = { dom:'geral', drh:'quadro', pe:'apres', nn:'geral' };
/* estado dos blocos recolhíveis, um por chave de `data-fold`. Nasce vazio:
   bloco novo começa fechado, que é o que "recolhível" quer dizer. */
const FOLDS = {};

function subNav(tab, itens){
  return '<div class="subtabs" role="tablist">'+itens.map(i =>
    '<button class="sub-btn'+(SUB[tab] === i.id ? ' active' : '')+'" type="button" role="tab" '+
    'aria-selected="'+(SUB[tab] === i.id)+'" data-sub="'+tab+'" data-subid="'+i.id+'">'+
    esc(i.lab)+(i.tag ? '<span class="sub-tag">'+esc(i.tag)+'</span>' : '')+'</button>').join('')+
  '</div>';
}

function pintarAba(tab){
  const p = document.getElementById('pane-'+tab);
  p.innerHTML = TABS.find(t => t.id === tab).render();
  ligarAba(tab, p);
  drawCharts(p);
}

/* Tudo que precisa de evento depois de o HTML entrar no DOM. */
function ligarAba(tab, pane){
  pane.querySelectorAll('[data-sub]').forEach(b => {
    b.onclick = () => { SUB[b.dataset.sub] = b.dataset.subid; pintarAba(b.dataset.sub); };
  });
  /* blocos recolhíveis e filtro de mês da fragmentação: repintam a aba inteira,
     o mesmo caminho dos chips de centro de custo do SG&A */
  /* ⚠️ O HANDLER ERA DE UM BLOCO SÓ: ele fazia `ALOCV.aberto = !ALOCV.aberto`
     para qualquer `[data-fold]` da página. O segundo recolhível a existir (a
     carteira por cliente, 14/10/2026) abriria a fragmentação da alocação no
     lugar de si mesmo — e calado, porque os dois vivem em abas diferentes e
     ninguém veria o efeito colateral. Agora a chave do botão escolhe o estado;
     `aloc` continua no `ALOCV` só porque o bloco dele já lê de lá. */
  pane.querySelectorAll('[data-fold]').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.fold;
      if (k === 'aloc') ALOCV.aberto = !ALOCV.aberto;
      else FOLDS[k] = !FOLDS[k];
      pintarAba(tab);
    };
  });
  /* Marcar apostas: clicar escolhe o estado; salvar grava pelo servidor local,
     que regera o faturamento e remonta o painel — a página recarrega com o
     número do gerador, não com a prévia */
  pane.querySelectorAll('[data-marca-id]').forEach(b => {
    b.onclick = () => { MARCA[b.dataset.marcaId] = b.dataset.marcaTipo || null; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-apostas-salvar]').forEach(b => {
    b.onclick = async () => {
      const st = document.getElementById('mkStatus');
      b.disabled = true;
      if (st) st.textContent = 'salvando e recalculando o faturamento…';
      const apostas = {};
      const porId = {};
      OPORTUNIDADES.forEach(o => { porId[o.id] = o; });
      Object.keys(MARCA).forEach(k => {
        if (MARCA[k]) apostas[k] = { tipo: MARCA[k], cliente: (porId[k] || {}).cli, nome: (porId[k] || {}).proj };
      });
      /* marca de fora da lista (órfã) só sai se alguém a desmarcar de propósito:
         a tabela não a mostra, então ela é reenviada como estava */
      Object.keys(APOSTAS_SERVIDOR.apostas).forEach(k => {
        if (!porId[k]) apostas[k] = APOSTAS_SERVIDOR.apostas[k];
      });
      const campoPor = document.getElementById('mkPor');
      const por = campoPor ? campoPor.value.trim() : '';
      try { localStorage.setItem('mkPor', por); } catch (e) {}
      try {
        const r = await fetch('api/apostas', { method: 'POST',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apostas, por }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.erro || ('HTTP ' + r.status));
        try { sessionStorage.setItem('mkVoltar', '1'); } catch (e) {}
        location.reload();
      } catch (e) {
        if (st) st.textContent = 'não salvou: ' + e.message;
        b.disabled = false;
      }
    };
  });
  pane.querySelectorAll('[data-alocmes]').forEach(b => {
    b.onclick = () => { ALOCV.mes = +b.dataset.alocmes; pintarAba(tab); };
  });
  /* o seletor de exercício da aba Faturamento: repinta a aba, como os chips de
     centro de custo do SG&A — é o caminho que já redesenha os gráficos SVG */
  pane.querySelectorAll('[data-fatano]').forEach(b => {
    b.onclick = () => { FAT_ANO = +b.dataset.fatano; pintarAba(tab); };
  });
  /* o "+" da tabela Alocações DOM */
  pane.querySelectorAll('[data-radp]').forEach(b => {
    b.onclick = () => {
      const n = b.dataset.radp;
      if (RAD.abertos[n]) delete RAD.abertos[n]; else RAD.abertos[n] = 1;
      pintarAba(tab);
    };
  });
  /* setas do workflow de Novos Negócios */
  pane.querySelectorAll('[data-nnwf]').forEach(b => {
    b.onclick = () => { NNWF.etapa = b.dataset.nnwf; pintarAba(tab); };
  });
  /* "Pergunte sobre um cliente" (14/11/2026) — abrir, fechar, escolher e
     voltar mudam o que a tela mostra, então passam por `pintarAba` como
     qualquer outro `data-*` desta aba. */
  pane.querySelectorAll('[data-nnbusca-abrir]').forEach(b => {
    b.onclick = () => { NNBUSCA.aberto = true; NNBUSCA.cliente = null; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-nnbusca-fechar]').forEach(b => {
    b.onclick = () => { NNBUSCA.aberto = false; NNBUSCA.cliente = null; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-nnbusca-cliente]').forEach(b => {
    b.onclick = () => { NNBUSCA.cliente = b.dataset.nnbuscaCliente; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-nnbusca-voltar]').forEach(b => {
    b.onclick = () => { NNBUSCA.cliente = null; pintarAba(tab); };
  });
  /* clicar no fundo escuro fecha, clicar na caixa branca não propaga até lá */
  pane.querySelectorAll('#nn-busca-overlay').forEach(ov => {
    ov.onclick = e => {
      if (e.target.id !== 'nn-busca-overlay') return;
      NNBUSCA.aberto = false; NNBUSCA.cliente = null; pintarAba(tab);
    };
  });
  /* ⚠️ O FILTRO NÃO REPINTA — só mostra/esconde `.nn-busca-item` no próprio
     DOM. É a lição da busca de RH em departamentos: repintar a cada tecla
     perde o foco do campo; aqui nem precisa, porque filtrar não muda dado
     nenhum, só o que já está na lista. */
  pane.querySelectorAll('#nn-busca-filtro').forEach(inp => {
    inp.oninput = () => {
      const termo = inp.value.toLowerCase().trim();
      pane.querySelectorAll('.nn-busca-item').forEach(it => {
        const nome = (it.dataset.nnbuscaCliente || '').toLowerCase();
        it.style.display = (!termo || nome.indexOf(termo) >= 0) ? '' : 'none';
      });
    };
  });
  /* INFRA (16/11/2026) — status/unidade/tipo são filtros de UM valor cada,
     clicáveis: clicar no que já está marcado desmarca (mesma lição do
     "clique de novo desmarca" das barras de RH e do funil de NN). */
  pane.querySelectorAll('[data-infra-status]').forEach(b => {
    b.onclick = () => { const v = b.dataset.infraStatus;
      estI.status = estI.status === v ? null : v; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-infra-unidade]').forEach(b => {
    b.onclick = () => { const v = b.dataset.infraUnidade;
      estI.unidade = estI.unidade === v ? null : v; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-infra-tipo]').forEach(b => {
    b.onclick = () => { const v = b.dataset.infraTipo;
      estI.tipo = estI.tipo === v ? null : v; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-infra-limpar-campo]').forEach(b => {
    b.onclick = () => { estI[b.dataset.infraLimparCampo] = null; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-infra-limpar]').forEach(b => {
    b.onclick = () => { estI.status = estI.unidade = estI.tipo = null; pintarAba(tab); };
  });
  pane.querySelectorAll('[data-infra-ord]').forEach(b => {
    b.onclick = () => { const k = b.dataset.infraOrd;
      if (estI.ordC === k) estI.ordD = -estI.ordD;
      else { estI.ordC = k; estI.ordD = 1; }
      pintarAba(tab); };
  });
  pane.querySelectorAll('[data-infra-fold]').forEach(b => {
    b.onclick = () => { const k = b.dataset.infraFold; estI[k] = !estI[k]; pintarAba(tab); };
  });
  /* a ficha abre/fecha sem mexer nos filtros; clicar na mesma linha fecha */
  pane.querySelectorAll('[data-infra-item]').forEach(tr => {
    tr.onclick = () => { const v = +tr.dataset.infraItem;
      estI.aberto = estI.aberto === v ? null : v; pintarAba(tab); };
  });
  if (tab === 'sga') bindSgaChips();
  if (tab === 'drh' && SUB.drh === 'rhdep') bindRhDep();
  else if (tab === 'drh' && SUB.drh === 'rhaloc') bindRhAloc();
  else if (tab === 'drh' && SUB.drh !== 'quadro' && window.RAMPA) RAMPA.montar(SUB.drh);
}

function show(id){
  let pane = null;
  TABS.forEach(t => {
    const p = document.getElementById('pane-'+t.id);
    const btn = document.getElementById('tab-'+t.id);
    const on = t.id === id;
    if (on && !built[t.id]) { p.innerHTML = t.render(); built[t.id] = true; ligarAba(t.id, p); }
    p.classList.toggle('on', on);
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on) pane = p;
  });
  drawCharts(pane);
}

/* o selo da semana vem do datas.js, que a rotina reescreve toda execução */
document.getElementById('selo').textContent =
  (typeof SELO === 'string' && SELO) ? SELO : '';

document.getElementById('navTabs').innerHTML = TABS.map((t,i) =>
  '<button class="tab-btn'+(i===0?' active':'')+'" id="tab-'+t.id+'" role="tab" '+
  'aria-selected="'+(i===0)+'" aria-controls="pane-'+t.id+'">'+t.lab+'</button>').join('');
TABS.forEach(t => { document.getElementById('tab-'+t.id).onclick = () => show(t.id); });

/* os itens da home levam à aba. Delegado no documento porque o painel da home
   é montado sob demanda, como os outros — ligar no elemento exigiria religar a
   cada remontagem. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.home-item');
  if (b && b.dataset.ir) show(b.dataset.ir);
});

/* com uma aba só, a barra de navegação não navega para lugar nenhum — ela vira
   um rótulo. Fica escondida, e a aba única abre direto.
   ⚠️ E os painéis das abas que saíram precisam PERDER o `on` à mão: o `show()`
   só mexe nos painéis que estão em TABS, e o `pane-home` nasce com `on` no
   tpl_body.html. Sem isto, o painel do DRH abria com um bloco vazio em cima. */
/* ⚠️ A BARRA SÓ SOME COM UMA ABA. Ela sumia em todo painel recortado porque o
   único que existia tinha uma aba; num perfil de quatro, esconder a navegação
   deixaria três delas inalcançáveis. Quem decide é a CONTAGEM, não o fato de
   haver recorte. */
if (SO_ABAS) {
  if (TABS.length < 2) document.getElementById('navTabs').style.display = 'none';
  document.querySelectorAll('.pane').forEach(p => p.classList.remove('on'));
}
/* depois de salvar a marcação de apostas, a página recarrega (é o recarregar
   que aplica as marcas novas) e volta para onde a pessoa estava: a aba
   Faturamento com a tabela aberta, não a tela de Início */
const ABRIR_MARCACAO = (() => {
  try {
    if (sessionStorage.getItem('mkVoltar') !== '1') return false;
    sessionStorage.removeItem('mkVoltar');
    return TABS.some(t => t.id === 'fat');
  } catch (e) { return false; }
})();
if (ABRIR_MARCACAO) FOLDS.marcarApostas = true;
show(SO_ABAS ? (TABS[0] || {id: 'home'}).id : (ABRIR_MARCACAO ? 'fat' : 'home'));

/* redesenho dos gráficos ao redimensionar */
let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => drawCharts(), 160); });


/* ═══ Download da apresentação ═════════════════════════════════════════════
   O .pptx é gerado junto com este arquivo, a partir dos mesmos blocos de dados,
   e vai embutido aqui em base64 — o botão funciona offline, sem rede.        */
const PPTX_B64 = '__PPTX_B64__';
/* escrito à mão, e tem que bater com o OUT do ppt/deck.js */
/* ⚠️ NÃO escrever o nome à mão aqui. Ele tem de ser o MESMO do arquivo que o
   ppt/deck.js gerou, e enquanto eram dois valores separados eles divergiram
   mais de uma vez (o deck saiu como S37 na Semana 38). O deck.js grava
   ppt/pptx_nome.txt e o build.py substitui esta marca. */
const PPTX_NOME = '__PPTX_NOME__';
/* ⚠️ SEM BASE64, O BOTÃO SOME — e até 04/10/2026 ele não sumia. O `build.py`
   sempre disse que "sem o pptx o botão sai vazio", mas o que saía era um botão
   que baixava um .pptx de ZERO byte: `atob('')` não falha, devolve string vazia.
   No painel do DRH o deck não é embutido, e um download quebrado seria a
   primeira coisa que o time clicaria. */
if (!PPTX_B64) {
  const bp = document.getElementById('btnPptx');
  if (bp) bp.style.display = 'none';
}

/* um só caminho de download, usado pelo botão do topo e pelo do relatório do
   DRH: dois `onclick` quase iguais divergiriam na primeira correção. */
function baixarPptx(btn, b64, nome) {
  const rotulo = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Preparando…';
  try {
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([buf],
      { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }));
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    btn.textContent = 'Baixado ✓';
    setTimeout(() => { btn.innerHTML = rotulo; btn.disabled = false; }, 2200);
  } catch (e) {
    btn.textContent = 'Falhou — recarregue a página';
    setTimeout(() => { btn.innerHTML = rotulo; btn.disabled = false; }, 3000);
  }
}
document.getElementById('btnPptx').onclick = function(){
  baixarPptx(this, PPTX_B64, PPTX_NOME);
};

/* ═══ Relatório de Vagas R&S · o .pptx do DRH ═══════════════════════════════
   Nasceu do e-mail que o DRH manda à gerência toda semana (pedido do Fábio,
   08/10/2026). Vai embutido como o outro, dos mesmos dados da subaba Vagas.
   ⚠️ O BOTÃO VIVE DENTRO DA SUBABA, que é remontada a cada filtro — por isso o
   clique é DELEGADO no documento, e não ligado ao elemento. */
const PPTX_RS_B64 = '__PPTX_RS_B64__';
const PPTX_RS_NOME = '__PPTX_RS_NOME__';
window.RS_TEM_PPTX = !!PPTX_RS_B64;   /* o markup do botão consulta isto */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#drh-btnRS');
  if (!b || !PPTX_RS_B64) return;
  baixarPptx(b, PPTX_RS_B64, PPTX_RS_NOME);
});
