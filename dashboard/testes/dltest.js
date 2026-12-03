/* Testa o botão de download num navegador real e confere os bytes. */
const abrir = require('./navegador');
const fs = require('fs'), crypto = require('crypto');
const path = require('path'), os = require('os'), { pathToFileURL } = require('url');
const RAIZ = path.join(__dirname, '..');
const HTML = pathToFileURL(path.join(RAIZ, 'saida',
  'Dashboard_Executivo_Demo.html')).href;

(async () => {
  const browser = await abrir();
  const page = await browser.newPage({ acceptDownloads: true });
  const erros = [];
  page.on('pageerror', e => erros.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push('CONSOLE: ' + m.text()); });

  await page.goto(HTML);
  await page.waitForTimeout(1200);

  const btn = page.locator('#btnPptx');
  console.log('botão visível:', await btn.isVisible(), '| texto:', (await btn.innerText()).trim());

  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    btn.click()
  ]);
  const nome = dl.suggestedFilename();
  const dest = path.join(os.tmpdir(), '_dl_' + nome);
  await dl.saveAs(dest);

  const got = fs.readFileSync(dest);
  /* a referência é o deck que o build embutiu, não um nome fixo de semana */
  const ref = fs.readFileSync(path.join(RAIZ, 'ppt', nome));
  const h = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);

  console.log('nome sugerido :', nome);
  console.log('bytes baixados:', got.length, '| referência:', ref.length);
  console.log('magic PK      :', got[0] === 0x50 && got[1] === 0x4b);
  console.log('sha256        :', h(got), h(ref), h(got) === h(ref) ? 'IDÊNTICOS ✓' : 'DIVERGEM ✗');

  await page.waitForTimeout(2600);
  console.log('texto pós-clique:', (await btn.innerText()).trim());

  console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'sem erros de console');
  await browser.close();
})();
