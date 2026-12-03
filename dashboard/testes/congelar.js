/* ---------------------------------------------------------------------------
   congelar.js — deixa a página determinística antes de fotografar.

   ⚠️ ESTE MÓDULO É USADO PELOS DOIS LADOS do diff (baseline e candidato), e tem
   de ser um só. Se o congelamento divergir entre quem fotografa e quem compara,
   o diff passa a medir a diferença entre os dois congelamentos — e isso aparece
   como centenas de telas divergentes por um motivo que não é o layout.

   São nove itens. Cada um existe porque, sem ele, duas fotografias da MESMA
   tela saem diferentes.
--------------------------------------------------------------------------- */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');

/* ⚠️ A DATA SAI DO `dados/datas.js`, NUNCA DE UM NÚMERO ESCRITO AQUI.
   O painel fixa `const TODAY = new Date(2026, 10, 9)` e deriva dele o `MES_HOJE`,
   o `ANO_DECORRIDO` e a linha do "hoje" no gantt. Mas há OITO leituras de relógio
   real que não passam pelo TODAY — `tpl_script2.js:953` e seis no `drh/rampa.js`
   (1160, 1404, 1507, 1589, 1820, 2661) —, e são elas que fazem a mesma tela sair
   diferente de um mês para o outro: o semáforo do mês vigente, o `cuboMes` e a
   faixa projetada da curva. Congelar o relógio no mesmo instante do TODAY faz as
   duas famílias concordarem. */
function dataDoPainel() {
  const txt = fs.readFileSync(path.join(RAIZ, 'dados', 'datas.js'), 'utf8');
  const m = txt.match(/const\s+TODAY\s*=\s*new Date\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) {
    throw new Error('congelar: nao achei o TODAY em dados/datas.js — '
      + 'sem ele o harness nao tem como congelar o relogio');
  }
  return { ano: +m[1], mes: +m[2], dia: +m[3] };   // mes 0-based, como no JS
}

/** O CSS que o harness injeta. Normalização, e está escrito que é. */
const CSS_CONGELA = `
/* (3) transicoes e animacoes: ha 20 no painel, e tres mexem em GEOMETRIA --
   .rh-t i (width), #pane-drh .col .b (height) e #pane-drh .fnb i. As barras
   crescem de zero ate o valor, entao fotografar antes do fim da transicao da
   altura errada.
   NOTA: este comentario esta DENTRO de um template literal, entao ele nao pode
   levar crase -- e foi exatamente nisso que eu tropecei ao escrever o arquivo,
   pela quarta vez neste projeto. Ver "Cuidados que ja morderam" no CLAUDE.md. */
*, *::before, *::after {
  transition: none !important;
  animation: none !important;
  scroll-behavior: auto !important;
}
/* (7) a calha da barra de rolagem. Se o candidato tiver UM pixel a mais de
   altura e a barra aparecer, todo o conteudo desloca ~15px e o diff acusa
   centenas de telas por um motivo so. Forcando a calha nos dois lados, ela
   existe sempre. */
html { overflow-y: scroll !important; }
/* o cursor de texto piscando numa caixa de busca é 1 px que muda sozinho */
* { caret-color: transparent !important; }
`;

/**
 * Prepara a página. Chamar ANTES de `goto`.
 *
 * ⚠️ `addInitScript` e não `evaluate`: os scripts do painel são inline e rodam
 * no parse do documento, antes de qualquer `evaluate`. Um `Date` substituído
 * depois não alcança o código de topo — que é justamente onde o `MES_HOJE` e o
 * `ANO_DECORRIDO` são calculados.
 *
 * ⚠️ E O INIT SCRIPT SÓ VALE A PARTIR DA PRÓXIMA NAVEGAÇÃO. O `newPage()` já
 * cria um documento `about:blank`, e um script registrado depois dele **não
 * alcança esse documento**. Medido em 09/11/2026: com `page.setContent()` as
 * três formas de `addInitScript` (string, função e `{content}`) não rodaram, e
 * `Date.name` continuou `'Date'` — ou seja, o relógio seguia andando e **nada
 * acusava**. Com `page.goto()`, `Date.name` é `'Fixa'` e `Date.now()` não anda
 * em X s de espera real.
 *
 * → Quem escrever teste novo em cima deste módulo usa `goto`, nunca
 *   `setContent`. Foi assim que eu mesmo me enganei na primeira conferência.
 */
async function prepararPagina(page) {
  const d = dataDoPainel();
  const iso = new Date(Date.UTC(d.ano, d.mes, d.dia, 12, 0, 0)).toISOString();

  await page.addInitScript(`(() => {
    const FIXO = new Date(${JSON.stringify(iso)}).getTime();
    const Real = Date;
    function Fixa(...a) {
      if (!(this instanceof Fixa)) return new Real(FIXO).toString();
      return a.length ? new Real(...a) : new Real(FIXO);
    }
    Fixa.prototype = Real.prototype;
    Fixa.now = () => FIXO;
    Fixa.parse = Real.parse;
    Fixa.UTC = Real.UTC;
    globalThis.Date = Fixa;
  })();`);

  return d;
}

/**
 * Espera o painel EXISTIR. Chamar logo depois de cada `goto`, antes de clicar em
 * qualquer aba.
 *
 * ⚠️ ISTO NÃO É UM `sleep` DISFARÇADO, e ele existe por causa da migração para
 * Vue. No HTML legado o script é inline e já rodou quando o `load` dispara: a
 * espera devolve na hora. No SPA, quem desenha a casca é o Vue e o `legado.js`
 * entra por um `<script>` injetado no `onMounted` — ou seja, DEPOIS do
 * `DOMContentLoaded`. Script inserido antes do `load` atrasa o `load`, então
 * esperar só o `load` até funciona; mas depender disso é depender de um detalhe
 * do navegador que ninguém vê quando muda, e o sintoma seria uma fotografia da
 * casca vazia — que diverge em cem por cento dos pixels e manda procurar no
 * lugar errado.
 *
 * O sinal é o que os dois lados têm em comum: a barra de abas preenchida (o
 * script de topo escreve o `#navTabs` de `TABS`) e o `drawCharts` global, que
 * é o que o `antesDaFoto` chama em seguida.
 */
async function esperarPainel(page, prazo = 30000) {
  try {
    await page.waitForFunction(
      () => typeof window.drawCharts === 'function'
        && !!document.querySelector('#navTabs .tab-btn'),
      null, { timeout: prazo });
  } catch (e) {
    const diag = await page.evaluate(() => ({
      temWrapper: !!document.getElementById('dash-wrapper'),
      abas: document.querySelectorAll('#navTabs .tab-btn').length,
      desenha: typeof window.drawCharts,
      legado: document.documentElement.dataset.legado || '(sem marca)',
    })).catch(() => null);
    throw new Error('congelar: o painel nao ficou pronto em ' + prazo + 'ms'
      + (diag ? ' — wrapper=' + diag.temWrapper + ' abas=' + diag.abas
                + ' drawCharts=' + diag.desenha + ' legado=' + diag.legado : ''));
  }
}

/**
 * Deixa a página pronta para a foto. Chamar DEPOIS de o conteúdo da tela estar
 * montado (depois do clique de aba/subaba), imediatamente antes do screenshot.
 */
async function antesDaFoto(page) {
  // (2) as fontes. A Poppins vem em base64 e não depende de rede, mas tem
  // `font-display:swap` — há um repintar depois da decodificação.
  await page.evaluate(() => document.fonts.ready);
  const fontesOk = await page.evaluate(() => document.fonts.status === 'loaded');
  if (!fontesOk) throw new Error('congelar: as fontes nao terminaram de carregar');

  /* (10) AS IMAGENS. ⚠️ FALTAVA, e foi o próprio arnês que pegou: na comparação
     completa de 09/11/2026, `pe.apres@1601` divergiu em **335.410 pixels**
     (delta máx 237) numa caixa de 1058x594 — proporção 16:9, ou seja **um slide
     inteiro do PE** que ainda não tinha decodificado quando a foto saiu.
     Os dez slides são `data:` URI: não têm rede, mas têm DECODIFICAÇÃO, e
     `complete` só fica verdadeiro depois dela. É a mesma família do defeito que
     o `CLAUDE.md` registra sobre o `loading="lazy"`, que deixava as imagens fora
     da dobra em `complete=false` para sempre.
     ⚠️ E ela não aparecia no `--reprodutivel`, porque lá as duas passadas têm o
     mesmo tempo de máquina. Falha rara em portão é pior que falha frequente. */
  await page.evaluate(() => Promise.all(
    [...document.images].map((im) => (im.complete && im.naturalWidth
      ? (im.decode ? im.decode().catch(() => {}) : null)
      : new Promise((r) => { im.addEventListener('load', r, { once: true });
                             im.addEventListener('error', r, { once: true }); })))));
  const imgsOk = await page.evaluate(() => [...document.images]
    .filter((im) => !im.complete || !im.naturalWidth).length);
  if (imgsOk) throw new Error('congelar: ' + imgsOk + ' imagem(ns) sem decodificar');

  // (5) o foco. A subaba recém-clicada sai com anel de foco se ninguém tirar.
  // (6) a rolagem interna. ⚠️ POR MEDIÇÃO, NÃO POR LISTA DE CLASSE: são 38
  //     classes com `overflow` e cinco `max-height` diferentes criando
  //     scrollport; uma lista escrita à mão envelhece no primeiro bloco novo.
  //     Quem de fato rola é quem tem `scrollHeight > clientHeight`.
  await page.evaluate(() => {
    if (document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    document.querySelectorAll('*').forEach((el) => {
      if (el.scrollTop) el.scrollTop = 0;
      if (el.scrollLeft) el.scrollLeft = 0;
    });
    window.scrollTo(0, 0);
  });

  // (9) o desenho dos gráficos. Chamar à mão é determinístico; esperar os
  // 160 ms do debounce do `resize` não é. Dois quadros depois, porque o
  // `funnelBars` faz uma segunda passada com `getComputedTextLength()`.
  await page.evaluate(() => {
    if (typeof window.drawCharts === 'function') window.drawCharts();
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(
    () => requestAnimationFrame(r))));
}

/**
 * Clica sem mover o mouse.
 *
 * ⚠️ `locator.click()` MOVE O CURSOR DE VERDADE e deixa `:hover` ligado no botão
 * clicado — e, pior, pode entrar num `<svg>` com `onpointermove` e abrir o
 * tooltip (`#tipMo` da curva do SG&A, `#drh-cvTip` da curva do DRH). Clique
 * sintético pelo DOM não move cursor nenhum.
 */
async function clicar(page, seletor) {
  const achou = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    el.click();
    return true;
  }, seletor);
  if (!achou) throw new Error('congelar: nao achei o seletor ' + seletor);
}

/* (8) a rasterização. Sem o perfil de cor explícito, o perfil do monitor vaza
   para dentro do PNG e o diff muda de máquina para máquina — o que
   transformaria o harness em algo que só funciona num computador. */
const FLAGS = [
  '--force-color-profile=srgb',
  '--disable-lcd-text',
  '--font-render-hinting=none',
  '--disable-gpu',
  '--hide-scrollbars=false',
  /* ⚠️ RASTERIZAÇÃO EM UMA THREAD SÓ, e isto foi medido, não copiado de um
     blog. Sem estas três flags, a borda arredondada do `#selo` (raio 12, numa
     posição x fracionária de 1037,453125) e a do `#btnPptx` (raio 14) saem com
     antialiasing diferente entre DOIS PROCESSOS do navegador — de forma
     determinística dentro de cada um. A geometria é bit a bit idêntica nos dois
     (conferido: mesma caixa, mesmo subpixel, mesmo `devicePixelRatio`), então o
     que muda é só como o Skia reparte a superfície entre as threads de raster. */
  '--num-raster-threads=1',
  '--disable-partial-raster',
  '--disable-skia-runtime-opts',
];

/* (0.4 do plano) A ALTURA É ENTRADA DE LAYOUT, e por isso é fixa.
   `#dash-wrapper{min-height:calc(100vh - 24px)}`, `#pane-drh .wrap{min-height:100vh}`,
   `.tw-alta{max-height:min(70vh,640px)}`, `.ms-p{max-height:min(52vh,340px)}`.
   Ajustar o viewport à altura do conteúdo — o truque padrão de screenshot —
   MUDA O LAYOUT. Fica 1000 e a captura é `fullPage`. */
const ALTURA = 1000;

module.exports = {
  dataDoPainel, prepararPagina, esperarPainel, antesDaFoto, clicar,
  CSS_CONGELA, FLAGS, ALTURA,
};
