/* ═══════════════════════════════════════════════════════════════════════════
   PE · desenho das duas subabas
   ⚠️ Arquivo separado do `pe/aba.js` só por tamanho: os dois são concatenados
   pelo build na mesma marca, na ordem em que o BLOCOS os lista. Dados e regras
   ficam lá; aqui é só tela.

   ⚠️ A APRESENTAÇÃO É O PRINT DO DECK, não um desenho nosso (Fábio,
   19/10/2026). A primeira versão redesenhava cada slide a partir do texto
   extraído — capa, tendências, as três colunas da revisão, os cartões de meta,
   os pilares. Funcionava, mas obrigava a REINTERPRETAR o layout do original, e
   o deck é a peça que foi apresentada: o que vale é como ela é, não como nós a
   arrumaríamos. Aquele código SAIU em vez de ficar desativado, porque o deck
   está fechado e a versão desenhada não volta. O texto verbatim de cada slide
   continua em `PE.slides`, e é o que vira o `alt` e o `title` de cada imagem —
   sem ele a apresentação deixaria de existir para leitor de tela.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── o texto de um slide, com a moldura já tirada pelo gerador ─────────────── */
function peSlide(n) {
  const s = (PE.slides || []).find(x => x.n === n);
  return s ? s.linhas.slice() : [];
}

/* ═══ a linha do ano vigente ════════════════════════════════════════════════ */
function peLinha(m) {
  if (!m.length) return '<div class="vazio">Sem pontos no histórico.</div>';
  const W = 760, H = 210, pad = 46, base = H - 34;
  const vs = m.map(x => x.ytd).concat(m.map(x => x.outlook))
    .filter(v => v != null);
  const planoAno = peNo('total', PEH.meta.ano);
  if (planoAno != null) vs.push(planoAno);
  const min = Math.min.apply(null, vs) * 0.985;
  const max = Math.max.apply(null, vs) * 1.015;
  const px = i => pad + (m.length === 1 ? (W - pad * 2) / 2
    : i * (W - pad * 2) / (m.length - 1));
  const py = v => base - ((v - min) / (max - min || 1)) * (base - 22);
  const cam = (campo, cor, tracejada) => {
    const ps = m.map((x, i) => x[campo] == null ? null
      : px(i).toFixed(1) + ',' + py(x[campo]).toFixed(1)).filter(Boolean);
    if (!ps.length) return '';
    return '<polyline points="' + ps.join(' ') + '" fill="none" stroke="' + cor +
      '" stroke-width="2.2"' + (tracejada ? ' stroke-dasharray="5 4"' : '') + '/>' +
      m.map((x, i) => x[campo] == null ? '' :
        '<circle cx="' + px(i).toFixed(1) + '" cy="' + py(x[campo]).toFixed(1) +
        '" r="3.4" fill="' + cor + '"><title>' +
        peEsc(x.mes + ' · ' + peMi2(x[campo])) + '</title></circle>').join('');
  };
  let s = '';
  if (planoAno != null) {
    s += '<line x1="' + pad + '" y1="' + py(planoAno).toFixed(1) + '" x2="' +
      (W - pad) + '" y2="' + py(planoAno).toFixed(1) +
      '" stroke="#6C8794" stroke-width="1.4" stroke-dasharray="3 3"/>' +
      /* ⚠️ O RÓTULO FICA DENTRO DO viewBox. Em `x = W − pad + 3` e ancorado no
         início, ele saía pela borda direita e o navegador o cortava sem nada
         avisar: na tela lia-se "plano 16" em vez de "plano 167". SVG não
         reclama de texto fora da caixa, ele simplesmente não o mostra. */
      '<text class="pe-ref" style="text-anchor:end" x="' + (W - pad) + '" y="' +
      (py(planoAno) - 5).toFixed(1) + '">plano ' + planoAno.toFixed(0) + '</text>';
  }
  s += cam('outlook', '#F7941D', false) + cam('ytd', '#2E7D32', false);
  m.forEach((x, i) => {
    s += '<text class="pe-ba" x="' + px(i).toFixed(1) + '" y="' + (base + 16) +
      '">' + x.mes.slice(5) + '/' + x.mes.slice(2, 4) + '</text>';
  });
  s += '<line x1="' + pad + '" y1="' + base + '" x2="' + (W - pad) + '" y2="' +
    base + '" stroke="var(--line)"/>';
  return '<svg class="pe-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
    'aria-label="Posição mensal do contratado e do outlook premissado">' + s +
    '</svg>';
}

/* ═══════════════════════════════════════════════ SUBABA · APRESENTAÇÃO
   Os slides na sequência do deck, e depois só os três blocos que a planilha
   acrescenta e que o deck não traz (Fábio, 19/10/2026). */
function peApresentacao() {
  return peBlocoSlides() + peBlocoPlanilha();
}

function peBlocoSlides() {
  const itens = (PES && PES.itens) || [];
  if (!itens.length) {
    return '<div class="card"><div class="vazio">Os slides ainda não foram ' +
      'exportados. Rode <code>powershell -File pe\\exportar_slides.ps1</code> ' +
      'e remonte o painel.</div></div>';
  }
  /* ⚠️ O `alt` É O TÍTULO DO SLIDE E O `title` É O TEXTO INTEIRO, os dois
     verbatim do deck. Sem isso a apresentação viraria dez imagens mudas: quem
     usa leitor de tela não leria nada, e o texto sairia do HTML — deixando de
     ser encontrável. O texto continua vindo do `pe.json`, que o gerador extrai
     do próprio .pptx. */
  const h = itens.map(it => {
    const ls = peSlide(it.n);
    const tit = ls.find(l => l.length > 12 && l.length < 70) || ls[0] || '';
    const corpo = ls.join('\n');
    return '<figure class="pe-sl">' +
      /* ⚠️ SEM `loading="lazy"`. Os bytes são `data:` — já vieram dentro do
         HTML, então não há o que adiar buscar; o atributo só adiava a
         decodificação e deixava as imagens fora da dobra em `complete=false`
         para sempre, o que travou o teste que espera o carregamento. Lazy só
         paga quando a imagem é uma requisição separada. */
      '<img src="data:' + it.tipo + ';base64,' + it.b64 + '"' +
      ' width="' + it.w + '" height="' + it.h + '" decoding="async"' +
      ' alt="' + peEsc('Slide ' + it.n + ' — ' + tit) + '"' +
      ' title="' + peEsc(corpo) + '">' +
      '<figcaption>' + it.n + ' / ' + itens.length +
      (tit ? ' · ' + peEsc(tit) : '') + '</figcaption></figure>';
  }).join('');
  return '<div class="pe-slides">' + h + '</div>';
}

/* ═══ plano por cliente, fomentos e premissas ════════════════════════════════
   ⚠️ SÓ ESTES TRÊS (Fábio, 19/10/2026). A seção "Qualidade da fonte", que
   listava as seis abas com `#REF!`, SAIU DA TELA — o que ela dizia continua no
   relatório do `gen_pe.py` (que imprime aba a aba quantas células quebradas há)
   e no CLAUDE.md. Fica o registro de que a remoção foi pedida, e não um
   esquecimento: no dia em que a planilha for consertada, é uma linha para
   devolver. */
function peBlocoPlanilha() {
  let h = '<div class="sec-title sp"><span class="odot"></span>O plano por conta' +
    '<span class="nn-tag" style="color:var(--ink3)">aba Breakdown · R$ milhões</span></div>';
  const anos = PE.anos;
  h += '<div class="card"><div class="tblwrap"><table class="wide pe-tbl">' +
    '<thead><tr><th class="l">Conta</th><th class="l">Fomento</th>' +
    '<th class="l">Situação</th>' + anos.map(a =>
      '<th class="' + ((PE.natureza[String(a)] === 'real') ? 'pe-real' : '') + '">' +
      a + '</th>').join('') + '</tr></thead><tbody>' +
    (PE.clientes || []).map(c =>
      '<tr><td class="l"><b>' + peEsc(c.nome) + '</b>' +
      (c.premissa ? '<i class="pe-prem" title="' + peEsc(c.premissa) + '">?</i>' : '') +
      '</td><td class="l">' + peEsc(c.grupo) + '</td><td class="l">' +
      peEsc(c.situacao) + '</td>' +
      (c.v || []).map(v => '<td>' + (v ? v.toFixed(1).replace('.', ',') : '—') +
        '</td>').join('') + '</tr>').join('') +
    '<tr class="sumrow"><td class="l">Total</td><td colspan="2"></td>' +
    peSerie('total').map(v => '<td>' + (v == null ? '—' :
      v.toFixed(1).replace('.', ',')) + '</td>').join('') + '</tr>' +
    '</tbody></table></div>' +
    '<p class="card-note" style="margin:10px 0 0">O <b>?</b> ao lado da conta ' +
    'abre a premissa que a planilha escreveu para ela.</p></div>';

  /* fomentos */
  const fs = PE.fomentos || {};
  const chaves = Object.keys(fs).sort();
  if (chaves.length) {
    h += '<div class="sec-title sp"><span class="odot"></span>Composição por fonte de fomento</div>' +
      '<div class="pe-3col">' + chaves.map(a => {
        const f = fs[a];
        const t = PE.anos.indexOf(+a) >= 0 ? peNo('total', +a) : null;
        const dif = (t != null && f.total != null) ? t - f.total : null;
        return '<div class="card"><h4>' + peEsc(a) + '</h4>' +
          '<table class="narrow pe-fom"><tbody>' + f.itens.map(i =>
            '<tr><td class="l">' + peEsc(i.n) + '</td><td>' +
            (i.v != null ? i.v.toFixed(1).replace('.', ',') : '—') + '</td><td>' +
            (i.p != null ? pePct(i.p * 100) : '—') + '</td></tr>').join('') +
          '<tr class="sumrow"><td class="l">Total</td><td>' +
            (f.total != null ? f.total.toFixed(1).replace('.', ',') : '—') +
            '</td><td></td></tr></tbody></table>' +
          (dif && Math.abs(dif) > 0.05 ?
            '<div class="pe-av">⚠ a linha TOTAL do mesmo ano diz ' +
            t.toFixed(1).replace('.', ',') + ' — diferença de ' +
            dif.toFixed(1).replace('.', ',') + '. Vem assim da origem.</div>' : '') +
          '</div>';
      }).join('') + '</div>';
  }

  /* premissas */
  if ((PE.premissas || []).length) {
    h += '<div class="sec-title sp"><span class="odot"></span>Quadro de premissas' +
      '<span class="nn-tag" style="color:var(--ink3)">' + PE.premissas.length +
      '</span></div><div class="card"><div class="tblwrap">' +
      '<table class="wide pe-tbl"><thead><tr><th class="l">Premissa</th>' +
      '<th class="l">Justificativa</th>' +
      (PE.premissas[0].anos || []).map(a => '<th>' + a + '</th>').join('') +
      '</tr></thead><tbody>' + PE.premissas.map(p =>
        '<tr><td class="l">' + peEsc(p.premissa) + '</td><td class="l pe-just">' +
        peEsc(p.justificativa) + '</td>' + (p.v || []).map(v =>
          '<td>' + (v == null ? '—' : (Math.abs(v) < 1.5
            ? pePct(v * 100) : v.toFixed(1).replace('.', ','))) + '</td>').join('') +
        '</tr>').join('') + '</tbody></table></div>' +
      '<p class="card-note" style="margin:10px 0 0">Valor abaixo de 1,5 é lido ' +
      'como percentual; acima, como número. É o que a planilha mistura na mesma ' +
      'tabela.</p></div>';
  }
  return h;
}
