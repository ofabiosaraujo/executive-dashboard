/* ══ SLIDE 3 — Novos Negócios ═══════════════════════════════════════════════
   Espelha a aba do dashboard: os mesmos cinco indicadores, o workflow em quatro
   setas com as duas saídas ao lado e, abaixo, a tabela da etapa que a aba abre
   por padrão — Oportunidade. As pizzas e a carteira por cliente ficam só no
   painel: num slide elas roubariam o espaço da tabela, que é o que se lê numa
   reunião.
   Vive nesta pasta porque o deck e a aba leem a mesma fonte (nn/nn_data.json) e
   não podem divergir. */
{
  const s = slideBase('Novos Negócios');
  const N = D.NN;
  const nmi = v => 'R$ ' + F.nf1.format(v / 1e6) + ' mi';
  const corta = (t, n) => (t && t.length > n ? t.slice(0, n - 1) + '…' : (t || ''));
  const WF = k => N.wf.find(w => w.k === k) || { n: 0, v: 0, rot: k };
  /* mesmas cores da aba: cinza-ardósia no topo do funil, roxo na validação,
     laranja na oportunidade, verde no que virou projeto */
  const WCOR = { lead: '93A9B3', vt: '5E35B1', opor: OR, proj: GREEN,
                 hold: '6C8794', perdida: '37474F' };

  /* ── indicadores ── */
  subtitulo(s, 'O FUNIL HOJE', 0.94);
  const cwn = (CW - 4 * 0.15) / 5;
  [
    { v: nmi(N.valor), l: 'em pipeline', lead: true, vs: 26, vh: 0.42,
      x2: N.semValor + ' frentes ainda sem valor estimado' },
    { v: nmi(WF('vt').v), l: 'Validação técnica', vc: WCOR.vt,
      x2: WF('vt').n + ' frentes — análise de viabilidade e elaboração de proposta' },
    { v: nmi(WF('opor').v), l: 'Oportunidade', vc: OR,
      x2: WF('opor').n + ' frentes com proposta entregue, em negociação' },
    { v: WF('proj').n ? nmi(WF('proj').v) : '—', l: 'Oportunidade Ganha', vc: GREEN,
      x2: WF('proj').n + ' frentes no status Projeto do board' },
    { v: String(N.ativas), l: 'Frentes ativas', vc: INK,
      x2: WF('perdida').n + ' viraram oportunidade perdida, ' + nmi(WF('perdida').v) },
  ].forEach((c, i) => card(s, Object.assign({ x: M + i * (cwn + 0.15), y: 1.3, w: cwn, h: 1.24 }, c)));

  /* ── workflow: quatro setas e, à direita, as duas saídas do caminho ── */
  subtitulo(s, 'WORKFLOW DAS OPORTUNIDADES', 2.72);
  const ETAPAS = ['lead', 'vt', 'opor', 'proj'];
  const fluxoW = CW * 0.68, setaW = fluxoW / ETAPAS.length, bico = 0.19, yF = 3.08, hF = 0.78;
  ETAPAS.forEach((k, i) => {
    const w = WF(k), on = k === 'opor';                     // a aba abre em Oportunidade
    const x = M + i * setaW;
    /* a seta é um pentágono; o primeiro elemento entra reto, sem o encaixe */
    const pts = i === 0
      ? [{ x: 0, y: 0 }, { x: setaW - bico, y: 0 }, { x: setaW, y: hF / 2 },
         { x: setaW - bico, y: hF }, { x: 0, y: hF }]
      : [{ x: 0, y: 0 }, { x: setaW - bico, y: 0 }, { x: setaW, y: hF / 2 },
         { x: setaW - bico, y: hF }, { x: 0, y: hF }, { x: bico, y: hF / 2 }];
    s.addShape(pres.ShapeType.custGeom, { x, y: yF, w: setaW, h: hF,
      points: pts, fill: { color: on ? OR : 'FFFFFF' },
      line: { color: on ? OR : 'DCDCDC', width: 1 } });
    /* "Oportunidade Ganha" não cabe em uma linha a Xpt e a segunda linha
       descia por cima da contagem — o rótulo longo entra menor */
    s.addText(w.rot, { x: x + (i === 0 ? 0.16 : 0.3), y: yF + 0.08, w: setaW - 0.5, h: 0.26,
      fontFace: FONT, fontSize: w.rot.length > 15 ? 9.5 : 11.5, bold: true,
      color: on ? 'FFFFFF' : INK, margin: 0, valign: 'middle' });
    s.addText(w.n + (w.n === 1 ? ' frente' : ' frentes') + '   ' + (w.v ? nmi(w.v) : '—'),
      { x: x + (i === 0 ? 0.16 : 0.3), y: yF + 0.36, w: setaW - 0.5, h: 0.28,
        fontFace: FONT, fontSize: 9.5, color: on ? 'FFFFFF' : INK3, margin: 0, valign: 'middle' });
  });
  /* saídas do caminho: não são etapas, então não viram seta */
  ['hold', 'perdida'].forEach((k, i) => {
    const w = WF(k), x = M + fluxoW + 0.24, y = yF + i * 0.42;
    s.addShape(pres.ShapeType.roundRect, { x, y, w: CW - fluxoW - 0.24, h: 0.34,
      rectRadius: 0.16, fill: { color: 'FFFFFF' }, line: { color: 'E4E4E4', width: 0.75 } });
    s.addShape(pres.ShapeType.rect, { x: x + 0.14, y: y + 0.12, w: 0.1, h: 0.1,
      fill: { color: WCOR[k] }, line: { color: WCOR[k], width: 0.5 } });
    s.addText(w.rot, { x: x + 0.32, y, w: 1.9, h: 0.34, fontFace: FONT, fontSize: 9.5,
      color: INK2, margin: 0, valign: 'middle' });
    s.addText(String(w.n) + '   ' + (w.v ? nmi(w.v) : '—'),
      { x: x + 2.1, y, w: CW - fluxoW - 2.5, h: 0.34, fontFace: FONT, fontSize: 9.5,
        bold: true, color: INK, align: 'right', margin: 0, valign: 'middle' });
  });

  /* ── as duas pontas do fim do funil ────────────────────────────────────────
     Até a S38 a tabela mostrava só `Oportunidade`. O Fábio pediu (19/09/2026)
     que ela mostrasse também as ganhas e que cada linha dissesse em qual das
     duas situações está: proposta enviada (aguardando o cliente) ou ganha (em
     fase de PT). A situação vem da etapa do board, não de leitura nossa. */
  const porValor = (a, b) => (b.v || 0) - (a.v || 0);
  /* ganhas primeiro: é a ponta que a reunião quer ver */
  const lst = ['proj', 'opor'].flatMap(k =>
    N.issues.filter(i => i.wf === k).slice().sort(porValor).map(i => ({ i, k })));
  const nF = WF('proj').n + WF('opor').n, vF = WF('proj').v + WF('opor').v;

  subtitulo(s, 'FIM DO FUNIL — OPORTUNIDADES GANHAS E COM PROPOSTA ENVIADA', 4.12);
  /* à direita da régua: colado no subtítulo, o texto batia nele */
  s.addText(nF + ' frentes · ' + nmi(vF), { x: M + CW - 3.2, y: 4.12, w: 3.2,
    h: 0.3, fontFace: FONT, fontSize: 10, color: INK3, align: 'right', margin: 0, valign: 'middle' });
  /* a lista varia de semana para semana; a linha encolhe até o rodapé em vez de
     a tabela vazar por baixo do slide. O teto é X" e não X": os X" que
     sobram são da legenda de cores, que fica ABAIXO da tabela — sem reservá-los
     ela caía por cima da linha de fonte do slide. */
  const rhN = Math.min(0.2, (6.82 - 4.48) / (lst.length + 1));
  const fsN = rhN < 0.17 ? 7.5 : 8.5;

  /* ── a coluna Status ────────────────────────────────────────────────────────
     Era "Situação" (a etapa do board) e virou o STATUS da frente — o último
     comentário do Jira, que é o que diz onde a coisa está de verdade. A coluna
     "Fonte" saiu: desde a S38 tudo vem do Jira e ela dizia "Jira" em toda linha.

     ⚠️ Comentário é texto livre e alguns têm parágrafos inteiros. Aqui ele TEM
     de caber em uma linha, senão a linha cresce e a tabela vaza por baixo do
     slide. O corte é calculado da largura da coluna e do corpo em uso, e cai num
     limite de palavra — cortar no meio de uma palavra faz parecer erro. O texto
     íntegro continua na aba de Novos Negócios do painel. */
  const colStatus = 3.42;
  const cabe = Math.max(18, Math.floor(colStatus * 115 / fsN));
  const resumir = (t) => {
    const s1 = String(t || '').replace(/\s+/g, ' ').trim();
    if (!s1) return '—';
    if (s1.length <= cabe) return s1;
    const corte = s1.slice(0, cabe - 1);
    const esp = corte.lastIndexOf(' ');
    return (esp > cabe * 0.6 ? corte.slice(0, esp) : corte).replace(/[ ,;.:-]+$/, '') + '…';
  };
  /* sem a coluna de etapa, o que separa ganha de oportunidade é a COR do nome
     da frente — verde e laranja, os mesmos do workflow acima */
  const CORET = { proj: GREEN, opor: OR };

  tabela(s, {
    x: M, y: 4.48, w: CW, rowH: rhN, fs: fsN, pad: [0.02, 0.06, 0.02, 0.06],
    colW: [3.30, 1.30, colStatus, 1.78, 1.24, 1.05],
    head: [{ t: 'Frente', a: 'left' }, { t: 'Cliente', a: 'left' }, { t: 'Status', a: 'left' },
           { t: 'Responsável', a: 'left' }, { t: 'Valor estimado' }, { t: 'Previsão' }],
    rows: lst.map(({ i, k }) => [
      { t: corta(i.n, 44) + (i.crm && /ganha/i.test(i.crm.fase) ? '  ✓ ganha no CRM' : ''),
        o: { color: CORET[k], bold: true } },
      corta(i.c, 14),
      resumir(i.lc && i.lc.t),
      corta(i.d, 22),
      i.v ? nmi(i.v) : '—', i.prev || '—',
    ]),
  });
  /* a legenda da cor, já que a coluna de etapa saiu */
  s.addText([
    { text: '■ ', options: { color: GREEN } }, { text: 'Oportunidade Ganha (em fase de PT)   ' },
    { text: '■ ', options: { color: OR } },    { text: 'Oportunidade (proposta enviada, aguardando o cliente)' },
  ], { x: M, y: 4.48 + (lst.length + 1) * rhN + 0.03, w: CW, h: 0.19,
       fontFace: FONT, fontSize: 7.5, color: INK4, margin: 0, valign: 'middle' });

  /* o rodapé do slide diz de onde vem cada cifra. Desde a Semana 38 o valor é o
     do Jira: a OPORTS ABERTAS saiu de cena, e é isso que explica o pipeline
     menor que o das semanas anteriores */
  const fonte = 'Fonte: ' + N.base + (N.crm && N.crm.ausente
    ? ' · valor pelo Budget estimate do Jira'
      + (N.crm.semValorSemCrm ? '; ' + N.crm.semValorSemCrm + ' frentes sem valor no board' : '')
      + '. Até a S37 as cifras vinham da OPORTS ABERTAS do CRM, hoje fora de uso'
    : (N.crm && N.crm.casadas
        ? ' · valor de ' + N.crm.casadas + ' frentes pela planilha OPORTS ABERTAS do CRM, unidade MAN'
        : ''));
  s.addText(fonte, { x: M, y: 7.16, w: CW, h: 0.24, fontFace: FONT, fontSize: 8,
    color: INK4, margin: 0, valign: 'middle' });
  s.addNotes('A aba de Novos Negócios do dashboard abre nesta mesma etapa. Lá cada seta é '
    + 'clicável e mostra a tabela da etapa, além das duas pizzas do funil e da carteira por '
    + 'cliente. ' + (N.crm && N.crm.ganhas.length
      ? 'O CRM já marca como oportunidade ganha: ' + N.crm.ganhas.join(', ') + '.' : ''));
}
