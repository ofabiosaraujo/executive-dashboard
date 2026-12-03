const abrir = require('./navegador');
const path = require('path'), { pathToFileURL } = require('url');
const HTML = pathToFileURL(path.join(__dirname, '..', 'saida',
  'Dashboard_Executivo_Demo.html')).href;
(async () => {
  const b = await abrir();
  const p = await b.newPage();
  const errs=[]; p.on('pageerror', e=>errs.push('PAGEERROR '+e.message));
  p.on('console', m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text()); });
  await p.goto(HTML);
  await p.waitForTimeout(1500);
  console.log('erros:', errs.length ? errs.slice(0,6) : 'nenhum');
  console.log('tabs no DOM:', await p.evaluate(()=>document.querySelectorAll('.tab-btn').length));
  await b.close();
})();
