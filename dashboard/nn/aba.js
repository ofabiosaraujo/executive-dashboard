
/* ═══ ABA — NOVOS NEGÓCIOS ═════════════════════════════════════════════════
   Leitura em quatro camadas: indicadores, o workflow em setas (cada seta abre a
   lista das frentes daquela etapa), as duas pizzas do funil e a carteira por
   cliente em barras.
   Vocabulário: no board são "issues"; para o negócio são FRENTES. O status
   `Cancelled` do board aparece no dashboard como OPORTUNIDADE PERDIDA. */

/* uma cor por status; os três estágios de proposta ficam na mesma família de roxo —
   parentes à vista, mas separáveis quando viram fatias vizinhas de uma pizza */
/* Uma cor por status do board. ⚠️ Status sem cor aqui vira `undefined`, e o
   `txtOn` da pizza estoura lendo `.replace` de undefined — a aba inteira não
   desenha. Foi o que aconteceu na Semana 38, quando o board juntou `Análise de
   viabilidade técnica` e `Elaboração de proposta` em `Análise Técnica` e criou o
   status `Projeto`: o gen_nn.py já sabia da mudança, este mapa não. Os rótulos
   antigos ficam porque extrações anteriores ainda os trazem. */
const NN_COR = {
  'Prospecção':'#93A9B3', 'Lead':'#6C8794',
  'Análise Técnica':'#5E35B1',
  'Análise de viabilidade técnica':'#5E35B1', 'Elaboração de proposta':'#7E57C2',
  'Proposta pronta':'#B39DDB', 'Oportunidade':'#F7941D',
  // aceite do cliente: mesmo verde que a etapa `proj` do workflow
  'Projeto':'#2E7D32',
  'On hold':'#455A64', 'Done':'#7CB342', 'Cancelled':'#C0C7CB'
};
/* rótulo de vitrine de cada status do board. `Done` deixou de virar "Projeto"
   quando o board ganhou o status `Projeto` de verdade (S38): os dois passariam a
   aparecer com o mesmo nome. Hoje `Done` fica com o rótulo do próprio board, como
   no WF_FORA do gen_nn.py. */
const NN_ROT = { 'Projeto':'Oportunidade Ganha', 'Cancelled':'Oportunidade perdida' };
const nnrot = k => NN_ROT[k] || k;

/* cor de cada etapa do workflow. Perdida em ardósia escura hachurada em vez de
   vermelho: ao lado do verde de Projeto, o par verde/vermelho é justamente o que
   não se separa em daltonismo. */
const WF_COR = { lead:'#93A9B3', vt:'#5E35B1', opor:'#F7941D', proj:'#2E7D32',
                 hold:'#6C8794', perdida:'#37474F', done:'#1E88E5' };
/* ⚠️ O QUE CADA ETAPA É, para os hints (Fábio, 15/10/2026: o hint explica a
   coisa, não a coluna de onde ela sai). Os NOMES continuam sendo os do board —
   rebatizar seria inventar classificação por cima da do Jira (regra 3); o que
   se acrescenta é a descrição do passo.
   Etapa que o board invente chega à tela sem descrição, nunca sem hint: é a
   mesma reserva do `WF_COR`, que já derrubou a aba uma vez. */
const WF_DICA = {
  lead:    'Frentes no começo do funil: possíveis clientes mapeados e primeiros '+
           'contatos, ainda sem escopo fechado.',
  vt:      'A demanda virou escopo concreto e está em análise de viabilidade '+
           'técnica, antes de virar proposta.',
  opor:    'Proposta formal já enviada ao cliente, aguardando a decisão dele.',
  proj:    'Frente ganha: o cliente aceitou, e o projeto corre nos trâmites '+
           'internos para abrir.',
  hold:    'Frente pausada por decisão do cliente ou nossa. Não foi perdida — '+
           'continua na carteira ativa e pode voltar a andar.',
  perdida: 'Frente que não foi adiante: o cliente recusou ou desistiu.',
  done:    'Frente encerrada no board, fora do funil comercial.',
};
const wfdica = k => WF_DICA[k] || '';
/* o mesmo, para o funil de oportunidades — ali as camadas são os ESTÁGIOS do
   board, um por um, e não os grupos do workflow. Estágio novo entra sem
   descrição e a camada continua desenhada. */
const EST_DICA = {
  'Prospecção':      'Possíveis clientes mapeados, antes de qualquer conversa formal.',
  'Lead':            'Contato feito e interesse demonstrado — ainda sem escopo definido.',
  'Análise Técnica': 'A demanda virou escopo concreto e está em análise de '+
                     'viabilidade técnica, antes de virar proposta.',
  'Oportunidade':    'Proposta formal já enviada ao cliente, aguardando a decisão dele.',
  'Projeto':         'Frente ganha: o cliente aceitou, e o projeto corre nos '+
                     'trâmites internos para abrir.',
  'On hold':         'Frente pausada por decisão do cliente ou nossa — não foi perdida.',
  'Done':            'Frente encerrada no board, fora do funil comercial.',
  'Cancelled':       'Frente que não foi adiante: o cliente recusou ou desistiu.',
};
const estdica = k => EST_DICA[k] || '';
/* ⚠️ ETAPA SEM COR AQUI DERRUBAVA A ABA INTEIRA, e derrubou em 04/10/2026.
   `done` existia no workflow desde sempre, mas com ZERO frentes — e o
   `nnCarteira` só consulta a cor das etapas com `c.et[k] > 0`. No dia em que o
   board moveu três frentes para Done (R$ X), a cor virou `undefined`,
   `txtOn` estourou lendo `.replace` de undefined e a aba de Novos Negócios não
   desenhou — tela em branco, sem erro visível.
   É o MESMO acidente que o `NN_COR` teve na Semana 38 e que já tinha ganhado um
   cinza de reserva; o `WF_COR` ficou sem. Agora tem. Etapa nova continua
   merecendo cor própria: o cinza é rede, não solução. */
const COR_WF_RESERVA = '#9E9E9E';
const wfcor = k => WF_COR[k] || COR_WF_RESERVA;
/* As setas são todas brancas e a selecionada fica laranja: com uma cor por
   etapa, as quatro competiam entre si e não se lia qual estava ativa. O relevo
   (sombra embaixo e à direita) é o que diz que são botões. */
const nnv  = v => v == null ? '—' : mi(v/1e6);
const nnfr = n => n + (n === 1 ? ' frente' : ' frentes');
/* O cliente vem do ÉPICO da frente (Parent summary no export do Jira) e entra
   entre parênteses ao lado do nome — menos quando o título já o traz, para não
   sair "[WOODGROVE] Sustentabilidade 5.0 (Woodgrove)". */
const temCli = i => i.c && !i.n.toLowerCase().includes(i.c.toLowerCase());
const nncli = i => esc(i.n) + (temCli(i) ? ' <span class="nn-cli">(' + esc(i.c) + ')</span>' : '');

/* Pizza sem legenda própria — a legenda é uma só, compartilhada pelas duas. */
function nnPie(id, slices, fmt){
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const S = 208, r = S/2 - 4, cx = S/2, cy = S/2;
    const tot = slices.reduce((s,x) => s+x.v, 0);
    if (!tot) return;
    let ang = -Math.PI/2, s = '';
    slices.forEach(sl => {
      const frac = sl.v/tot, sweep = frac*Math.PI*2, end = ang + sweep;
      const x1 = cx + r*Math.cos(ang), y1 = cy + r*Math.sin(ang);
      const x2 = cx + r*Math.cos(end), y2 = cy + r*Math.sin(end);
      const d = frac >= 0.9999
        ? 'M '+cx+' '+(cy-r)+' A '+r+' '+r+' 0 1 1 '+(cx-0.01)+' '+(cy-r)+' Z'
        : 'M '+cx+' '+cy+' L '+x1.toFixed(2)+' '+y1.toFixed(2)+' A '+r+' '+r+' 0 '+
          (sweep > Math.PI ? 1 : 0)+' 1 '+x2.toFixed(2)+' '+y2.toFixed(2)+' Z';
      s += '<path class="pieslice" d="'+d+'" fill="'+sl.c+'" stroke="#fff" stroke-width="2">'+
        '<title>'+esc(nnrot(sl.n))+' — '+pctf(frac*100)+' · '+fmt(sl.v)+'</title></path>';
      const mid = ang + sweep/2;
      if (frac > 0.07){
        /* dentro da fatia, na cor que contrasta com ela */
        const lr = r*0.64;
        s += '<text x="'+(cx + lr*Math.cos(mid)).toFixed(1)+'" y="'+(cy + lr*Math.sin(mid)+4).toFixed(1)+
          '" text-anchor="middle" font-size="12.5" font-weight="700" fill="'+txtOn(sl.c)+
          '" pointer-events="none">'+nf0.format(frac*100)+'%</text>';
      } else if (frac > 0.004){
        /* fatia fina: rótulo fora, com filete ligando */
        const x3 = cx + (r+3)*Math.cos(mid), y3 = cy + (r+3)*Math.sin(mid);
        const x4 = cx + (r+11)*Math.cos(mid), y4 = cy + (r+11)*Math.sin(mid);
        const dir = Math.cos(mid) >= 0 ? 1 : -1;
        s += '<line x1="'+x3.toFixed(1)+'" y1="'+y3.toFixed(1)+'" x2="'+x4.toFixed(1)+'" y2="'+
          y4.toFixed(1)+'" stroke="'+sl.c+'" stroke-width="1"/>'+
          '<text x="'+(x4 + dir*3).toFixed(1)+'" y="'+(y4+4).toFixed(1)+'" text-anchor="'+
          (dir > 0 ? 'start' : 'end')+'" font-size="11" font-weight="700" fill="'+sl.c+
          '" pointer-events="none">'+nf1.format(frac*100)+'%</text>';
      }
      ang = end;
    });
    /* folga em volta do círculo: os rótulos das fatias finas ficam fora dele
       e, sem essa margem, o de uma fatia no topo era cortado */
    svg.setAttribute('viewBox','-22 -14 '+(S+44)+' '+(S+28));
    svg.setAttribute('height', S + 28);
    svg.innerHTML = s;
  };
  return '<div class="pieholder"><svg id="'+id+'" role="img" aria-label="'+esc(id)+'"></svg></div>';
}

/* ═══ "Em que pé estão" — duas pizzas e uma legenda ════════════════════════
   Duas porque o bloco carrega duas grandezas: quanto vale cada estágio e
   quantas frentes ele tem. Uma pizza só teria de escolher entre as duas — e
   como boa parte das ativas está sem cifra, a de valor sozinha subestimaria o
   topo do funil. Done e Cancelled ficam fora do círculo: são saídas do funil,
   não estágios em curso; somá-las ao mesmo total mediria "todas as frentes do
   ano" em vez de "o funil hoje". Elas seguem na legenda, com todos os status.

   ⚠️ Em 19/09 um funil de faixas largura-proporcional foi tentado aqui e voltou
   atrás no mesmo dia: as etapas não decrescem (13 · 0 · 11 · 7 · 5, com uma
   zerada no meio) e a silhueta saía truncada. O funil de 23/09 é OUTRO desenho e
   não cai nessa armadilha — os trapézios têm largura decorativa, em degraus
   fixos, e quem carrega o número é a coluna ao lado. Etapa zerada não vira
   camada, então não sobra degrau vazio. */
function nnFunil(N){
  const ATIV = N.estagios.filter(e => e.k !== 'Done' && e.k !== 'Cancelled');
  const FORA = N.estagios.filter(e => e.k === 'Done' || e.k === 'Cancelled');
  /* cinza neutro quando o board inventa um status que este arquivo ainda não
     conhece: melhor uma fatia sem identidade do que a aba inteira em branco */
  const cor  = e => NN_COR[e.k] || '#9E9E9E';
  const sl   = (e, v) => ({ n:e.k, v, c:cor(e) });
  const totV = ATIV.reduce((s,e) => s + e.v, 0);
  const totN = ATIV.reduce((s,e) => s + e.n, 0);

  return '<div class="sec-title sp"><span class="odot"></span>Pipeline por etapa</div>'+
    '<div class="card">'+
    '<div class="nn-pz">'+
      '<div class="nn-pz-one"><h4>Por valor estimado<small>'+mi(totV/1e6)+' em pipeline</small></h4>'+
        nnPie('svgNNval', ATIV.filter(e => e.v > 0).map(e => sl(e, e.v)), v => mi(v/1e6))+'</div>'+
      '<div class="nn-pz-one"><h4>Por quantidade<small>'+nnfr(totN)+' ativas</small></h4>'+
        nnPie('svgNNqtd', ATIV.filter(e => e.n > 0).map(e => sl(e, e.n)), nnfr)+'</div>'+
      nnFunilLeg(N, ATIV, FORA, cor, totN, totV)+
    '</div></div>';
}

/* ═══ Funil de oportunidades — no lugar da legenda das pizzas ══════════════
   Três colunas: # Frentes à esquerda, os trapézios no centro, Budget Estimado à
   direita, com faixa de cabeçalho escura em cima e rodapé cinza embaixo.

   ⚠️ A LARGURA DOS TRAPÉZIOS É DECORATIVA — degraus fixos, do mais largo ao
   mais estreito, na ordem do funil. Não é escala de nada, e é de propósito: a
   tentativa de 19/09 amarrou a largura ao dado e o desenho quebrou, porque as
   etapas daqui não decrescem. Quem informa é o número ao lado; o trapézio só diz
   "esta etapa vem depois daquela".

   ⚠️ ON HOLD NÃO É CAMADA. Como trapézio mais estreito, embaixo de Oportunidade
   Ganha, ele pareceria o estágio mais avançado do funil — e é o contrário: é
   frente pausada. Sai numa linha à parte, abaixo do desenho, mas ENTRA no total
   do rodapé, que tem de bater com os subtítulos das duas pizzas. */
function nnFunilLeg(N, ATIV, FORA, cor, totN, totV){
  /* as camadas saem dos MESMOS dados das pizzas, na ordem em que o board as
     devolve: etapa que ganhar frente amanhã (Lead, Proposta pronta) entra
     sozinha na posição certa, sem ninguém mexer aqui */
  const camadas = ATIV.filter(e => e.n > 0 && e.k !== 'On hold');
  const hold = ATIV.filter(e => e.k === 'On hold' && e.n > 0);
  const n = camadas.length;

  /* contraste do texto pela luminância da própria cor — a Prospecção é clara
     (#93A9B3) e texto branco nela não se lê */
  const claro = (hex) => {
    const h = String(hex).replace('#','');
    const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
    return (0.299*r + 0.587*g + 0.114*b) > 150;
  };

  const linha = (e, i) => {
    /* 100% no topo, 46% na base: o estreitamento é constante entre as camadas */
    const w1 = 100 - i * (54 / Math.max(n, 1));
    const w2 = 100 - (i + 1) * (54 / Math.max(n, 1));
    const c = cor(e);
    const dica = (estdica(e.k) ? estdica(e.k)+'\n\n' : '')+
      nnrot(e.k)+': '+e.n+' frente'+(e.n === 1 ? '' : 's')+' · '+mi(e.v/1e6)+
      (e.sem ? '\n'+e.sem+' sem estimativa — a cifra é piso, não total.' : '');
    return '<div class="fq-row" title="'+esc(dica)+'">'+
      '<div class="fq-q">'+e.n+'</div>'+
      '<div class="fq-mid"><div class="fq-tr" style="background:'+c+
        ';clip-path:polygon('+((100-w1)/2)+'% 0, '+((100+w1)/2)+'% 0, '+
        ((100+w2)/2)+'% 100%, '+((100-w2)/2)+'% 100%)">'+
        '<span'+(claro(c) ? ' class="esc"' : '')+'>'+esc(nnrot(e.k))+'</span></div></div>'+
      '<div class="fq-v">'+mi(e.v/1e6)+
        (e.sem ? '<small>'+e.sem+' s/ valor</small>' : '')+'</div>'+
    '</div>';
  };

  return '<div class="fq">'+
    '<div class="fq-cab"><span># Frentes</span><span>Funil de oportunidades</span>'+
      '<span>Budget Estimado</span></div>'+
    camadas.map(linha).join('')+
    '<div class="fq-pe" title="'+esc('Tudo o que está vivo no funil comercial: '+
      'as camadas acima mais as frentes pausadas.\n\nNão inclui o que já saiu — '+
      'frente ganha, perdida ou encerrada.')+'"><span>'+totN+
      '</span><span>Pipeline de Oportunidades</span>'+
      '<span>'+mi(totV/1e6)+'</span></div>'+
    /* On hold vem DEPOIS do rodapé (pedido do Fábio, 24/09/2026): antes ele
       ficava entre a última camada e o total, e ali parecia mais um degrau do
       funil. Ele continua somando no total — é frente pausada, não perdida —,
       mas não é etapa do caminho e agora se lê como o que é. */
    hold.map(e => '<div class="fq-row fq-hold" title="'+esc(estdica(e.k)+
        '\n\nEntra no total acima, mas não é um degrau do caminho: por isso fica '+
        'fora da sequência.')+'">'+
      '<div class="fq-q">'+e.n+'</div>'+
      '<div class="fq-mid"><span class="fq-key" style="background:'+cor(e)+'"></span>'+
        esc(nnrot(e.k))+'<small>pausadas — fora da sequência, mas no total acima</small></div>'+
      '<div class="fq-v">'+mi(e.v/1e6)+
        (e.sem ? '<small>'+e.sem+' s/ valor</small>' : '')+'</div></div>').join('')+
    (FORA.some(e => e.n > 0)
      ? '<p class="fq-fora">Fora do funil: '+FORA.filter(e => e.n > 0).map(e =>
          esc(nnrot(e.k))+' '+e.n+' ('+mi(e.v/1e6)+')').join(' · ')+
        ' — não entram nas pizzas nem no total.</p>'
      : '')+
  '</div>';
}

/* ═══ Workflow das oportunidades ═══════════════════════════════════════════
   Quatro setas, na ordem em que a oportunidade caminha, e cada uma é um botão:
   clicar troca a tabela abaixo. Depois das setas vêm duas saídas do caminho —
   On hold e oportunidade perdida — que não são etapas, mas também não podem
   desaparecer da base. A etapa aberta por padrão é Oportunidade.
   ⚠️ `Projeto` é o status Done do board. Nas duas frentes que estão lá o último
   comentário fala de oportunidade perdida: o board pode estar usando Done como
   "encerrado" e não como "convertido". */
const NNWF = { etapa: 'opor' };

/* o que entra em cada etapa — texto do time de Novos Negócios, mostrado junto
   com a tabela da etapa aberta. On hold e Cancelled não têm definição de
   negócio: são o status do board, e é isso que a linha diz. */
const WF_DEF = {
  lead:    'Frentes que ainda estão em levantamento de requisitos pelo time de NN.',
  vt:      'Análise de viabilidade e elaboração de proposta pelo time técnico.',
  opor:    'Frentes cuja proposta já foi enviada ou apresentada ao cliente, ou está em fase de PT.',
  proj:    'Frentes em processo interno para virar projeto.',
  hold:    'Frentes pausadas — status On hold no board.',
  perdida: 'Frentes descartadas — status Cancelled no board.',
};

function nnWorkflow(N){
  const etapas = N.wf.filter(w => !w.fora);
  const saidas = N.wf.filter(w => w.fora);
  const sel = N.wf.some(w => w.k === NNWF.etapa) ? NNWF.etapa : 'opor';
  const atual = N.wf.find(w => w.k === sel);
  /* ⚠️ A ORDEM É A DO ÚLTIMO COMENTÁRIO, o mais recente no topo (Fábio,
     14/10/2026) — era por valor estimado. Quem abre esta tabela quer saber o
     que se mexeu, e a frente de R$ X parada desde setembro não é a notícia
     da semana; a de R$ X comentada ontem é.

     ⚠️ A DATA VEM `dd/mm/aaaa` E NÃO PODE SER COMPARADA COMO TEXTO: "09/10" é
     menor que "25/09" na ordem alfabética, e a lista sairia embaralhada com
     cara de ordenada. Ela é virada em `AAAAMMDD`, que aí compara certo como
     string — sem `Date` e sem fuso no meio.
     Frente sem comentário no Jira não tem data: vai para o FIM, não para o
     topo, porque "sem notícia" não é notícia recente. O valor e o nome seguem
     como desempate, para a ordem não dançar entre dois renders. */
  const dComent = i => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(((i.lc || {}).d) || '');
    return m ? m[3] + m[2] + m[1] : '';
  };
  const itens = N.issues.filter(i => i.wf === sel)
    .slice().sort((a,b) => dComent(b).localeCompare(dComent(a)) ||
                           (b.v || 0) - (a.v || 0) || a.n.localeCompare(b.n,'pt-BR'));

  const seta = w => {
    const on = w.k === sel;
    /* a sombra vive no wrapper, não no botão: pela ordem de composição do CSS o
       clip-path é aplicado DEPOIS do filter, então um drop-shadow no próprio
       botão sairia recortado junto com a seta e desapareceria. */
    return '<div class="wf-item'+(on ? ' on' : '')+'">'+
      '<button type="button" class="wf-seta'+(on ? ' on' : '')+'" data-nnwf="'+w.k+'" '+
      'aria-pressed="'+on+'">'+
      '<span class="wf-rot">'+esc(w.rot)+'</span>'+
      '<span class="wf-n">'+nnfr(w.n)+'</span>'+
      '<span class="wf-v">'+(w.v > 0 ? mi(w.v/1e6) : '—')+'</span></button></div>';
  };
  const chip = w => {
    const on = w.k === sel;
    return '<button type="button" class="wf-saida'+(on ? ' on' : '')+'" data-nnwf="'+w.k+'" '+
      'aria-pressed="'+on+'" style="--wf:'+wfcor(w.k)+'">'+
      '<span class="wf-key"></span>'+esc(w.rot)+
      '<b>'+w.n+'</b><span class="wf-cv">'+(w.v > 0 ? mi(w.v/1e6) : '—')+'</span></button>';
  };

  const linhas = itens.length
    ? itens.map(i => '<tr>'+
        '<td class="l"><span class="vg">'+esc(i.n)+
          /* o CRM já marcou a oportunidade como ganha, mas o board não moveu */
          (i.crm && /ganha/i.test(i.crm.fase) ? '<span class="nn-ganha">ganha no CRM</span>' : '')+
          '</span>'+
          /* o export da Semana 37 não traz a chave da issue */
          '<small>'+(i.k ? esc(i.k)+' · ' : '')+esc(nnrot(i.e))+'</small></td>'+
        '<td class="l">'+esc(i.c || '—')+'</td>'+
        /* o campo Last Comment não carrega data; só o fallback das colunas
           Comment tem, e aí a data aparece embaixo do texto.
           ⚠️ UMA LINHA POR PADRÃO (avaliação de UX, 2026-11-13). O corte em 190
           caracteres continuava enchendo 2-3 alturas de linha porque a coluna
           tem só 420px — o texto cabia no limite de caracteres, não na largura
           da célula. Comentário curto (≤90) aparece inteiro, sem toggle nenhum:
           não há o que resumir. Comentário mais longo vira <details>, com um
           resumo de uma linha e o texto inteiro só quando aberto — zero JS novo. */
        '<td class="l lc">'+(i.lc
          ? (i.lc.t.length > 90
              ? '<details class="lc-det"><summary class="lc-t" title="'+esc(i.lc.t)+'">'+
                  esc(i.lc.t.slice(0, 89).trimEnd())+'…</summary>'+
                  '<p class="lc-full">'+esc(i.lc.t)+'</p></details>'
              : '<span class="lc-t">'+esc(i.lc.t)+'</span>')+
            (i.lc.d ? '<small>'+esc(i.lc.d)+'</small>' : '')
          : '<span class="lc-vz">sem comentário no Jira</span>')+'</td>'+
        '<td class="l">'+esc(i.d || '—')+'</td>'+
        '<td'+(i.crm ? ' title="Esta frente não tem estimativa no board do Jira; '+
          'o valor mostrado é o que o CRM registra para ela."' : '')+'>'+
          nnv(i.v)+(i.crm ? '<small class="nn-src">CRM</small>' : '')+'</td>'+
        '<td>'+(i.prev ? esc(i.prev) : '<span class="lc-vz">—</span>')+'</td></tr>').join('')
    : '<tr><td colspan="6" class="l" style="color:var(--ink4)">Nenhuma frente nesta etapa '+
      'na extração atual.</td></tr>';

  return '<div class="sec-title sp"><span class="odot"></span>Workflow das oportunidades</div>'+
    '<p class="wf-dica">Clique em uma etapa para ver as frentes.</p>'+
    '<div class="wf-fluxo">'+etapas.map(seta).join('')+'</div>'+
    '<div class="wf-saidas">'+saidas.map(chip).join('')+'</div>'+
    '<div class="card wf-card">'+
      '<div class="wf-cab"><b style="color:'+wfcor(sel)+'">'+esc(atual.rot)+'</b>'+
        '<span>'+nnfr(atual.n)+(atual.v > 0 ? ' · '+mi(atual.v/1e6) : '')+
        (atual.sem ? ' · '+atual.sem+' sem valor estimado' : '')+'</span></div>'+
      '<p class="wf-def">'+esc(WF_DEF[sel] || '')+'</p>'+
      '<div class="tblwrap"><table class="wide wf-tbl"><thead><tr>'+
        '<th class="l">Frente</th><th class="l">Cliente</th><th class="l">Status</th>'+
        '<th class="l">Responsável</th><th>Valor estimado</th><th>Previsão</th>'+
      '</tr></thead><tbody>'+linhas+'</tbody></table></div>'+
    '</div>';
}

/* ═══ Carteira por cliente ═════════════════════════════════════════════════
   Duas barras por cliente. A primeira, empilhada pelas etapas do workflow, diz
   quantas frentes e em que pé elas estão. A segunda, proporcional ao valor,
   diz quanto o cliente pesa — porque quatro frentes pequenas e uma grande dão a
   mesma barra de contagem e carteiras muito diferentes.

   ⚠️ A barra de valor não existia justamente porque parte das frentes ativas
   não tem cifra, e uma barra sozinha faria "cliente sem orçamento" parecer
   "cliente pequeno". A ressalva continua de pé — e é por isso que a barra é
   composta: a parte conhecida vai sólida, e o cliente que ainda tem frente sem
   estimativa ganha hachura no resto da linha, dizendo que ali falta número, não
   que ali não há nada. */
/* ⚠️ VIROU TABELA, E RECOLHIDA (Fábio, 14/10/2026: "melhor isso virar uma
   tabela oculta que ao clicar expande — veja a melhor forma de organizar").

   O que não funcionava no desenho de barras:

   · **21 linhas, 8 delas sem nada.** Lucerne, Margie, Humongous, Treyline, FINEP, SC
     Relecloud, DATUM e BELLOWS têm uma frente perdida cada e valor nenhum. Ocupavam
     metade da altura do bloco para dizer "aqui não há carteira". Agora a cauda
     fica atrás de uma linha só — "+ N clientes sem frente ativa" —, que abre.
   · **A barra empilhada escondia a contagem.** O número só era impresso no
     segmento com 2 ou mais; um cliente com 1 em cada etapa aparecia como uma
     barra listrada muda. Numa tabela cada etapa tem a sua coluna e o número
     está sempre lá.
   · **"Frentes" somava o que está vivo com o que acabou.** Adventura aparecia com
     9 frentes, das quais 2 on hold e 1 perdida. A tabela separa: ATIVAS é o que
     está no funil, e o que saiu dele vai para a última coluna.

   ⚠️ A ORDEM É POR VALOR ATIVO, não por contagem: quatro frentes pequenas e uma
   grande dão a mesma linha de contagem e carteiras muito diferentes. Cliente
   sem cifra desempata por frentes ativas, para não cair no fim só por não ter
   orçamento.
   ⚠️ E a ressalva da hachura continua: parte das frentes ativas não tem
   estimativa, então a cifra é PISO, nunca o total. O "+n?" ao lado do valor diz
   quantas faltam — sem isso, "cliente sem orçamento" se lê como "cliente
   pequeno". */
function nnCarteira(N){
  /* ⚠️ ON HOLD CONTA NAS ATIVAS, e a primeira versão desta tabela o pôs em
     "fora do funil": Adventura saía com 6 nas colunas de etapa e **8** na coluna
     Ativas, sem nada explicando os dois que faltavam — e ALPINE e WINGTIP, que só
     têm frente pausada, apareciam com todas as etapas vazias e Ativas 1.
     Parcelas que não fecham com o total da própria linha é o que a regra 4
     existe para impedir, e num quadro de contagens se lê como erro.
     A regra da casa (24/09/2026) é que on hold **não é camada do funil** mas
     **soma no total** — frente pausada não é perdida. Então ele ganha coluna
     própria, depois das etapas e antes do total:

         lead + análise + oportunidade + ganha + on hold = ATIVAS

     "Fora do funil" fica com o que de fato saiu: perdida e done. */
  const ATIVAS = N.wf.filter(w => !w.fora);      // lead · vt · opor · proj
  const HOLD   = N.wf.filter(w => w.k === 'hold');
  const COLS   = ATIVAS.concat(HOLD);
  const FORA   = N.wf.filter(w => w.fora && w.k !== 'hold');   // perdida · done
  const lista = N.carteira.slice().sort((a,b) =>
    (b.v - a.v) || (b.ativas - a.ativas) || (b.n - a.n) || a.c.localeCompare(b.c,'pt-BR'));
  const vivos = lista.filter(c => c.ativas > 0);
  const mortos = lista.filter(c => !c.ativas);
  const maxV = Math.max(...lista.map(c => c.v || 0), 1);
  const totV = lista.reduce((s,c) => s + (c.v || 0), 0);
  const aberto = !!FOLDS['nncart'];
  const caudaAberta = !!FOLDS['nncart-cauda'];

  /* o tooltip lista os títulos das frentes daquela etapa — é a pergunta que a
     célula provoca ("quais são essas três?"). Título longo é cortado e, acima
     de 12, o resto vira contagem. */
  const nomes = (cli, k) => {
    const ii = N.issues.filter(i => i.c === cli && i.wf === k);
    const cur = ii.slice(0, 12).map(i =>
      '· ' + (i.n.length > 64 ? i.n.slice(0, 63).trimEnd() + '…' : i.n));
    if (ii.length > 12) cur.push('· + ' + (ii.length - 12) + ' outras');
    return cur.join('\n');
  };
  const cel = (c, w) => {
    const n = c.et[w.k] || 0;
    if (!n) return '<td class="z">—</td>';
    return '<td title="'+esc((wfdica(w.k) ? wfdica(w.k)+'\n\n' : '')+
      c.c+' — '+w.rot+': '+nnfr(n)+'\n'+nomes(c.c, w.k))+
      '"><b style="color:'+wfcor(w.k)+'">'+n+'</b></td>';
  };
  const linha = c => {
    const sv = c.semValor || 0;
    const tv = esc(c.c)+' — '+(c.v > 0 ? mi(c.v/1e6)+' em frentes ativas' : 'sem valor estimado')+
      (sv ? '\n'+nnfr(sv)+' sem estimativa: o valor real é maior' : '');
    const nFora = FORA.reduce((s,w) => s + (c.et[w.k] || 0), 0);
    const somaCols = COLS.reduce((s,w) => s + (c.et[w.k] || 0), 0);
    return '<tr'+(c.ativas ? '' : ' class="off"')+'>'+
      '<td class="l nome" title="'+esc(c.c)+'">'+esc(c.c)+'</td>'+
      COLS.map(w => cel(c, w)).join('')+
      /* ⚠️ se um dia a soma das colunas deixar de bater com `c.ativas`, o
         número aparece com a divergência ao lado em vez de escolher um dos
         dois em silêncio — é a regra 4 aplicada à própria linha */
      '<td class="tot"'+(somaCols !== c.ativas
        ? ' title="'+esc('As colunas somam '+somaCols+' e a base diz '+c.ativas+
            ' — há etapa fora das mostradas aqui.')+'" style="color:#BF360C"' : '')+'>'+
        (c.ativas || '—')+(somaCols !== c.ativas ? ' ⚠' : '')+'</td>'+
      /* sólido = cifra orçada · hachura = o que ainda não tem estimativa */
      '<td class="vb" title="'+tv+'">'+
        ((c.v > 0 || sv) ? '<span class="vbar">'+
          (c.v > 0 ? '<i class="'+(sv ? '' : 'cheio')+'" style="width:'+
            Math.max(c.v/maxV*100, 2).toFixed(2)+'%"></i>' : '')+
          (sv ? '<b></b>' : '')+'</span>' : '')+'</td>'+
      '<td class="val'+(c.v > 0 ? '' : ' z')+'" title="'+tv+'">'+
        (c.v > 0 ? mi(c.v/1e6) : '—')+(sv ? '<sup>+'+sv+'?</sup>' : '')+'</td>'+
      '<td class="pc'+(c.v > 0 ? '' : ' z')+'">'+(c.v > 0 && totV ? pctf(c.v/totV*100) : '—')+'</td>'+
      '<td class="fora'+(nFora ? '' : ' z')+'" title="'+esc(nFora
        ? FORA.filter(w => c.et[w.k]).map(w => w.rot+': '+c.et[w.k]).join('\n')
        : 'Nenhuma frente fora do funil.')+'">'+
        (nFora ? FORA.filter(w => c.et[w.k]).map(w =>
          '<span style="color:'+wfcor(w.k)+'">'+c.et[w.k]+'</span>').join('<i>·</i>') : '—')+'</td>'+
    '</tr>';
  };

  const corpo = vivos.map(linha).join('')+
    (mortos.length
      ? '<tr class="cauda"><td colspan="'+(COLS.length+6)+'">'+
          '<button type="button" class="cauda-b" data-fold="nncart-cauda" '+
          'aria-expanded="'+caudaAberta+'" title="'+esc(
            'Clientes sem nenhuma frente no funil hoje — o que existe deles já foi '+
            'perdido, pausado ou encerrado. Ficam recolhidos porque são '+mortos.length+
            ' linhas sem carteira ativa.')+'">'+
          '<span class="chev">▶</span>'+mortos.length+' clientes sem frente ativa'+
          '</button></td></tr>'+
        (caudaAberta ? mortos.map(linha).join('') : '')
      : '');

  return '<div class="sec-title sp fold"><button class="fold-h" type="button" '+
      'data-fold="nncart" aria-expanded="'+aberto+'"><span class="chev">▶</span>'+
      '<span>Carteira por cliente</span>'+
      '<span class="nn-tag" style="color:var(--ink3)">'+N.carteira.length+' clientes · '+
        mi(totV/1e6)+' ativos</span>'+
      (aberto ? '' : '<span class="dica">clique para abrir</span>')+
      '</button></div>'+
    (aberto ? '<div class="card">'+
      '<div class="tblwrap"><table class="wide cart-tbl"><thead><tr>'+
        '<th class="l">Cliente</th>'+
        COLS.map(w => '<th title="'+esc(wfdica(w.k) || w.rot)+'"><i class="pt" style="background-color:'+
          wfcor(w.k)+'"></i>'+esc(w.rot)+'</th>').join('')+
        '<th title="'+esc('Todas as frentes do cliente que ainda estão vivas. '+
          'On hold conta aqui: frente pausada não é frente perdida.\n\n'+
          COLS.map(w => w.rot).join(' + ')+' = Ativas.')+'">Ativas</th>'+
        '<th class="l" title="'+esc('O tamanho da carteira do cliente, comparado '+
          'com o maior cliente da lista.\n\nA parte sólida é a cifra já orçada; '+
          'a hachurada é a frente que ainda não tem estimativa.')+'">Peso</th>'+
        '<th title="'+esc('Quanto somam as frentes ativas deste cliente. É piso, '+
          'não total: frente sem estimativa entra como zero.')+'">Valor ativo</th>'+
        '<th title="'+esc('Quanto este cliente representa do valor ativo de toda '+
          'a carteira.')+'">%</th>'+
        '<th title="'+esc('Frentes que saíram do funil e não voltam: '+
          FORA.map(w => w.rot).join(' · ')+'.\n\nNão entram em "Ativas".')+
        '">Fora do funil</th>'+
      '</tr></thead><tbody>'+corpo+'</tbody></table></div>'+
      '<p class="card-note" style="margin:10px 0 0" title="'+esc(
        'O valor é o das frentes ATIVAS. Onde há "+n?", o cliente ainda tem frente sem '+
        'estimativa e a barra sólida é só o que já está orçado — a cifra é piso, não total.')+
        '">Ordenado pelo <b>valor ativo</b>. <b>+n?</b> = frentes ativas ainda sem estimativa: '+
        'a cifra do cliente é piso, não total.</p>'+
    '</div>' : '');
}

function renderNN(){
  const nav = subNav('nn', [{id:'geral', lab:'Visão geral'}, {id:'indic', lab:'Indicadores'}]);
  const busca = nnBuscaBox(NN);
  if (SUB.nn === 'indic') return nav + busca + '<div class="ind-root">'+renderNNIndic()+'</div>';
  return nav + busca + renderNNGeral();
}

/* ═══ "Pergunte sobre um cliente" (14/11/2026) ══════════════════════════════
   Pedido do Fábio: um botão que abre uma caixa perguntando de qual cliente a
   pessoa quer saber, com a lista de todos os clientes do pipeline de Novos
   Negócios; escolhido um, mostra um resumo das frentes dele.

   ⚠️ NÃO É UMA SEGUNDA LEITURA DA CARTEIRA. O resumo lê o MESMO `N.carteira`
   (o agregado por cliente que "Carteira por cliente" já usa) e o MESMO
   `N.issues` (a lista de frentes) — escrever uma segunda definição de
   "frente ativa" aqui divergiria da tabela no primeiro ajuste de qualquer
   uma das duas (regra 4). Esta caixa é só OUTRO CAMINHO até o mesmo dado,
   para quem quer ir direto a um cliente sem abrir a tabela inteira.

   ⚠️ O FILTRO DA LISTA NÃO REPINTA A ABA. Ele é ligado direto no `<input>`
   (ver `ligarAba`, `tpl_script2.js`) e só mostra/esconde `.nn-busca-item` no
   próprio DOM — é a lição da busca de RH em departamentos: repintar a cada
   tecla perde o foco do campo. Trocar de cliente ou fechar a caixa, esses
   sim, mudam dado na tela e passam por `pintarAba`, como todo `data-*` desta
   aba. */
const NNBUSCA = { aberto: false, cliente: null };

function nnBuscaResumo(N, nomeCli){
  const c = N.carteira.find(x => x.c === nomeCli);
  if (!c) return '<p class="vazio">Cliente não encontrado na extração atual.</p>';
  const ATIVAS = N.wf.filter(w => !w.fora);
  const HOLD   = N.wf.filter(w => w.k === 'hold');
  const COLS   = ATIVAS.concat(HOLD);
  const FORA   = N.wf.filter(w => w.fora && w.k !== 'hold');
  const frentes = N.issues.filter(i => i.c === nomeCli)
    .slice().sort((a,b) => (b.v || 0) - (a.v || 0) || a.n.localeCompare(b.n, 'pt-BR'));

  const pills = COLS.filter(w => c.et[w.k]).map(w =>
    '<span class="pill" style="background:'+wfcor(w.k)+'1a;color:'+wfcor(w.k)+'">'+
      esc(w.rot)+' · '+nnfr(c.et[w.k])+'</span>').join('');
  const foraPills = FORA.filter(w => c.et[w.k]).map(w =>
    esc(w.rot)+' '+c.et[w.k]).join(' · ');

  const linhas = frentes.length ? frentes.map(i => '<tr>'+
      '<td class="l"><span class="vg">'+esc(i.n)+'</span>'+
        (i.k ? '<small>'+esc(i.k)+'</small>' : '')+'</td>'+
      '<td><span class="pill" style="background:'+wfcor(i.wf)+'1a;color:'+wfcor(i.wf)+'">'+
        esc(nnrot(i.e))+'</span></td>'+
      '<td class="l">'+esc(i.d || '—')+'</td>'+
      '<td'+(i.crm ? ' title="Esta frente não tem estimativa no board do Jira; o valor '+
        'mostrado é o que o CRM registra para ela."' : '')+'>'+
        nnv(i.v)+(i.crm ? '<small class="nn-src">CRM</small>' : '')+'</td>'+
      /* ⚠️ SEM CORTE AQUI, ao contrário do workflow (regra do Fábio, 16/11/2026):
         lá a tabela lista TODAS as frentes de TODOS os clientes, e uma linha
         tem de caber; aqui são as poucas frentes de UM cliente só — é
         literalmente o lugar que existe pra mostrar o comentário inteiro. */
      '<td class="l lc">'+(i.lc
        ? '<span class="lc-t">'+esc(i.lc.t)+'</span>'+
          (i.lc.d ? '<small>'+esc(i.lc.d)+'</small>' : '')
        : '<span class="lc-vz">sem comentário no Jira</span>')+'</td>'+
    '</tr>').join('')
    : '<tr><td colspan="5" class="l" style="color:var(--ink4)">Nenhuma frente deste '+
      'cliente na extração atual.</td></tr>';

  return '<div class="nn-busca-resumo">'+
    '<div class="nn-busca-resumo-cab"><b>'+esc(c.c)+'</b>'+
      '<span>'+(c.v > 0 ? mi(c.v/1e6)+' em frentes ativas' : 'sem valor estimado em frentes ativas')+
        (c.semValor ? ' · '+nnfr(c.semValor)+' sem estimativa' : '')+'</span></div>'+
    (pills ? '<div class="nn-busca-pills">'+pills+'</div>'
           : '<p class="vazio" style="margin:6px 0 0">Sem frente ativa hoje.</p>')+
    (foraPills ? '<p class="card-note" style="margin:8px 0 0">Fora do funil: '+
      esc(foraPills)+' — não entram nas pills acima.</p>' : '')+
    '<div class="tblwrap" style="margin-top:14px"><table class="wide nn-busca-tbl"><thead><tr>'+
      '<th class="l">Frente</th><th class="l">Status</th><th class="l">Responsável</th>'+
      '<th>Valor</th><th class="l">Último comentário</th>'+
    '</tr></thead><tbody>'+linhas+'</tbody></table></div>'+
  '</div>';
}

function nnBuscaBox(N){
  const lista = N.carteira.slice().sort((a,b) => a.c.localeCompare(b.c, 'pt-BR'));
  const dentro = !NNBUSCA.aberto ? '' :
    '<div class="nn-busca-overlay" id="nn-busca-overlay">'+
      '<div class="nn-busca-caixa" role="dialog" aria-modal="true" '+
        'aria-label="Pergunte sobre um cliente">'+
        '<button type="button" class="nn-busca-fechar" data-nnbusca-fechar '+
          'aria-label="Fechar">&times;</button>'+
        (NNBUSCA.cliente
          ? '<button type="button" class="nn-busca-voltar" data-nnbusca-voltar>'+
              '&larr; trocar de cliente</button>'+
            nnBuscaResumo(N, NNBUSCA.cliente)
          : '<h3>Qual cliente você quer consultar?</h3>'+
            '<input type="text" class="nn-busca-filtro" id="nn-busca-filtro" '+
              'placeholder="Buscar cliente…" autocomplete="off">'+
            '<div class="nn-busca-lista">'+
              (lista.length ? lista.map(c =>
                '<button type="button" class="nn-busca-item" data-nnbusca-cliente="'+esc(c.c)+'">'+
                  '<span>'+esc(c.c)+'</span><small>'+
                  (c.ativas ? nnfr(c.ativas)+' ativas'+(c.v > 0 ? ' · '+mi(c.v/1e6) : '')
                            : 'sem frente ativa')+
                  '</small></button>').join('')
                : '<p class="vazio">Nenhum cliente na extração atual.</p>')+
            '</div>')+
      '</div>'+
    '</div>';
  return '<button type="button" class="btn-dl nn-busca-abrir" data-nnbusca-abrir>'+
    '<span aria-hidden="true">?</span> Perguntar sobre um cliente</button>'+dentro;
}

/* ═══ Subaba "Indicadores" (12/11/2026) ═════════════════════════════════════
   Pedido do Fábio Araújo, a partir do documento "Indicadores de Desempenho —
   Novos Negócios ORION". V1 ENXUTA, por decisão do Fábio (Silva): só o que
   o board de hoje sustenta sem inventar número — o resto fica NOMEADO como
   bloqueado, nunca calculado por aproximação (regra 4).

   ⚠️ O FUNIL DE 7 ETAPAS DO DOCUMENTO NÃO É O DESTE BOARD. Os status reais do
   Jira (Prospectar, Proposta em Elaboração, Oportunidade, Projeto…) batem com
   o funil de 4 etapas que o `gen_nn.py`/`WF` já lê — não com "Novo contato →
   Em triagem → Alinhamento com cliente → Pronto para TT…" do documento. Esta
   subaba lê o board que existe, não o que o documento descreve; se um dia o
   board mudar para bater com o documento, o `WF` muda primeiro (regra 1).

   ⚠️ AS TRÊS LACUNAS NÃO SÃO TEXTO FIXO. Elas saem de `N.indic.lacunas`,
   escritas pelo `gen_nn.py` — o mesmo lugar que, no dia em que o Reason for
   Losing a Proposal passar a ser preenchido, deixa de listar essa lacuna sem
   ninguém precisar lembrar de tirar um parágrafo da aba. */
/* Ícones inline (sem CDN, sem fonte de ícone — regra 6), um por categoria de
   indicador. `currentColor` herda a cor do elemento que os envolve. */
const IND_ICO = {
  alvo:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" '+
           'stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>'+
           '<circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg>',
  relogio: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" '+
           'stroke-width="2"><circle cx="12" cy="12" r="9"/>'+
           '<path d="M12 7.5v5l3.2 1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pessoas: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" '+
           'stroke-width="2"><circle cx="9" cy="8" r="3"/>'+
           '<path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke-linecap="round" stroke-linejoin="round"/>'+
           '<circle cx="17.5" cy="9.3" r="2.2"/>'+
           '<path d="M15.9 13.1c2.4.5 3.9 2.6 3.9 5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  barras:  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" '+
           'stroke-width="2.2"><path d="M4.5 20V12M12 20V4M19.5 20v-7" stroke-linecap="round"/></svg>',
  alerta:  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" '+
           'stroke-width="2"><path d="M12 4.2 2.3 20h19.4L12 4.2Z" stroke-linejoin="round"/>'+
           '<path d="M12 10v4" stroke-linecap="round"/>'+
           '<circle cx="12" cy="17" r=".15" fill="currentColor" stroke="currentColor" stroke-width="1.8"/></svg>',
};

/* Título de seção com o ícone da categoria — mesma marcação de sempre
   (.sec-title .odot), só com um <span> a mais na frente do texto. */
const indSecTit = (ico, texto) => '<div class="sec-title sp"><span class="odot"></span>'+
  '<span class="ind-ico">'+ico+'</span>'+esc(texto)+'</div>';

/* Donut compacto para a composição ganhas×perdidas da Taxa de vitória.
   ⚠️ NÃO REUSA nnPie: aquela função tem o tamanho (208px) e o rótulo dentro
   da fatia fixos no código, pensados para a pizza grande da "Visão geral" —
   mudar isso para caber aqui mudaria a pizza grande junto. Aqui os números já
   estão escritos no cartão ao lado; o círculo só precisa mostrar a proporção. */
function indDonutVitoria(id, ganhas, perdidas){
  CHARTS[id] = () => {
    const svg = document.getElementById(id); if (!svg) return;
    const tot = ganhas + perdidas, S = 64, r = 23, cx = S/2, cy = S/2, esp = 9;
    svg.setAttribute('viewBox', '0 0 '+S+' '+S);
    if (!tot){
      svg.innerHTML = '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#e8e8e8" '+
        'stroke-width="'+esp+'"/>';
      return;
    }
    const circ = 2*Math.PI*r, frac = ganhas/tot;
    let s = '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#B71C1C" '+
      'stroke-width="'+esp+'"><title>'+perdidas+' perdidas</title></circle>';
    if (frac > 0.0005){
      /* fatia única (100%) degeneraria no fim do traço — por isso o teto em X */
      const comp = frac >= 0.9995 ? circ : circ*frac;
      s += '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#2E7D32" '+
        'stroke-width="'+esp+'" stroke-dasharray="'+comp.toFixed(2)+' '+circ.toFixed(2)+
        '" stroke-linecap="butt" transform="rotate(-90 '+cx+' '+cy+')">'+
        '<title>'+ganhas+' ganhas</title></circle>';
    }
    svg.innerHTML = s;
  };
  return '<svg id="'+id+'" width="64" height="64" role="img" aria-label="ganhas contra perdidas"></svg>';
}

/* Um cartão de indicador — mesma forma visual do .mcard de sempre (número
   grande, rótulo, nota), com um ícone de categoria embutido no número.
   `extra`, quando vem, vira uma segunda coluna (hoje só o donut da vitória). */
function indKpi(o){
  return '<div class="mcard ind-kpi'+(o.lead ? ' lead' : '')+(o.extra ? ' ind-kpi-row' : '')+'"'+
    (o.t ? ' title="'+String(o.t).replace(/"/g,'&quot;')+'"' : '')+'>'+
    '<div class="ind-kpi-main">'+
      '<div class="mv'+(!o.lead && o.cls ? ' '+o.cls : '')+'">'+o.v+
        '<span class="ind-ico">'+o.ico+'</span></div>'+
      '<div class="ml">'+esc(o.l)+'</div>'+
      (o.x ? '<div class="mx">'+o.x+'</div>' : '')+
    '</div>'+
    (o.extra || '')+
  '</div>';
}

function renderNNIndic(){
  const N = NN;
  const I = N.indic;
  if (!I) return '<div class="vazio"><span>⚠️</span><span>Esta extração do Jira ainda não '+
    'traz os indicadores — rode o gerador de novo (<code>gen_nn.py</code>) para preenchê-los.'+
    '</span></div>';

  const tv = I.taxaVitoria, lt = I.leadTime;

  const donutVit = tv.pct == null ? '' :
    '<div class="ind-kpi-donut">'+indDonutVitoria('nnIndVitDonut', tv.ganhas, tv.perdidas)+
      '<div class="ind-kpi-donut-leg"><i style="background:#2E7D32"></i>ganhas<br>'+
      '<i style="background:#B71C1C"></i>perdidas</div></div>';

  const cards = '<div class="metrics-grid three">'+
    indKpi({lead:true, ico:IND_ICO.alvo, v:(tv.pct == null ? '—' : pctf(tv.pct)),
           l:'Taxa de vitória', x:tv.ganhas+' ganhas · '+tv.perdidas+' perdidas', extra:donutVit,
           t:'Frentes no status Projeto (ganha) contra Cancelled (perdida), desde que o board '+
             'tem registro. On hold e Done ficam fora do cálculo: pausada não é desfecho, e Done '+
             'é ambíguo na origem — pode ser "encerrado" ou "convertido", a depender de quem moveu.'})+
    indKpi({ico:IND_ICO.relogio, v:(lt.medianaDias == null ? '—' : lt.medianaDias+' d'),
           l:'Lead time até o desfecho', cls:'neutral',
           x:'mediana · média '+(lt.mediaDias == null ? '—' : lt.mediaDias+' d')+' · '+
             lt.n+' de '+lt.totalFechadas+' frentes fechadas têm as duas datas',
           t:'Do Created ao Resolved do Jira, só nas frentes ganhas ou perdidas. O campo '+
             'Resolved vem esparso na origem — a amostra é pequena de propósito à vista, não '+
             'escondida atrás de uma média que pareceria cobrir tudo.'})+
    indKpi({ico:IND_ICO.pessoas, v:String(I.porResponsavel.length), cls:'neutral',
           l:'Responsáveis com frente ativa',
           x:(I.semResp ? I.semResp+' frente(s) sem responsável atribuído'
                        : 'todas as frentes têm responsável no board')})+
  '</div>';

  const maxV = Math.max(...I.porResponsavel.map(r => r.v || 0), 1);
  const linhasResp = I.porResponsavel.map(r => {
    const sv = r.semValor || 0;
    return '<tr>'+
      '<td class="l">'+esc(r.resp)+'</td>'+
      '<td>'+r.ativas+'</td>'+
      '<td class="vb"><span class="vbar">'+
        (r.v > 0 ? '<i class="'+(sv ? '' : 'cheio')+'" style="width:'+
          Math.max(r.v/maxV*100, 2).toFixed(2)+'%"></i>' : '')+
        (sv ? '<b></b>' : '')+
      '</span></td>'+
      '<td>'+mi(r.v/1e6)+(sv ? '<small class="nn-src">+'+sv+'?</small>' : '')+'</td>'+
    '</tr>';
  }).join('');

  const tabelaResp = indSecTit(IND_ICO.barras, 'Pipeline ativo por responsável')+
    '<div class="card"><div class="tblwrap"><table class="wide resp-tbl"><thead><tr>'+
      '<th class="l">Responsável</th><th>Frentes ativas</th><th class="l">Peso</th>'+
      '<th>Valor estimado</th>'+
    '</tr></thead><tbody>'+
      (linhasResp || '<tr><td colspan="4" class="l" style="color:var(--ink4)">Nenhum '+
        'responsável com frente ativa na extração atual.</td></tr>')+
    '</tbody></table></div>'+
    '<p class="card-note">Ativas = Lead + Análise Técnica + Oportunidade + Oportunidade Ganha + '+
    'On hold — a mesma definição da carteira por cliente. Peso é proporcional ao maior valor da '+
    'lista; hachura é frente ativa ainda sem estimativa (<b>+n?</b>).</p></div>';

  const lacunas = indSecTit(IND_ICO.alerta, 'O que ainda não dá para medir')+
    '<div class="ind-lacunas">'+
    I.lacunas.map(l => '<div class="card ind-lacuna">'+
      '<span class="pill pill-warn">BLOQUEADO</span>'+
      '<b>'+esc(l.o)+'</b><p>'+esc(l.por_que)+'</p></div>').join('')+
    '</div>';

  return cards + tabelaResp + lacunas +
    '<div class="foot"><b>Fonte — '+esc(N.base)+'.</b> Primeira versão dos indicadores: mostra '+
    'só o que o board de hoje sustenta, sem inventar classificação nova (regra 3). O documento '+
    'original pediu também motivo de perda, valor contratado e tempo por etapa fina do funil — as '+
    'três estão acima, nomeadas como bloqueadas, não calculadas por aproximação.</div>';
}

function renderNNGeral(){
  const N = NN;
  const perdida = N.wf.find(w => w.k === 'perdida');
  const proj    = N.wf.find(w => w.k === 'proj');
  return '' +

    /* ── indicadores ── */
    '<div class="metrics-grid">'+
      mcard({lead:true, v:mi(N.valor/1e6), l:'em pipeline'})+
      mcard({v:mi(N.prop.v/1e6), l:N.grupoNome, cls:'neutral',
             x:nnfr(N.prop.n)+' em análise de viabilidade ou elaboração de proposta'})+
      mcard({v:mi(N.opor.v/1e6), l:'Oportunidade', cls:'neutral',
             x:nnfr(N.opor.n)+' com proposta entregue, em negociação'})+
      mcard({v:mi(proj.v/1e6), l:'Oportunidade Ganha', cls:'neutral',
             x:nnfr(proj.n)+' no status Projeto do board'})+
      mcard({v:String(N.ativas), l:'Frentes ativas', cls:'neutral'})+
    '</div>'+

    nnWorkflow(N)+
    nnFunil(N)+
    nnCarteira(N)+

    /* ⚠️ ERAM SEIS BULLETS DE METODOLOGIA, ~1.400 caracteres (Fábio, 03/10/2026:
       "é um dashboard executivo, o gestor precisa olhar e entender e não ficar
       lendo"). O que a tela mostra agora é só o que muda a leitura de um número:
       quantas frentes entram como zero e quantas estão sem comentário. O resto
       da procedência não sumiu — foi para o `title`, a um passar de mouse. */
    nnRodape(N, proj)+'';
}

function nnRodape(N, proj){
  const L = [];
  if (N.foraNivel) L.push(N.foraNivel+' tarefas operacionais do board ficam fora do funil '+
    '(entram só as frentes de nível '+N.nivel+')');
  L.push('Workflow: Oportunidade Ganha é o status Projeto do board'+
    (proj.n ? '' : ' (hoje sem nenhuma frente)')+'; Oportunidade perdida é Cancelled');
  if (N.crm && N.crm.ausente) L.push('Valor estimado = Budget estimate do Jira, pelo time técnico. '+
    'Até a Semana 37 vinha da planilha OPORTS ABERTAS do CRM — por isso o pipeline aparece menor '+
    'que no histórico, sem nada ter saído do funil');
  if (N.crm && N.crm.casadas) {
    let t = 'Em '+N.crm.casadas+' frentes o valor vem do CRM (marcado com CRM na tabela); '+
            'nas demais, do Budget estimate do Jira';
    if (N.crm.ganhas.length) t += '. O CRM já marca como ganha: '+N.crm.ganhas.join(', ')+
      ', que no board seguem em Oportunidade';
    if (N.crm.semPar.length) t += '. No CRM e sem frente no Jira: '+
      N.crm.semPar.map(o => o.n+' ('+o.c+')').join(', ');
    L.push(t);
  }
  L.push('Status na tabela = último comentário da frente no Jira'+
    (N.lcFonte === 'Last Comment' ? ' (campo Last Comment, sem data)'
                                  : ', com data (o Last Comment vem vazio no export)')+
    '. Previsão = Due date');
  L.push('Cliente vem do épico da frente. ARIA-ST Tema 2 → ALPINE e Projeto Ipe → FINEP saem do '+
    'casamento com a planilha de faturamento');
  L.push('Os valores não são ponderados por probabilidade: não se comparam, linha a linha, com o '+
    'outlook premissado da aba Faturamento');

  const avisos = [];
  if (N.crm && N.crm.ausente && N.crm.semValorSemCrm)
    avisos.push('<b>'+N.crm.semValorSemCrm+'</b> frentes sem valor no board, contadas como zero');
  if (N.semComent) avisos.push('<b>'+N.semComent+'</b> sem comentário');
  if (N.semPrev) avisos.push('<b>'+N.semPrev+'</b> sem previsão');

  return '<div class="foot"><b>Fonte — '+esc(N.base)+'.</b> '+
    '<span title="'+esc(L.join('.\n\n'))+'" style="border-bottom:1px dotted var(--ink4);cursor:help">'+
    (avisos.length ? avisos.join(' · ') : 'como o painel lê o board')+'</span></div>';
}
