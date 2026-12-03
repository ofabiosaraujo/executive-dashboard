/* ---------------------------------------------------------------------------
   comparar.js — fotografa o candidato e compara com a baseline, pixel a pixel.

     node testes/comparar.js                      o painel total, camada A
     node testes/comparar.js --so drh             só o DRH, durante o porte
     node testes/comparar.js --fronteiras --so drh.vagas
     node testes/comparar.js --painel DRH
     node testes/comparar.js --alvo http://localhost:5199/

   Sai com 0 se tudo bate e 1 se qualquer tela divergir.

   ⚠️ O CRITÉRIO É ZERO PIXEL, sem limiar de ruído. Mesma build de navegador,
   mesma máquina, mesmas flags, antialiasing determinístico — medido: duas
   fotografias da mesma tela saem byte a byte iguais. Um limiar "pequeno" aqui
   seria a porta por onde um erro de meio pixel em toda tabela entraria sem
   ninguém ver.

   ⚠️ E ELE SE RECUSA A COMPARAR CONTRA OUTRO NAVEGADOR. No dia em que o Edge se
   atualizar sozinho, a rasterização do texto muda e 100% das telas acusam
   divergência; sem esta recusa, alguém conclui que a ferramenta mente e ela
   morre. Com ela, vira um evento explicável e com saída: refazer a baseline A
   PARTIR DO LEGADO.
--------------------------------------------------------------------------- */
'use strict';

const fs = require('fs');
const path = require('path');

const abrir = require('./navegador.js');
const cong = require('./congelar.js');
const { ler } = require('./png_ler.js');
const { codificar } = require('../report/png.js');
const { fotografarPainel, shaCodigo, CAMADA_B, PAINEIS } = require('./fotografar.js');

const args = process.argv.slice(2);
const temFlag = (n) => args.includes(n);
const valor = (n, p) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : p; };

const RAIZ = path.resolve(__dirname, '..');
const DIR_DIFF = path.join(__dirname, 'diff');

/** As dispensas explícitas. Padrão 0 e motivo obrigatório. */
function tolerancias() {
  const p = path.join(__dirname, 'baseline', 'tolerancias.json');
  if (!fs.existsSync(p)) return {};
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  for (const [tela, t] of Object.entries(j)) {
    if (tela.startsWith('_')) { delete j[tela]; continue; }   // `_leia-me` e nota, nao dispensa
    if (!t || typeof t.pixels_max !== 'number' || !t.motivo) {
      throw new Error('tolerancias.json: a entrada "' + tela + '" precisa de '
        + 'pixels_max e motivo — dispensa sem motivo e a regra 4 ao contrario');
    }
  }
  return j;
}

/**
 * Compara duas imagens já decodificadas.
 * Devolve `{dif, caixa, maiorDelta, png}` — `png` só quando há diferença.
 */
function diferenca(a, b) {
  if (a.w !== b.w || a.h !== b.h) return { dimensoes: [a.w, a.h, b.w, b.h] };

  let dif = 0, maiorDelta = 0;
  let x0 = a.w, y0 = a.h, x1 = -1, y1 = -1;
  // a imagem do diff: baseline esmaecida + pixel divergente em magenta.
  // ⚠️ Reuso do `codificar()` de `report/png.js` — é o codificador que já existe
  // nesta casa, e o diff não merecia um segundo.
  const saida = Buffer.alloc(a.w * a.h * 4);

  for (let p = 0; p < a.w * a.h; p++) {
    const k = p * 4;
    const d = Math.max(
      Math.abs(a.rgba[k] - b.rgba[k]),
      Math.abs(a.rgba[k + 1] - b.rgba[k + 1]),
      Math.abs(a.rgba[k + 2] - b.rgba[k + 2]),
      Math.abs(a.rgba[k + 3] - b.rgba[k + 3]));

    if (d) {
      dif++;
      if (d > maiorDelta) maiorDelta = d;
      const x = p % a.w, y = (p / a.w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      saida[k] = 255; saida[k + 1] = 0; saida[k + 2] = 255; saida[k + 3] = 255;
    } else {
      // esmaecido: 20% da cor original sobre branco, para a divergência saltar
      saida[k] = 204 + (a.rgba[k] * 0.2) | 0;
      saida[k + 1] = 204 + (a.rgba[k + 1] * 0.2) | 0;
      saida[k + 2] = 204 + (a.rgba[k + 2] * 0.2) | 0;
      saida[k + 3] = 255;
    }
  }

  return {
    dif, maiorDelta,
    caixa: x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 },
    png: dif ? codificar(saida, a.w, a.h) : null,
  };
}

(async () => {
  const painel = valor('--painel', 'total');
  const dirBase = path.join(__dirname, 'baseline', painel);
  const mani = path.join(dirBase, 'manifesto.json');

  if (!fs.existsSync(mani)) {
    console.log('sem baseline para "%s".', painel);
    console.log('grave uma antes:  node testes/fotografar.js --baseline --painel %s', painel);
    process.exit(2);
  }
  const manifesto = JSON.parse(fs.readFileSync(mani, 'utf8'));

  // --- a recusa por navegador diferente ------------------------------------
  const nav0 = await abrir({ headless: true, args: cong.FLAGS });
  const versao = nav0.version();
  await nav0.close();
  if (versao !== manifesto.navegador && !temFlag('--forcar')) {
    console.log('RECUSADO: a baseline foi gravada com o navegador %s e aqui e %s.',
      manifesto.navegador, versao);
    console.log('');
    console.log('Nao e divergencia de layout: a rasterizacao do texto muda entre');
    console.log('versoes, e comparar assim acusaria 100%% das telas por um motivo');
    console.log('que nao e o seu codigo.');
    console.log('');
    console.log('Refaca a baseline A PARTIR DO LEGADO:');
    console.log('  node testes/fotografar.js --baseline --painel %s', painel);
    console.log('(ou --forcar, se souber o que esta fazendo)');
    process.exit(2);
  }

  // --- a recusa por congelamento diferente ---------------------------------
  // ⚠️ O MESMO `shaCodigo` DO `fotografar.js`, IMPORTADO. Duas implementações
  // do mesmo hash divergiriam no dia do primeiro ajuste — e aqui a divergência
  // apareceria como "a baseline foi gravada com outra versão do congelar.js",
  // que é a pior mensagem possível: ela manda refazer uma baseline correta.
  const shaCong = shaCodigo(path.join(__dirname, 'congelar.js'));
  if (manifesto.shaCongelar && manifesto.shaCongelar !== shaCong && !temFlag('--forcar')) {
    console.log('RECUSADO: a baseline foi gravada com outra versao do congelar.js.');
    console.log('');
    console.log('Nao e divergencia de layout: mudou o que o arnes congela, entao os');
    console.log('dois lados nao sao comparaveis. Foi assim que o `pe.apres` acusou');
    console.log('1,6 milhao de pixels em 09/11/2026 — a baseline era de antes de o');
    console.log('congelamento passar a esperar as imagens decodificarem.');
    console.log('');
    console.log('Refaca a baseline A PARTIR DO LEGADO:');
    console.log('  node testes/fotografar.js --painel %s', painel);
    process.exit(2);
  }

  // --- a recusa por DADO diferente -----------------------------------------
  /* ⚠️ ESTA GUARDA FALTAVA, E A FALTA CUSTOU UMA TARDE. O `fotografar.js` sempre
     gravou o `shaFonte` — o hash do HTML do painel — e o `comparar.js` nunca o
     conferia. Em 09/11/2026 a baseline saiu às 15:02 e a ROTINA DIÁRIA rodou às
     16:01, regravando `fat.js`, `nn_data.json`, `rampa_dados.json` e
     `pe_hist.json`. O diff acusou 12 telas divergentes — `fat`, `nn` e as oito
     do `drh`, exatamente as que leem esses quatro blocos — e eu fui caçar um
     defeito de layout numa migração que estava pixel a pixel correta.

     ⚠️ E ELA DISPARARIA TODO DIA. A rotina roda às 17h e cinco minutos depois de
     cada logon: qualquer baseline de antes disso fica velha sozinha. Sem esta
     recusa, o arnês manda procurar no código um defeito que está no calendário.

     ℹ️ Ela vale TAMBÉM com `--alvo`: ali a pergunta continua sendo "o dado mudou
     desde a baseline?", e a resposta certa é a mesma — regravar. */
  const shaFonteAgora = shaCodigo(path.join(RAIZ, 'saida', PAINEIS[painel]));
  if (manifesto.shaFonte && manifesto.shaFonte !== shaFonteAgora && !temFlag('--forcar')) {
    console.log('RECUSADO: o PAINEL mudou desde que a baseline foi gravada.');
    console.log('');
    console.log('Nao e divergencia de layout: os dados nao sao os mesmos. A rotina');
    console.log('diaria regrava fat.js, nn_data.json e rampa_dados.json as 17h e a');
    console.log('cada logon, entao toda baseline de antes disso envelhece sozinha.');
    console.log('');
    console.log('Regrave a baseline A PARTIR DO LEGADO:');
    console.log('  node testes/fotografar.js --painel %s', painel);
    console.log('(ou --forcar, se souber o que esta fazendo)');
    process.exit(2);
  }

  // --- o candidato ---------------------------------------------------------
  // ⚠️ A MESMA VARREDURA do `fotografar.js`, importada — não uma segunda cópia.
  // Enquanto o Vue não existir, o alvo padrão é o próprio HTML legado, e então
  // este comando é uma segunda prova de reprodutibilidade. Com o Vue no ar,
  // `--alvo` aponta para ele.
  const larguras = valor('--larguras', '')
    ? valor('--larguras', '').split(',').map(Number)
    : (temFlag('--fronteiras') ? CAMADA_B : manifesto.viewport.larguras);
  const opcoes = { so: valor('--so', '') || null };
  const disp = tolerancias();

  console.log('painel    : %s', painel);
  console.log('baseline  : %s (%s)', manifesto.gerado.slice(0, 16), manifesto.navegador);
  console.log('larguras  : %s', larguras.join(', '));
  console.log('');

  const { fotos, erros } = await fotografarPainel(painel, larguras, opcoes,
    valor('--alvo', null));

  fs.mkdirSync(DIR_DIFF, { recursive: true });
  let ruins = 0, faltam = 0, novas = 0, iguais = 0;

  for (const [nome, png] of fotos) {
    const arqBase = path.join(dirBase, nome + '.png');
    if (!fs.existsSync(arqBase)) {
      console.log('   +  %s  (tela nova, sem baseline)', nome);
      novas++;
      continue;
    }
    const a = ler(fs.readFileSync(arqBase));
    const b = ler(png);
    const r = diferenca(a, b);

    if (r.dimensoes) {
      // ⚠️ DIMENSÃO DIFERENTE FALHA DE IMEDIATO, sem gerar diff: é o sinal mais
      // alto que existe — a altura do painel mudou, e comparar pixel a pixel
      // duas imagens de tamanhos diferentes não quer dizer nada.
      console.log('  !!  %s  DIMENSAO: baseline %dx%d, candidato %dx%d',
        nome, r.dimensoes[0], r.dimensoes[1], r.dimensoes[2], r.dimensoes[3]);
      ruins++;
      continue;
    }

    const teto = disp[nome] ? disp[nome].pixels_max : 0;
    if (r.dif > teto) {
      const saida = path.join(DIR_DIFF, nome.replace(/[/\\]/g, '_') + '.png');
      fs.writeFileSync(saida, r.png);
      console.log('  !!  %s  %d px (delta max %d) em [%d,%d %dx%d] -> %s',
        nome, r.dif, r.maiorDelta, r.caixa.x, r.caixa.y, r.caixa.w, r.caixa.h,
        path.relative(process.cwd(), saida));
      ruins++;
    } else {
      if (r.dif) {
        console.log('  ok  %s  %d px dispensados: %s', nome, r.dif, disp[nome].motivo);
      }
      iguais++;
    }
  }

  /* ⚠️ A COBRANÇA DE TELA SUMIDA RESPEITA O `--so`, e isso não é detalhe: sem
     o recorte, `--so drh` — que é o comando do dia a dia durante o porte —
     cobraria as telas das outras sete abas e gritaria REPROVADO SEMPRE. Alarme
     falso treina quem lê a ignorar o alarme verdadeiro, que é exatamente o que
     este arnês existe para dar.
     O que a cobrança pega de verdade: uma aba ou subaba que DEIXOU de existir
     no candidato dentro do recorte pedido — por exemplo, a barra do DRH perder
     a subaba `recs` no porte e ninguém notar, porque a tela some em vez de
     divergir. */
  const noRecorte = (nome) => !opcoes.so
    || opcoes.so.split(',').some((a) => nome === a || nome.startsWith(a + '.') || nome.startsWith(a + '~'));

  for (const nome of (manifesto.telas || []).filter(noRecorte)) {
    for (const w of larguras) {
      if (!fotos.has(nome + '@' + w) && fs.existsSync(path.join(dirBase, nome + '@' + w + '.png'))) {
        console.log('  !!  %s@%d  sumiu — a baseline tem, o candidato nao', nome, w);
        faltam++;
      }
    }
  }

  console.log('');
  console.log('%d ok · %d divergente(s) · %d sumida(s) · %d nova(s)',
    iguais, ruins, faltam, novas);
  if (erros.length) console.log('erros de pagina: %s', erros.slice(0, 5).join(' | '));

  const falhou = ruins > 0 || faltam > 0;
  console.log(falhou ? 'REPROVADO' : 'aprovado — zero pixel de diferenca');
  process.exit(falhou ? 1 : 0);
})().catch((e) => {
  console.log('tropeco: ' + String(e.message).split('\n')[0]);
  process.exit(1);
});
