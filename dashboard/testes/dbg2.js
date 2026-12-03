const abrir = require('./navegador');
const path = require('path'), { pathToFileURL } = require('url');
/* ⚠️ O ARQUIVO VEM POR ARGUMENTO, com o executivo de padrão (05/11/2026). O
   nome estava cravado, e por isso NENHUM dos cinco painéis recortados era
   testado: eles são montados em toda execução da rotina e a única conferência
   que existia olhava sempre o executivo. `node testes/dbg2.js Dashboard_PE.html`
   agora renderiza o que se pede. */
const HTML = pathToFileURL(path.join(__dirname, '..', 'saida',
  process.argv[2] || 'Dashboard_Executivo_Demo.html')).href;
(async () => {
  const b = await abrir();
  const p = await b.newPage({viewport:{width:1440,height:1000}});
  const errs=[]; p.on('pageerror', e => errs.push('PAGEERROR '+e.message));
  p.on('console', m => { if (m.type()==='error') errs.push('CONSOLE '+m.text()); });
  await p.goto(HTML);
  await p.waitForTimeout(800);
  /* a lista sai do próprio painel: fixá-la aqui já deixou o teste procurando a
     aba 'geral' depois que ela virou 'home' */
  const abas = await p.$$eval('.tab-btn', els => els.map(e => e.id.replace('tab-','')));
  for (const t of abas) {
    await p.click('#tab-'+t); await p.waitForTimeout(400);
    const subs = await p.$$eval('#pane-'+t+' .sub-btn', els => els.map(e => e.dataset.subid));
    console.log(t, subs.length ? 'subabas: '+subs.join(', ') : '—');
    const ov = await p.evaluate(()=>({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}));
    if (ov.sw > ov.cw) console.log('   OVERFLOW', JSON.stringify(ov));
  }
  console.log('erros:', errs.length ? errs.slice(0,6) : 'nenhum');
  await b.close();
})();
