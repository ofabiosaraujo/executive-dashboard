/* ═══════════════════════════════════════════════════════════════════════════
   PE · subaba KPIs — os indicadores do ciclo, medidos contra 2031
   ───────────────────────────────────────────────────────────────────────────
   ⚠️ DUAS MUDANÇAS DE FUNDO EM 20/10/2026, e as duas são do Fábio:

   1. OS INDICADORES SÃO OS QUE ELE LISTOU, nessa ordem — e o ALVO É 2031
      ("vamos medir a meta de 2031, então é comparar como está hoje com o que
      queremos atingir em 2031"). Dois deles não estão no plano: a quantidade de
      clientes (6 → 15) e os 20% de fomento fora da Lei de Informática. Os dois
      viajam marcados como META INFORMADA e a tela diz isso — alvo que veio por
      fora não pode ter a mesma aparência de um que veio da planilha (regra 5).

   2. A TELA VIROU INFOGRÁFICO ("o visual da subaba kpis não está bom. Quero que
      seja um dashboard infográfico"). A tabela de oito colunas saiu; cada
      indicador é um VELOCÍMETRO — ideia dele — que mostra a ponte inteira numa
      figura: onde estávamos, onde estamos, onde queremos chegar.

   ⚠️ E O QUE NÃO MUDOU: nada aqui inventa número. Onde a base não responde, o
   cartão diz que não responde e diz o que falta. É a regra 4 num painel de
   metas, que é onde a tentação de preencher a célula vazia é maior.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ═══ O GLOSSÁRIO ═══════════════════════════════════════════════════════════
   ⚠️ SÓ EXPANDE O QUE A FONTE SUSTENTA. `SAM` e `TAM` estão escritos por
   extenso na própria aba MAN da planilha ("SAM | Serviceable Addressable
   Market"); `SUFRAMA`, `LdI` e `YtD` são do vocabulário do negócio. `OSG` e
   `PPI 4.0` a planilha usa e NÃO expande — e aqui eles aparecem dizendo
   exatamente isso. Inventar a expansão de uma sigla é o mesmo erro que
   inventar um número: parece ajuda e vira informação falsa. */
const PE_SIGLAS = {
  'YtD': 'Year to Date — o que já está contratado neste exercício, somado desde '
       + 'janeiro.',
  'outlook premissado': 'A previsão de receita do ano INTEIRO, já contando as '
       + 'conversões e renovações que a área assume como certas. É a medida '
       + 'comparável com o plano, que também é previsão de ano cheio.',
  'p.p.': 'Pontos percentuais — a diferença entre dois percentuais. De 75% para '
       + '73% são 2 p.p., não 2%.',
  'LdI': 'Lei de Informática — o incentivo que obriga as indústrias a investir '
       + 'parte do faturamento em P&D.',
  'LI': 'Lei de Informática nacional, fora da Zona Franca. É assim que a '
       + 'planilha de faturamento escreve o que o plano chama de "LdI".',
  'nLdI': 'Fora da Lei de Informática — receita que não vem desse incentivo.',
  'SUFRAMA': 'Superintendência da Zona Franca de Manaus — o órgão do incentivo '
       + 'de que vem quase toda a receita da unidade hoje.',
  'SAM': 'Serviceable Addressable Market — o pedaço do mercado que a unidade '
       + 'tem como atender. A planilha escreve assim, por extenso, na aba MAN.',
  'PPI 4.0': 'Sigla de fomento usada na planilha. ⚠️ Nem o deck nem a planilha '
       + 'a expandem, então o painel não inventa o significado.',
  'OSG': 'Sigla de fonte de fomento usada na planilha. ⚠️ A fonte não a expande '
       + '— o painel não inventa o significado.',
  'ANP': 'Agência Nacional do Petróleo — o deck a cita como fonte de fomento de '
       + 'PD&I para a margem equatorial.',
};
/* marca uma sigla no texto com o sublinhado pontilhado do resto do painel */
function peSig(s) {
  const d = PE_SIGLAS[s];
  return d ? '<abbr class="pe-sig" title="' + peEsc(d) + '">' + peEsc(s) + '</abbr>'
           : peEsc(s);
}

/* ═══ O VELOCÍMETRO ═════════════════════════════════════════════════════════
   ⚠️ O ARCO NÃO É UMA ESCALA DE ZERO AO ALVO — ele é a PONTE. A ponta esquerda
   é o ponto de partida e a direita é o alvo de 2031; o preenchimento é quanto
   do caminho já foi andado. Um arco de zero ao alvo diria que o faturamento
   está em X% da meta: verdade, e a leitura errada — o ciclo tem cinco anos e
   saiu do lugar há um. O que interessa é o movimento, e é ele que o arco mede.

   ⚠️ ARCO DE COMPRIMENTO ZERO NÃO É DESENHADO. Um `A` de um ponto para ele
   mesmo degenera — o mesmo que apagaria a fatia única da pizza de senioridade e
   as faixas zeradas da cascata. Com o caminho em zero sai só o trilho, e a
   pastilha ao lado é quem diz que não se moveu. */
function pePt(cx, cy, r, deg) {
  const a = deg * Math.PI / 180;
  return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
}
function peArco(cx, cy, r, d1, d2) {
  const p1 = pePt(cx, cy, r, d1), p2 = pePt(cx, cy, r, d2);
  return 'M' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) +
    ' A' + r + ' ' + r + ' 0 0 1 ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2);
}
const peClamp01 = t => t < 0 ? 0 : (t > 1 ? 1 : t);

function peVelocimetro(k) {
  const CX = 105, CY = 100, R = 76;
  const passo = pePasso(k.partida, k.hoje, k.alvoV);
  const st = peSit(passo);
  const t = passo == null ? null : peClamp01(passo / 100);
  const ang = t == null ? 180 : 180 - t * 180;
  const fmt = k.fmt || peMi;
  let s = '<path class="pe-gt" d="' + peArco(CX, CY, R, 180, 0) + '"/>';
  if (t != null && t > 0.004) {
    s += '<path class="pe-gp" style="--s:' + st.cor + '" d="' +
      peArco(CX, CY, R, 180, ang) + '"/>';
  }
  /* ⚠️ A REFERÊNCIA DO PLANO VIRA UM RISCO NO ARCO, não um segundo número solto
     embaixo. Ela só existe no indicador de fomento, onde há DOIS alvos para a
     mesma coisa — os 20% dele e os X% da Breakdown —, e esconder um deles
     seria escolher em silêncio (regra 4). */
  if (k.refV != null && k.partida != null && k.alvoV != null &&
      Math.abs(k.alvoV - k.partida) > 1e-9) {
    const tr = peClamp01((k.refV - k.partida) / (k.alvoV - k.partida));
    const ar = 180 - tr * 180;
    const a1 = pePt(CX, CY, R - 11, ar), a2 = pePt(CX, CY, R + 11, ar);
    s += '<line class="pe-gref" x1="' + a1[0].toFixed(1) + '" y1="' + a1[1].toFixed(1) +
      '" x2="' + a2[0].toFixed(1) + '" y2="' + a2[1].toFixed(1) + '"><title>' +
      peEsc((k.refRot || 'referência') + ': ' + fmt(k.refV)) + '</title></line>';
  }
  if (t != null) {
    const p = pePt(CX, CY, R, ang);
    s += '<circle class="pe-gd" style="--s:' + st.cor + '" cx="' +
      p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="7"/>';
  }
  /* ⚠️ O CORPO DO NÚMERO SAI DO COMPRIMENTO DELE. "8" e "R$ X" no mesmo
     tamanho fazem o segundo encostar nas duas pontas do arco e a figura parecer
     desalinhada — foi o que apareceu na primeira montagem. SVG não quebra nem
     encolhe texto sozinho; quem mede é quem escreve. */
  const txt = k.hoje == null ? '—' : fmt(k.hoje);
  const fs = txt.length > 9 ? 19 : (txt.length > 6 ? 22 : 26);
  s += '<text class="pe-gv" style="font-size:' + fs + 'px" x="' + CX + '" y="92">' +
    txt + '</text>' +
    '<text class="pe-gl" x="' + CX + '" y="109">hoje</text>' +
    '<text class="pe-ge" x="8" y="124">' + fmt(k.partida) + '</text>' +
    '<text class="pe-gx" x="8" y="136">' +
      peEsc(k.partidaRot || ('plano ' + k.anoHoje)) + '</text>' +
    '<text class="pe-ge pe-dir" x="202" y="124">' + fmt(k.alvoV) + '</text>' +
    '<text class="pe-gx pe-dir" x="202" y="136">alvo ' + k.anoAlvo + '</text>';
  return '<svg class="pe-gauge" viewBox="0 0 210 142" role="img" aria-label="' +
    peEsc('De ' + fmt(k.partida) + ' para ' + fmt(k.alvoV) + ' em ' + k.anoAlvo +
          '; hoje ' + (k.hoje == null ? 'sem medição' : fmt(k.hoje))) +
    '">' + s + '</svg>';
}

/* ═══ O CARTÃO ══════════════════════════════════════════════════════════════
   ⚠️ A LACUNA É O SEGUNDO MAIOR NÚMERO DO CARTÃO, de propósito. "Faltam R$ X
   mi" é a frase que alguém leva para uma reunião; "X% do caminho" é a que
   explica por que isso é normal no primeiro ano de um ciclo de cinco. As duas
   aparecem, nessa ordem. */
function peCartao(k) {
  const passo = pePasso(k.partida, k.hoje, k.alvoV);
  const st = peSit(passo);
  const falta = peFalta(k.hoje, k.alvoV);
  const ffmt = k.faltaFmt || peMi;
  const det = (k.linhas || []).filter(l => l && l[1] && l[1] !== '—');

  /* ⚠️ O "O QUE É" SAIU DA TELA E FOI PARA O HINT (Fábio, 20/10/2026: "a subaba
     kpis está cheio desses textos, eu já tinha pedido pra não haver mais esse
     tipo de texto"). Sete cartões com três linhas de explicação cada são vinte e
     uma linhas de texto corrido numa tela de números — e o lugar da explicação,
     neste projeto, é o hint pendurado na coisa (regra de 15/10). O `?` ao lado
     do título é o mesmo da ficha de cliente da Apresentação. */
  let h = '<div class="card pe-g">' +
    '<div class="pe-g-top"><span class="pe-g-n">' + k.n + '</span>' +
    '<h4>' + peEsc(k.nome) + '<i class="pe-prem" title="' + peEsc(k.oQueE) +
    '">?</i></h4></div>';
  if (k.pergunta) h += '<p class="pe-g-q">' + peEsc(k.pergunta) + '</p>';

  h += peVelocimetro(k) +
    /* ⚠️ A REFERÊNCIA DO ARCO PRECISA DE LEGENDA. O risco tracejado tem um
       `<title>`, e tooltip não é lido por quem passa os olhos — é a mesma lição
       do "2 contratações" da Fabrikam. Ele só existe no indicador que tem dois
       alvos, então a linha também só sai lá. */
    (k.refV != null ? '<p class="pe-g-refl"><i></i>' +
      peEsc((k.refRot || 'referência') + ' ' + (k.fmt || peMi)(k.refV)) +
      ' para ' + k.anoAlvo + '</p>' : '') +
    '<div class="pe-g-falta">' +
      (falta == null ? '<b class="nd">sem medição</b>'
        : 'faltam <b>' + ffmt(Math.abs(falta)) + '</b>' +
          (k.dir === 'menor' ? ' a reduzir' : '')) +
      (passo == null ? '' : '<span>' + pePct(passo) + ' do caminho</span>') +
    '</div>' +
    '<div class="pe-g-st"><span class="pe-st" style="--s:' + st.cor + '">' +
      peEsc(st.rot) + '</span>' +
      (k.fonteAlvo === 'informada'
        ? '<span class="pe-st pe-inf" title="' + peEsc('Este alvo não está na '
          + 'planilha do plano: ' + (k.fonteAlvoTxt || '') + '. O painel o usa e '
          + 'diz de onde ele veio, em vez de deixá-lo com a mesma aparência de '
          + 'um número da fonte.') + '">meta informada</span>' : '') +
    '</div>';

  /* ⚠️ ESTES TRÊS NÃO SÃO EXPLICAÇÃO — SÃO RESSALVA, e por isso ficam na tela.
     "Sem medição", "sem contar o OrionLab" e "em reais cresce, em participação
     cai" dizem que o número ao lado NÃO quer dizer o que parece. Mandá-los para
     o hint seria publicar o número sem a ressalva, que é o oposto da regra 4.
     O que mudou é o tamanho: eram seis linhas por cartão, hoje são uma linha —
     ou cinco palavras —, e o resto do argumento está no `title` de cada um. */
  if (k.semReal) h += '<p class="pe-g-av">' + peEsc(k.semReal) + '</p>';
  /* ⚠️ A OBSERVAÇÃO É UM ASTERISCO, não uma caixa. Ela diz o que ficou DE FORA
     do número — não julga o número —, e uma tarja laranja de duas linhas para
     cinco palavras pesa mais do que o que ela avisa. */
  if (k.obs) {
    h += '<p class="pe-g-obs" title="' + peEsc(k.obsMais || '') + '">' +
      peEsc(k.obs) + '</p>';
  }
  if (k.nota) {
    h += '<p class="pe-g-nt" title="' + peEsc(k.notaMais || '') + '">' +
      peEsc(k.nota) + '</p>';
  }

  /* ⚠️ O DETALHE VAI NUM `<details>` POR CARTÃO, não solto embaixo do arco.
     Sete cartões com cinco linhas de miudinho cada devolvem a tela que ele
     mandou tirar; o que importa está na figura, e o resto fica a um clique. */
  if (det.length || (k.cli && !k.cli.semCampo)) {
    let c = '';
    if (k.cli && !k.cli.semCampo) c += peDetalheClientes(k.cli);
    if (det.length) {
      c += '<dl class="pe-g-dl">' + det.map(l =>
        '<dt>' + peEsc(l[0]) + '</dt><dd>' + peEsc(l[1]) + '</dd>').join('') +
        '</dl>';
    }
    c += '<p class="pe-g-fonte"><b>Área:</b> ' + peEsc(k.area) +
      ' · <b>Responsável:</b> <i>' + peEsc(k.resp) + '</i> — nenhuma das duas ' +
      'fontes traz responsável por indicador.</p>';
    h += '<details class="pe-fold pe-gmais"><summary>Detalhe</summary>' +
      '<div class="pe-fold-c">' + c + '</div></details>';
  }
  return h + '</div>';
}

/* ⚠️ A LISTA DE CLIENTES SAI INTEIRA, nome a nome. O número do velocímetro é
   uma CONTAGEM, e contagem que ninguém consegue conferir vira número de fé — a
   mesma razão pela qual o relatório de vagas lista nome a nome como estimou
   gênero. E quem SAIU da conta aparece junto, com o motivo: parcela que sai da
   conta não sai calada (regra 4). */
function peDetalheClientes(C) {
  /* ⚠️ O VALOR SAI AO LADO DE CADA NOME, e não só dos que entraram. A conta é
     por EXISTIR linha de projeto, não por tamanho — e é a lista com os valores
     à vista que permite discordar disso. Uma conta de R$ X pesa igual a uma
     de R$ X neste KPI; esconder o valor seria esconder justamente o que
     faz alguém querer mudar a régua. */
  let h = '<p class="pe-g-fonte"><b>' + C.n + ' contas com projeto contratado:</b> ' +
    C.dentro.map(d => peEsc(d.n) + ' ' + peMiFino(d.v)).join(' · ') + '.</p>';
  if (C.novos.length) {
    h += '<p class="pe-g-fonte"><b>Entraram desde que o plano foi escrito:</b> ' +
      C.novos.map(d => peEsc(d.n) + ' ' + peMiFino(d.v)).join(' · ') + '.</p>';
  }
  if (C.perdidos.length) {
    h += '<p class="pe-g-av">Da linha de base, ficaram sem projeto contratado: ' +
      C.perdidos.map(d => peEsc(d.rot)).join(', ') + '.</p>';
  }
  if (C.fora.length) {
    h += '<p class="pe-g-fonte"><b>Fora da conta:</b> ' + C.fora.map(d =>
      peEsc(d.n) + ' — ' + peEsc(d.porque)).join(' · ') + '.</p>';
  }
  if (C.soOpt.length) {
    h += '<p class="pe-g-fonte">Com receita prevista mas ainda só em ' +
      'oportunidade, então ainda não contam: ' +
      C.soOpt.map(n => peEsc(n)).join(' · ') + '.</p>';
  }
  return h;
}

/* ═══ A LEGENDA DAS CORES ═══════════════════════════════════════════════════
   ⚠️ UMA ENTRADA POR COR, nunca uma por rótulo. Foi conserto de 19/10: a versão
   anterior listava sete situações e duas saíam no mesmo verde, que é exatamente
   "cor sem significado definido". Os dois verdes de hoje são graus da mesma
   coisa — andar na direção do alvo — e cada um tem a sua linha. Cor usada na
   subaba sem entrada aqui é defeito. */
function peLegendaSit() {
  const alvo = PE.meta.anoAlvo;
  return '<div class="pe-cores">' + PE_SIT.concat([PE_SEM_MEDIDA]).map(s =>
    '<div class="pe-cor"><i style="background:' + s.cor + '"></i>' +
    '<b>' + peEsc(s.rot) + '</b><span>' +
    peEsc(/de $/.test(s.diz) ? s.diz + alvo : s.diz) + '</span></div>'
  ).join('') + '</div>';
}

/* ═══════════════════════════════════════════════ A FAIXA DE ABERTURA
   O faturamento do plano, ano a ano. ⚠️ A NATUREZA DE CADA BARRA — realizado,
   outlook ou projeção — SAI DA PRÓPRIA PLANILHA (`PE.natureza`, da linha
   "Real | Real | … | outlook | Forecast" acima do cabeçalho ANO), nunca de uma
   regra nossa sobre qual ano já passou. */
function peBlocoCiclo() {
  const anos = PE.anos, s = peSerie('total');
  if (!anos.length || !s.length) return '';
  const R = peRealizado(peAnoHoje()) || {};
  const alvo = peNo('total', PE.meta.anoAlvo);
  const W = 880, H = 236, pad = 30, base = H - 36, topo = 30;
  const max = Math.max.apply(null, s.filter(v => v != null)
    .concat([R.premissado || 0])) * 1.12;
  const lg = (W - pad * 2) / anos.length;
  const bw = Math.min(54, lg * 0.62);
  let g = '';
  anos.forEach((a, i) => {
    const v = s[i];
    if (v == null) return;
    const x = pad + i * lg + (lg - bw) / 2;
    const alt = (v / max) * (base - topo);
    const nat = peNatureza(a) || 'forecast';
    g += '<rect class="pe-cb pe-cb-' + nat + '" x="' + x.toFixed(1) +
      '" y="' + (base - alt).toFixed(1) + '" width="' + bw.toFixed(1) +
      '" height="' + alt.toFixed(1) + '" rx="3"><title>' +
      peEsc(a + ' · ' + peMi(v) + ' · ' + nat) + '</title></rect>' +
      '<text class="pe-cv" x="' + (x + bw / 2).toFixed(1) + '" y="' +
      (base - alt - 6).toFixed(1) + '">' + v.toFixed(0) + '</text>' +
      '<text class="pe-ba" x="' + (x + bw / 2).toFixed(1) + '" y="' + (base + 15) +
      '">' + a + '</text>';
  });
  /* ⚠️ O "HOJE" É UMA LINHA, NÃO UMA BARRA. A barra do exercício corrente é o
     que o PLANO previu (X) e o hoje é o que a planilha de faturamento diz
     (X) — dois números do mesmo ano, de fontes diferentes. Empilhados na
     mesma barra se confundiriam; separados, a distância entre a linha e o topo
     da barra é justamente o quanto a unidade já está acima do plano. */
  if (R.premissado != null) {
    const y = base - (R.premissado / max) * (base - topo);
    g += '<line class="pe-choje" x1="' + pad + '" y1="' + y.toFixed(1) + '" x2="' +
      (W - pad) + '" y2="' + y.toFixed(1) + '"/>' +
      '<text class="pe-chojet" x="' + (W - pad) + '" y="' + (y - 7).toFixed(1) +
      '">hoje · ' + peMi(R.premissado) + '</text>';
  }
  g += '<line class="pe-cax" x1="' + pad + '" y1="' + base + '" x2="' + (W - pad) +
    '" y2="' + base + '"/>';

  const falta = peFalta(R.premissado, alvo);
  const anosRestam = PE.meta.anoAlvo - peAnoHoje();
  /* ⚠️ "Evolução do faturamento" (Fábio, 20/10/2026), e o nome vem com uma
     responsabilidade nova: esta faixa passou a ser o ÚNICO lugar do
     faturamento total na subaba — o velocímetro dele saiu daqui de baixo
     justamente porque dizia o mesmo. Se um dia ela mudar de assunto, o
     indicador 5 precisa voltar ao grid. */
  return '<div class="sec-title sp"><span class="odot"></span>Evolução do ' +
    'faturamento<span class="nn-tag" style="color:var(--ink3)">R$ milhões · ' +
    'hoje × ' + PE.meta.anoAlvo + '</span></div>' +
    '<div class="card pe-ciclo">' +
      '<div class="pe-headline">' +
        '<div><span>onde estamos</span><b>' + peMi(R.premissado) + '</b>' +
          '<i>' + peAnoHoje() + ' · ' + peSig('outlook premissado') + '</i></div>' +
        '<div class="seta" aria-hidden="true">→</div>' +
        '<div><span>onde queremos chegar</span><b class="alvo">' + peMi(alvo) +
          '</b><i>' + PE.meta.anoAlvo + ' · linha do plano</i></div>' +
        '<div class="risco" aria-hidden="true"></div>' +
        '<div><span>o que falta andar</span><b>' + peMi(falta) + '</b>' +
          '<i>em ' + anosRestam + ' exercício' + (anosRestam === 1 ? '' : 's') +
          '</i></div>' +
      '</div>' +
      '<div class="pe-leg" title="' + peEsc('A natureza de cada ano — realizado, '
        + 'outlook ou projeção — sai da própria planilha, da linha acima do '
        + 'cabeçalho ANO. Não é uma regra nossa sobre qual ano já passou.') + '">' +
        '<span><i class="pe-sw pe-cb-real"></i>realizado</span>' +
        '<span><i class="pe-sw pe-cb-outlook"></i>outlook do plano</span>' +
        '<span><i class="pe-sw pe-cb-forecast"></i>projetado pelo plano</span>' +
        '<span><i class="tracejada pe-swh"></i>onde a unidade está hoje</span>' +
      '</div>' +
      /* ⚠️ A PROCEDÊNCIA DA COR FOI PARA O `title` DA LEGENDA, não foi apagada.
         A regra 5 continua valendo — a natureza de cada ano sai da planilha, não
         de uma regra nossa sobre qual ano já passou —, só que dizer isso num
         parágrafo embaixo do gráfico era repetir em prosa o que as três
         amostras da legenda já mostram. */
      '<svg class="pe-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
      'aria-label="Faturamento total do plano, de ' + anos[0] + ' a ' +
      anos[anos.length - 1] + '">' + g + '</svg>' +
    '</div>';
}

/* ═══════════════════════════════════════════════ OS VELOCÍMETROS */
function peBlocoMedidores(K) {
  /* ⚠️ A LEITURA DO ARCO FOI PARA O `title` DA SEÇÃO. Ela precisa existir em
     algum lugar — um arco sem régua é enigma —, mas o arco já imprime o valor da
     partida e o do alvo nas duas pontas e o "% do caminho" ao lado da lacuna.
     O parágrafo embaixo da grade dizia em prosa o que a figura mostra. */
  return '<div class="sec-title sp" title="' + peEsc('Cada arco vai do ponto de '
    + 'partida, à esquerda, ao alvo de ' + PE.meta.anoAlvo + ', à direita; o '
    + 'preenchimento é quanto do caminho já foi andado. Não é uma escala de zero '
    + 'ao alvo: num ciclo de cinco anos que começou agora, essa leitura pintaria '
    + 'a tela inteira de vermelho sem dizer nada.') +
    /* ⚠️ A CONTAGEM SAI DO ARRAY, nunca escrita por extenso. O título dizia
       "Os sete indicadores" e virou mentira no minuto em que o faturamento
       total saiu do grid — é o mesmo defeito do "Realizado Jan–Ago" do SG&A,
       que continuou dizendo oito meses depois de a PEA fechar o nono. */
    '"><span class="odot"></span>Os ' + K.length + ' indicadores do ciclo' +
    '<span class="nn-tag" style="color:var(--ink3)">hoje × ' +
    PE.meta.anoAlvo + '</span></div>' +
    /* ⚠️ A LEGENDA É O ÚLTIMO ITEM DA GRADE e ocupa a LINHA INTEIRA
       (`grid-column:1/-1`). Com sete cartões ela existia para tapar o buraco de
       duas colunas da última fila; com seis, a fila fecha sozinha e um `span 2`
       deixaria um vão à direita dela. `1/-1` acerta os dois casos e os três
       pontos de quebra, sem ninguém ter de recontar quando a lista mudar. */
    '<div class="pe-gg">' + K.map(peCartao).join('') +
    '<div class="card pe-legc">' + peLegendaSit() + '</div>' +
    '</div>';
}

/* ═══════════════════════════════════════════════ DE ONDE VEM O CRESCIMENTO
   A cascata das três trilhas do slide 6: o que o plano previu para hoje, mais o
   que cada trilha acrescenta, dá o alvo de 2031.

   ⚠️ E ELA TEM DE FECHAR. Se as três parcelas não somarem o alvo, a figura
   estaria decompondo errado — e o painel diz de quanto é a sobra, em vez de
   desenhar uma cascata que não fecha (regra 4). */
function peBlocoPonte() {
  const h0 = peAnoHoje(), a1 = PE.meta.anoAlvo;
  const ini = peNo('total', h0), fim = peNo('total', a1);
  if (ini == null || fim == null) return '';
  const TR = [
    {k: 'base', rot: 'Crescimento na base', cor: '#6C8794'},
    {k: 'novosSuframa', rot: 'Novos clientes LdI', cor: '#F7941D'},
    {k: 'novosMercados', rot: 'Novos mercados', cor: '#1565C0'},
  ].map(t => Object.assign({d: (peNo(t.k, a1) || 0) - (peNo(t.k, h0) || 0)}, t));
  const soma = TR.reduce((s, t) => s + t.d, 0);
  const sobra = (fim - ini) - soma;

  const W = 880, H = 252, pad = 32, base = H - 38, topo = 28;
  const cols = TR.length + 2;
  const lg = (W - pad * 2) / cols, bw = Math.min(96, lg * 0.58);
  const max = fim * 1.14;
  const yy = v => base - (v / max) * (base - topo);
  let g = '', acc = ini, i = 0;
  const barra = (rot, de, ate, cor, val) => {
    const x = pad + i * lg + (lg - bw) / 2;
    const y1 = yy(Math.max(de, ate)), y2 = yy(Math.min(de, ate));
    g += '<rect x="' + x.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' +
      bw.toFixed(1) + '" height="' + Math.max(2, y2 - y1).toFixed(1) +
      '" rx="3" fill="' + cor + '"><title>' + peEsc(rot + ' · ' + val) +
      '</title></rect>' +
      '<text class="pe-cv" x="' + (x + bw / 2).toFixed(1) + '" y="' +
      (y1 - 6).toFixed(1) + '">' + peEsc(val) + '</text>' +
      '<text class="pe-ba" x="' + (x + bw / 2).toFixed(1) + '" y="' +
      (base + 15) + '">' + peEsc(rot) + '</text>';
    i++;
  };
  barra('Plano ' + h0, 0, ini, '#B9C4C9', peMi(ini));
  TR.forEach(t => {
    barra(t.rot, acc, acc + t.d, t.cor,
      (t.d >= 0 ? '+' : '−') + Math.abs(t.d).toFixed(1).replace('.', ','));
    acc += t.d;
  });
  barra('Alvo ' + a1, 0, fim, '#2E7D32', peMi(fim));
  g += '<line class="pe-cax" x1="' + pad + '" y1="' + base + '" x2="' + (W - pad) +
    '" y2="' + base + '"/>';

  return '<div class="sec-title sp"><span class="odot"></span>De onde vem o ' +
    'crescimento<span class="nn-tag" style="color:var(--ink3)">as três trilhas ' +
    'do plano · R$ milhões</span></div><div class="card">' +
    '<svg class="pe-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
    'aria-label="Como o plano sai de ' + peMi(ini) + ' em ' + h0 + ' para ' +
    peMi(fim) + ' em ' + a1 + '">' + g + '</svg>' +
    /* ⚠️ A NOTA DE "FECHA CERTINHO" SAIU; A DE "NÃO FECHA" FICOU. A primeira
       dizia em prosa o que as cinco barras mostram — ruído ao lado de um número
       ensina a não ler as notas que importam. A segunda só existe quando há o
       que explicar, e aí ela é a própria regra 4: a figura estaria decompondo
       errado e o painel diz de quanto é a sobra em vez de desenhar uma cascata
       que não fecha. */
    (Math.abs(sobra) > 0.05
      ? '<div class="pe-av">⚠ As três trilhas somam ' + peMi(soma) +
        ', mas a distância entre ' + h0 + ' e ' + a1 + ' é ' + peMi(fim - ini) +
        ' — sobram ' + peMi(sobra) + ' fora delas. Vem assim da planilha.</div>'
      : '') +
    '</div>';
}

/* ═══ evolução mensal e estimativa ══════════════════════════════════════════ */
function peBlocoMensal(ano) {
  if (!PEH || !PEH.meta || PEH.meta.ano !== ano) return '';
  const m = peMensal();
  const pj = peProjecao();
  const A = peFatDoAno(ano);
  const plano = peNo('total', ano);
  let h = '<div class="sec-title sp"><span class="odot"></span>Como o ano vem ' +
    'andando<span class="nn-tag" style="color:var(--ink3)">' + m.length +
    (m.length === 1 ? ' mês' : ' meses') + '</span></div><div class="card">' +
    '<div class="pe-leg">' +
      '<span><i style="background:#2E7D32"></i>já contratado (' + peSig('YtD') + ')</span>' +
      '<span><i style="background:#F7941D"></i>previsão do ano (' +
        peSig('outlook premissado') + ')</span>' +
      '<span><i style="background:#6C8794" class="tracejada"></i>o que o plano previu</span>' +
    '</div>' + peLinha(m) +
    /* ⚠️ ESTA FICOU, E EM UMA LINHA. Ela não explica o gráfico — ela avisa que
       a leitura óbvia dele está errada: o número é acumulado e pode CAIR quando
       uma linha da planilha é reavaliada (foi o que aconteceu de agosto para
       setembro de 2026). Sem ela, a diferença entre dois pontos se lê como
       receita do período, que é o que ela não é. O resto do argumento está no
       `title`. */
    '<p class="card-note" style="margin:10px 0 0" title="' + peEsc('O número é '
      + 'acumulado desde janeiro e pode cair quando uma linha da planilha é '
      + 'reavaliada — de agosto para setembro de 2026 ele caiu de 169,00 para '
      + '168,96. A diferença entre dois pontos é movimento de carteira, não '
      + 'faturamento do período.') + '">Posição acumulada no fim de cada mês — ' +
    '<b>não</b> o faturamento do mês.</p>';

  if (pj) {
    h += peFold('Estimativa de fechamento do ano', 'e por que ela é a conta mais frágil da tela',
      '<div class="pe-proj-g">' +
      '<div><span>a previsão da área</span><b class="alvo">' +
        peMi(A ? A.outlook : null) + '</b><i>é a melhor que existe</i></div>' +
      '<div><span>se mantiver o ritmo</span><b>' + peMi(pj.estimativa) +
        '</b><i>conta nossa, de conferência</i></div>' +
      (plano != null ? '<div><span>o que o plano previu</span><b>' + peMi(plano) +
        '</b><i>para ' + ano + '</i></div>' : '') +
      '</div>' +
      '<p class="card-note"><b>A melhor previsão de fechamento é a da própria ' +
      'área</b> — o ' + peSig('outlook premissado') + ' já é exatamente isso. A ' +
      'conta pelo ritmo serve só de conferência, e é frágil: sai de <b>' +
      pj.pontos + ' pontos</b> em <b>' + pj.dias + ' dias corridos</b> (corridos, ' +
      'não úteis — as datas vêm de quando a planilha foi salva, que não segue ' +
      'expediente), e o número que ela acompanha não é receita do período, então ' +
      'o "ritmo" mistura venda nova com reavaliação de linha.</p>' +
      '<p class="card-note">Com três meses não dá para separar efeito de ' +
      'calendário de movimento de carteira. A unidade concentra assinatura no ' +
      'começo do exercício, então medir o ritmo no fim do ano tende a ' +
      '<b>subestimar</b> o fechamento.</p>');
  }
  return h + '</div>';
}

/* ═══ recolhível ════════════════════════════════════════════════════════════
   ⚠️ `<details>` NATIVO, sem JS. O markup da subaba é refeito a cada troca de
   subaba, e um recolhível com estado em JS precisaria guardar qual estava
   aberto — mais um estado para manter. O nativo nasce fechado, que é o que
   "detalhe" quer dizer: quem precisou, abre. */
function peFold(titulo, sub, corpo) {
  return '<details class="pe-fold"><summary>' + peEsc(titulo) +
    (sub ? '<span>' + peEsc(sub) + '</span>' : '') + '</summary>' +
    '<div class="pe-fold-c">' + corpo + '</div></details>';
}

/* ═══ as fórmulas ═══════════════════════════════════════════════════════════ */
function peBlocoFormulas() {
  const a = PE.meta.anoAlvo;
  const t = '<table class="narrow"><tbody>' +
  '<tr><td class="l"><b>Quanto do caminho já foi andado</b></td>' +
    '<td class="l"><code>(hoje − partida) ÷ (alvo − partida) × 100</code></td>' +
    '<td class="l">É o preenchimento do arco. Serve a todos sem mudar de ' +
    'fórmula, inclusive ao único em que o número tem de CAIR: ali os dois lados ' +
    'da divisão ficam negativos e o resultado sai tailspin do mesmo jeito.</td></tr>' +
  '<tr><td class="l"><b>O que falta</b></td>' +
    '<td class="l"><code>alvo − hoje</code></td>' +
    '<td class="l">Em R$ milhões, em ' + peSig('p.p.') + ' ou em clientes, ' +
    'conforme o indicador.</td></tr>' +
  '<tr><td class="l"><b>Partida igual ao alvo</b></td>' +
    '<td class="l"><code>sem percentual</code></td>' +
    '<td class="l">Não há caminho a andar, e dividir por zero devolveria um ' +
    'número — o mais errado da tela.</td></tr>' +
  '<tr><td class="l"><b>Onde estamos</b></td>' +
    '<td class="l"><code>' + peSig('outlook premissado') + '</code></td>' +
    '<td class="l">O plano é previsão de ano cheio, então o premissado é a ' +
    'medida equivalente. O ' + peSig('YtD') + ' aparece na curva mensal, que é ' +
    'onde ele tem um eixo de tempo para se apoiar.</td></tr>' +
  '<tr><td class="l"><b>O alvo</b></td>' +
    '<td class="l"><code>a linha do plano para ' + a + '</code></td>' +
    '<td class="l">⚠ Dois deles não estão no plano — a quantidade de ' +
    'clientes e os 20% de fomento fora da ' + peSig('LdI') + '. Esses levam a ' +
    'tarja <b>meta informada</b>, com a data e a origem no tooltip.</td></tr>' +
  '<tr><td class="l"><b>Por que não "atingimento"</b></td>' +
    '<td class="l"><code>hoje ÷ alvo × 100</code></td>' +
    '<td class="l">Era a conta até 19/10, quando o alvo era o ano corrente. ' +
    'Contra ' + a + ' ela diria que o faturamento está em 75,7% da meta: ' +
    'verdade, e se lê como atraso no primeiro ano de um ciclo de cinco.</td></tr>' +
  '</tbody></table>';
  return '<div class="card pe-form">' +
    peFold('Como cada número é calculado', 'as seis contas da tela', t) + '</div>';
}

/* ═══ apostas do plano × o que está em curso ════════════════════════════════ */
function peBlocoApostas() {
  const A = peApostas();
  const contas = A.linhas.filter(l => !l.seg);
  const segs = A.linhas.filter(l => l.seg);
  const comFat = contas.filter(l => l.fat != null && l.fat > 0).length;
  const comNN = contas.filter(l => l.nn != null).length;

  let corpo = '<div class="tblwrap"><table class="wide pe-tbl"><thead><tr>' +
    '<th class="l">Conta no plano</th><th class="l">Fomento</th>' +
    '<th>O plano quer em ' + PE.meta.anoAlvo + '</th>' +
    '<th>Já fatura hoje</th><th>Em negociação</th><th class="l">Como está</th>' +
    '</tr></thead><tbody>';
  contas.forEach(l => {
    const temF = l.fat != null && l.fat > 0;
    const temN = l.nn != null;
    /* ⚠️ SEM COR AQUI. A primeira versão pintava "aposta sem movimento" de
       vermelho — e isso é um ESTADO, não uma falha: conta que o plano põe para
       começar em 2029 não está atrasada em 2026. Vermelho sem regra que o
       justifique é cor decorativa, que é o que ele pediu para tirar. */
    const leitura = temF ? 'já fatura'
      : temN ? 'em negociação, ainda sem receita'
      : (l.plano2031 ? 'ainda não começou' : 'sai do plano antes de ' + PE.meta.anoAlvo);
    corpo += '<tr><td class="l"><b>' + peEsc(l.nome) + '</b>' +
      (l.fatNome && peCh(l.fatNome) !== peCh(l.nome) ?
        '<small>no faturamento: ' + peEsc(l.fatNome) + '</small>' : '') +
      '</td><td class="l">' + peSig(l.grupo.trim()) + '</td>' +
      '<td>' + (l.plano2031 ? peMi(l.plano2031) : '—') + '</td>' +
      '<td>' + (temF ? peMi(l.fat) : '<span class="pe-nd">—</span>') + '</td>' +
      '<td>' + (temN ? peMi(l.nn) + '<small>' + l.nnAtivas + ' frente' +
        (l.nnAtivas === 1 ? '' : 's') + '</small>' : '<span class="pe-nd">—</span>') +
      '</td><td class="l">' + peEsc(leitura) + '</td></tr>';
  });
  corpo += '</tbody></table></div>';

  if (segs.length) {
    corpo += '<p class="card-note" style="margin:10px 0 0">Fora da tabela: ' +
      segs.map(s => '<b>' + peEsc(s.nome) + '</b>').join(', ') +
      ' são <b>setores</b> no plano, não contas — no faturamento aparecem com o ' +
      'nome da empresa. Marcá-los como "não começou" seria dizer o que a fonte ' +
      'não diz.</p>';
  }
  if (A.foraDoPlano.length) {
    corpo += '<p class="card-note" style="margin:6px 0 0"><b>' +
      A.foraDoPlano.length + ' negociações em andamento não estão no plano</b>: ' +
      A.foraDoPlano.slice(0, 8).map(f => peEsc(f.nome)).join(' · ') +
      (A.foraDoPlano.length > 8 ? ' e mais ' + (A.foraDoPlano.length - 8) : '') +
      '. Não é erro — é oportunidade que o plano não previu.</p>';
  }
  corpo += '<p class="card-note" style="margin:6px 0 0">As contas são casadas ' +
    'pelo nome. <b>"Principal Cliente"</b> é anônimo no deck e foi ligado à ' +
    'Northwind porque a <b>própria premissa da planilha a nomeia</b>. ' +
    '<b>FABRIKAM e FABRIKAMLEAD seguem separadas</b>: decidir se são a mesma conta é ' +
    'chamada sua, não do painel.</p>';

  return '<div class="card">' + peFold('As apostas do plano, uma a uma',
    comFat + ' de ' + contas.length + ' já faturam · ' + comNN + ' em negociação',
    corpo) + '</div>';
}

/* ═══ fomentos: o plano × o que o faturamento mostra ════════════════════════ */
function peBlocoFomentos(ano) {
  const f = (PE.fomentos || {})[String(ano)];
  const alvo = (PE.fomentos || {})[String(PE.meta.anoAlvo)];
  const real = (typeof FAT !== 'undefined' && FAT) ? (FAT.fomentos || []) : [];
  if (!f && !alvo && !real.length) return '';
  const col = (tit, itens, val) => '<div><h4>' + peEsc(tit) + '</h4>' + (itens ?
    '<table class="narrow pe-fom"><tbody>' + itens.map(i =>
      '<tr><td class="l">' + peSig(i.n) + '</td><td>' + pePct(val(i)) +
      '</td></tr>').join('') + '</tbody></table>'
    : '<div class="vazio">Sem composição.</div>') + '</div>';
  const corpo = '<div class="pe-3col">' +
    col('O plano para ' + ano, f ? f.itens : null, i => i.p * 100) +
    col('Onde estamos', real.length ? real : null, i => i.v * 100) +
    col('O plano para ' + PE.meta.anoAlvo, alvo ? alvo.itens : null, i => i.p * 100) +
    '</div>' +
    '<p class="card-note" style="margin:10px 0 0">⚠ <b>Os dois lados não usam os ' +
    'mesmos nomes.</b> O plano separa ' + peSig('SUFRAMA') + ', ' + peSig('LdI') +
    ', ' + peSig('OSG') + ' e ' + peSig('ANP') + '; o faturamento traz ' +
    peSig('SUFRAMA') + ', ' + peSig('LI') + ' e OUTROS. O indicador 7 soma como ' +
    '<b>Lei de Informática</b> só o que está declarado dos dois lados — rótulo ' +
    'novo que a origem invente cai em <b>outros</b> e aparece aqui, em vez de ' +
    'ser absorvido calado do lado em que inflaria o número errado.</p>';
  return '<div class="card">' + peFold('As fontes de fomento em detalhe',
    'plano · hoje · ' + PE.meta.anoAlvo, corpo) + '</div>';
}

/* ═══════════════════════════════════════════════════════════════════════════ */
function peKpis() {
  if (peNo('total', PE.meta.anoAlvo) == null) {
    return '<div class="card"><div class="vazio">O plano não traz a linha de ' +
      PE.meta.anoAlvo + ', então não há alvo contra o que medir.</div></div>';
  }
  const anoH = peAnoHoje();
  const K = peKpisCiclo();
  /* ⚠️ O CHAPÉU SAIU (Fábio, 20/10/2026). Ele dizia em quatro linhas o que a
     primeira figura mostra em uma — "hoje R$ X → 2031 R$ X" — e a
     parte sobre as metas informadas já está na tarja de cada cartão, que é onde
     ela pertence. Foi a quarta vez que ele pediu para tirar um parágrafo
     explicativo; a regra que fica é a mesma do rodapé do DRH: nota que repete o
     que já se lê vira ruído, e ruído ao lado de um número ensina a não ler as
     notas que importam. */
  return peBlocoCiclo() +
    peBlocoMedidores(K) +
    peBlocoPonte() +
    peBlocoMensal(anoH) +
    peBlocoApostas() +
    peBlocoFomentos(anoH) +
    peBlocoFormulas();
}

/* ═══════════════════════════════════════════════ A ABA */
const PE_SUBS = [
  {id: 'apres', lab: 'Apresentação', render: peApresentacao},
  {id: 'kpis', lab: 'KPIs', render: peKpis},
];

/* ⚠️ A SUBABA USA O MECANISMO QUE JÁ EXISTE (`data-sub`/`data-subid` + `SUB`),
   não um paralelo. O `ligarAba()` do `tpl_script2.js` já liga esses botões em
   toda aba; inventar um segundo caminho faria as subabas do PE responderem
   diferente das do DOM e do DRH. */
function renderPe() {
  const sub = PE_SUBS.find(s => s.id === SUB.pe) || PE_SUBS[0];
  peEst.sub = sub.id;
  const nav = '<div class="subnav">' + PE_SUBS.map(s =>
    '<button type="button" class="sub-btn' + (s.id === sub.id ? ' on' : '') +
    '" data-sub="pe" data-subid="' + s.id + '">' + peEsc(s.lab) + '</button>').join('') + '</div>';
  const rodape = '<div class="foot"><b>Fonte — ' + peEsc(PE.meta.deck) +
    '</b> (deck de ' + peEsc(PE.meta.deckEm) + ') e <b>' +
    peEsc(PE.meta.planilha) + '</b> (de ' + peEsc(PE.meta.planilhaEm) +
    '). Bloco do plano gerado em ' + peEsc(PE.meta.geradoEm) +
    ' e fixo — o PE não sofre mais alteração. A execução vem das abas ' +
    'Faturamento e Novos Negócios, que a rotina atualiza todo dia.</div>';
  return '<div class="pane-intro"><h2>Planejamento Estratégico ' +
    peEsc(PE.meta.ciclo) + '</h2></div>' + nav +
    '<div class="pe-corpo">' + sub.render() + '</div>' + rodape;
}
