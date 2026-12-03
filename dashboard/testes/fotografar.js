/* ---------------------------------------------------------------------------
   fotografar.js — percorre a matriz de telas e grava os PNGs.

     node testes/fotografar.js --baseline            grava a baseline
     node testes/fotografar.js --saida /tmp/x        grava noutro lugar
     node testes/fotografar.js --so drh,fat          só essas abas
     node testes/fotografar.js --larguras 1440       só uma largura
     node testes/fotografar.js --painel DRH          um painel recortado
     node testes/fotografar.js --reprodutivel        o PORTAO (ver abaixo)

   ⚠️ A BASELINE É DO PAINEL LEGADO, e é ela a verdade durante a migração
   inteira. O Vue é sempre o candidato. No dia em que a baseline precisar ser
   refeita (navegador novo, dado novo), ela é refeita A PARTIR DO LEGADO — nunca
   a partir do Vue, senão o alvo passa a ser o que o Vue faz, que é exatamente o
   que este arnês existe para não deixar acontecer.
--------------------------------------------------------------------------- */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const abrir = require('./navegador.js');
const cong = require('./congelar.js');
const telas = require('./telas.js');
const { ler, pixel } = require('./png_ler.js');

const RAIZ = path.resolve(__dirname, '..');

/* ═══ as larguras ═════════════════════════════════════════════════════════
   Camada A — o portão de cada passo. Escolhidas para que cada limiar caia dos
   dois lados, não por serem redondas:

     1601  acima do teto de `#dash-wrapper{max-width:1600px}`
     1440  a largura que o `dbg2.js` e o `audit.js` já usam — mantida para que
           os erros que eles acusam continuem comparáveis
     1180  o corte do funil de vendas (abaixo dele ele desce para linha inteira)
     900   corte de @media
     760   o `matchMedia` do `pieChart` — é JS, não @media
     620   o `narrow` do `vGroupedBars` e o `estreito` do `vStackBars`
     520   o corte mais estreito que o CSS tem

   ⚠️ 760, 620 e 560 NÃO SÃO @media: são limiares escritos em JS, e por isso
   não aparecem numa varredura do CSS. Sem eles, ramos de geometria ficam sem
   baseline.
   ═══════════════════════════════════════════════════════════════════════ */
const CAMADA_A = [1601, 1440, 1180, 900, 760, 620, 520];

/* Camada B — a varredura de fronteira, portão de release. Para cada corte,
   `corte` e `corte+1`: é o único lugar onde um erro de um pixel entre
   `max-width:760px` e `max-width:759.98px` aparece, e é o erro que um
   conversor de CSS introduz sem avisar. */
const CORTES = [480, 520, 560, 620, 700, 720, 760, 780, 820, 860, 900, 980,
  1060, 1100, 1180, 1240, 1360];
const CAMADA_B = CORTES.flatMap((c) => [c, c + 1]);

const PAINEIS = {
  total: 'Dashboard_Executivo_Demo.html',
  DRH: 'Dashboard_DRH.html',
  COMERCIAL: 'Dashboard_COMERCIAL.html',
  COMERCIAL_DOM: 'Dashboard_COMERCIAL_DOM.html',
  COMERCIAL_DRH: 'Dashboard_COMERCIAL_DRH.html',
  PE: 'Dashboard_PE.html',
};

const args = process.argv.slice(2);
const temFlag = (n) => args.includes(n);
const valor = (n, p) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : p; };

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

/* O hash de um ARQUIVO DE CÓDIGO desta casa, imune à quebra de linha.

   ⚠️ ELE EXISTE PORQUE O `shaCongelar` DEU UM ALARME FALSO. O `comparar.js` se
   recusa a comparar quando o `congelar.js` mudou — e em 09/11/2026 ele recusou
   uma baseline perfeita: o arquivo tinha sido gravado com LF, o `git commit`
   seguido de `checkout` o devolveu com CRLF (242 deles), e o hash mudou sem uma
   linha de código ter mudado. A mensagem mandava refazer a baseline, que estava
   certa.

   Isso dispararia para QUALQUER PESSOA que clonasse o repositório no Windows, e
   alarme falso treina quem lê a ignorar o alarme verdadeiro — que é exatamente o
   que esta guarda existe para dar. Normalizar o `\r` mantém a guarda honesta: ela
   continua pegando toda mudança de código, e deixa de pegar a de formato que o
   próprio git faz. */
const shaCodigo = (arq) => sha(fs.readFileSync(arq, 'utf8').replace(/\r\n/g, '\n'));

/** Percorre a matriz de um painel e devolve `{nome -> Buffer}`. */
/**
 * @param alvo  URL do candidato. `null` = o HTML legado em `saida/`.
 *              ⚠️ É por aqui que o Vue entra na comparação: o percurso é o
 *              MESMO, muda só o endereço. Dois percursos diferentes fariam o
 *              diff medir a diferença entre eles, e não entre os dois painéis.
 */
async function fotografarPainel(nomePainel, larguras, opcoes = {}, alvo = null) {
  let url = alvo;
  if (!url) {
    const arq = path.join(RAIZ, 'saida', PAINEIS[nomePainel]);
    if (!fs.existsSync(arq)) {
      throw new Error('nao achei ' + arq + ' — rode a rotina antes '
        + '(cd legado; python atualizar.py --via nada --so-build --sem-deploy --sem-crm)');
    }
    url = 'file:///' + arq.split(path.sep).join('/');
  }

  const nav = await abrir({ headless: true, args: cong.FLAGS });
  const fotos = new Map();
  const erros = [];
  let matriz = null;

  try {
    for (const w of larguras) {
      const p = await nav.newPage({ viewport: { width: w, height: cong.ALTURA } });
      p.on('pageerror', (e) => erros.push(w + 'px: ' + String(e.message).split('\n')[0]));
      await cong.prepararPagina(p);
      // ⚠️ `goto`, nunca `setContent` — ver o aviso no congelar.js
      await p.goto(url, { waitUntil: 'load', timeout: 300000 });
      await cong.esperarPainel(p);
      await p.addStyleTag({ content: cong.CSS_CONGELA });

      if (!matriz) matriz = await telas.matriz(p, opcoes);

      /* (a foto de aquecimento que esteve aqui saiu: ver a nota das flags de
         raster no congelar.js — ela nao consertava nada.) */

      for (const t of matriz) {
        // cada tela é alcançada SEMPRE do mesmo estado: recarrega e refaz os
        // passos. Caro, e é o preço de a foto não depender de quem veio antes.
        try {
          await p.goto(url, { waitUntil: 'load', timeout: 300000 });
        } catch (e) {
          /* ⚠️ "interrupted by another navigation" QUASE SEMPRE É O HMR DO VITE,
             e a mensagem do Playwright não diz isso. Aconteceu em 09/11/2026 na
             primeira comparação contra o Vue: 75 telas passaram e a 76ª morreu
             porque eu editei um `.ts` do frontend COM A COMPARAÇÃO RODANDO — o
             dev server mandou recarregar a página e o `goto` seguinte colidiu
             com a recarga. Isolada, a mesma tela deu zero pixel.
             Sem esta nota, o próximo a ver isso vai procurar no painel. */
          if (/interrupted by another navigation/i.test(String(e.message))) {
            throw new Error('a navegacao foi interrompida em ' + t.id + '@' + w
              + 'px. Se o alvo e o dev server do Vite, a causa mais provavel e o '
              + 'HMR: algum arquivo do frontend foi editado durante a comparacao, '
              + 'e o dev server mandou recarregar a pagina. Rode de novo sem '
              + 'editar nada. Original: ' + String(e.message).split('\n')[0]);
          }
          throw e;
        }
        await cong.esperarPainel(p);
        await p.addStyleTag({ content: cong.CSS_CONGELA });

        let pulou = false;
        for (const s of t.passos) {
          try {
            await cong.clicar(p, s);
          } catch (e) {
            if (t.opcional) { pulou = true; break; }
            throw new Error(t.nome + ' @' + w + ': ' + e.message);
          }
        }
        if (pulou) continue;

        await cong.antesDaFoto(p);

        // ⚠️ `fullPage` e CONFERIDO: o Chromium limita textura em ~16384px e
        // CORTA EM SILENCIO. Uma tela cortada vira uma baseline que parece
        // certa e esconde o pé da página.
        const alt = await p.evaluate(() => document.documentElement.scrollHeight);
        const png = await p.screenshot({ fullPage: true });
        const img = ler(png);
        if (img.h < alt) {
          throw new Error(t.nome + ' @' + w + ': captura cortada ('
            + img.h + ' de ' + alt + 'px) — passou do teto de textura do Chromium');
        }
        fotos.set(t.nome + '@' + w, png);
        process.stdout.write('.');
      }
      await p.close();
    }
  } finally {
    await nav.close();
  }
  process.stdout.write('\n');
  return { fotos, matriz, erros };
}

function gravar(dir, fotos) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [nome, png] of fotos) {
    fs.writeFileSync(path.join(dir, nome + '.png'), png);
  }
}

/* ⚠️ EXPORTADO PARA O `comparar.js` USAR A MESMA VARREDURA. Duas
   implementacoes do "percorre as telas e fotografa" divergiriam no dia da
   primeira variante nova, e o diff passaria a medir a diferenca entre os dois
   percursos em vez da diferenca entre os dois paineis. */
module.exports = { fotografarPainel, gravar, CAMADA_A, CAMADA_B, CORTES, PAINEIS, sha, shaCodigo,
};

/* So roda como CLI quando chamado direto. */
if (require.main === module) (async () => {
  const painel = valor('--painel', 'total');
  if (!PAINEIS[painel]) {
    console.log('painel desconhecido: ' + painel);
    console.log('conhecidos: ' + Object.keys(PAINEIS).join(', '));
    process.exit(2);
  }
  const larguras = valor('--larguras', '')
    ? valor('--larguras', '').split(',').map(Number)
    : (temFlag('--fronteiras') ? CAMADA_B : CAMADA_A);
  const opcoes = { so: valor('--so', '') || null };

  console.log('painel   : %s (%s)', painel, PAINEIS[painel]);
  console.log('larguras : %s', larguras.join(', '));
  console.log('');

  /* ═══ O PORTÃO ════════════════════════════════════════════════════════
     Nada mais da Fase 0 acontece antes disto passar: fotografar duas vezes
     tem de dar byte a byte igual. Se a baseline não é reprodutível contra
     ela mesma, nenhum diff contra o Vue significa coisa alguma.
     ═══════════════════════════════════════════════════════════════════ */
  if (temFlag('--reprodutivel')) {
    console.log('--- 1a passada ---');
    const a = await fotografarPainel(painel, larguras, opcoes);
    console.log('--- 2a passada, navegador reaberto ---');
    const b = await fotografarPainel(painel, larguras, opcoes);

    let dif = 0;
    for (const [nome, png] of a.fotos) {
      const outro = b.fotos.get(nome);
      if (!outro) { console.log('  !!  %s sumiu na 2a passada', nome); dif++; continue; }
      if (!png.equals(outro)) {
        const i1 = ler(png), i2 = ler(outro);
        let n = 0;
        if (i1.w === i2.w && i1.h === i2.h) {
          for (let k = 0; k < i1.rgba.length; k += 4) {
            if (i1.rgba[k] !== i2.rgba[k] || i1.rgba[k + 1] !== i2.rgba[k + 1]
              || i1.rgba[k + 2] !== i2.rgba[k + 2]) n++;
          }
        }
        console.log('  !!  %s difere (%s)', nome,
          i1.h !== i2.h ? 'altura ' + i1.h + ' x ' + i2.h : n + ' pixels');
        dif++;
      }
    }
    console.log('');
    console.log('%d telas · %d divergente(s)', a.fotos.size, dif);
    if (a.erros.length) console.log('erros de pagina: %s', a.erros.join(' | '));
    console.log(dif ? 'PORTAO REPROVADO' : 'portao ok — a baseline e reprodutivel');
    process.exit(dif ? 1 : 0);
  }

  const { fotos, matriz, erros } = await fotografarPainel(painel, larguras, opcoes);
  const dir = valor('--saida', path.join(__dirname, 'baseline', painel));
  gravar(dir, fotos);

  const nav = await abrir({ headless: true, args: cong.FLAGS });
  const versao = nav.version();
  await nav.close();

  const manifesto = {
    gerado: new Date().toISOString(),
    painel,
    arquivo: PAINEIS[painel],
    shaFonte: shaCodigo(path.join(RAIZ, 'saida', PAINEIS[painel])),   // so o legado tem arquivo; o candidato Vue vem por --alvo
    navegador: versao,
    /* ⚠️ O HASH DO CONGELAMENTO. Em 09/11/2026 o `pe.apres@1601` divergiu em
       1.630.598 pixels de forma estável — e a causa não era o painel: era a
       baseline ter sido gravada ANTES de o `congelar.js` passar a esperar as
       imagens decodificarem. O arnês acusou como diferença de pixel algo que
       era diferença de ARNÊS, e mandou procurar no lugar errado.
       Com o hash aqui, o `comparar.js` recusa de cara, pelo mesmo motivo e com
       a mesma saída da recusa por navegador diferente. */
    shaCongelar: shaCodigo(path.join(__dirname, 'congelar.js')),
    viewport: { altura: cong.ALTURA, larguras },
    dataCongelada: cong.dataDoPainel(),
    flags: cong.FLAGS,
    telas: matriz.map((t) => t.nome),
    imagens: Object.fromEntries([...fotos].map(([n, b]) => [n, sha(b)])),
  };
  fs.writeFileSync(path.join(dir, 'manifesto.json'),
    JSON.stringify(manifesto, null, 2) + '\n');

  console.log('');
  console.log('%d imagens em %s', fotos.size, dir);
  console.log('navegador: %s', versao);
  if (erros.length) {
    console.log('');
    console.log('ERROS DE PAGINA (%d): %s', erros.length, erros.slice(0, 5).join(' | '));
  }
})().catch((e) => {
  console.log('');
  console.log('tropeco: ' + String(e.message).split('\n')[0]);
  process.exit(1);
});
