const abrir = require('./navegador');
const path = require('path'), { pathToFileURL } = require('url');
const HTML = pathToFileURL(path.join(__dirname, '..', 'saida',
  'Dashboard_Executivo_Demo.html')).href;
(async () => {
  const b = await abrir();
  const p = await b.newPage({viewport:{width:1440,height:1000}});
  const errs=[]; p.on('pageerror', e=>errs.push(''+e)); p.on('console', m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(HTML);
  await p.waitForTimeout(700);
  /* do próprio painel, não fixo aqui: quando 'geral' virou 'home' o teste
     continuou clicando numa aba que não existia mais */
  const tabs = await p.$$eval('.tab-btn', els => els.map(e => e.id.replace('tab-','')));
  for (const t of tabs) {
    await p.click('#tab-'+t); await p.waitForTimeout(400);
    const r = await p.evaluate(id => {
      const pane = document.getElementById('pane-'+id);
      const vaz = [...pane.querySelectorAll('.card')].filter(c => c.innerText.trim().length < 3).length;
      const nan = /\bNaN\b|undefined|Infinity/.test(pane.innerText);
      const over = pane.scrollWidth > pane.clientWidth + 2;
      return {vaz, nan, over, w:pane.scrollWidth, cw:pane.clientWidth};
    }, t);
    console.log(t, JSON.stringify(r));
  }
  // subabas DOM e DRH
  for (const s of ['aurora','split','boreal','cedro','v2s','s2v','green','visionir','kpm','equinox']) {
    await p.click('#tab-dom'); await p.waitForTimeout(200);
    await p.click(`#pane-dom .sub-btn[data-subid="${s}"]`); await p.waitForTimeout(350);
    const r = await p.evaluate(() => {const q=document.getElementById('pane-dom');
      return {nan:/\bNaN\b|undefined/.test(q.innerText), vaz:[...q.querySelectorAll('.card')].filter(c=>c.innerText.trim().length<3).length};});
    console.log('dom:'+s, JSON.stringify(r));
  }
  // subabas de Novos Negócios (mesmo motivo do DRH, abaixo: descobertas do
  // próprio painel — "Indicadores" entrou em 12/11/2026 por este caminho)
  await p.click('#tab-nn'); await p.waitForTimeout(400);
  const subsNn = await p.$$eval('#pane-nn .sub-btn', els => els.map(e => e.dataset.subid));
  for (const s of subsNn) {
    await p.click('#tab-nn'); await p.waitForTimeout(200);
    await p.click(`#pane-nn .sub-btn[data-subid="${s}"]`); await p.waitForTimeout(350);
    const r = await p.evaluate(() => {const q=document.getElementById('pane-nn');
      return {nan:/\bNaN\b|undefined|Infinity/.test(q.innerText), len:q.innerText.length};});
    console.log('nn:'+s, JSON.stringify(r));
  }
  /* do próprio painel, não fixo aqui: quando "RHs em departamentos" entrou entre
     Vagas e Desligamentos, uma lista escrita à mão teria deixado a subaba nova
     sem nenhum teste passando por ela */
  await p.click('#tab-drh'); await p.waitForTimeout(400);
  const subsDrh = await p.$$eval('#pane-drh .sub-btn', els => els.map(e => e.dataset.subid));
  for (const s of subsDrh) {
    await p.click('#tab-drh'); await p.waitForTimeout(200);
    await p.click(`#pane-drh .sub-btn[data-subid="${s}"]`); await p.waitForTimeout(500);
    const r = await p.evaluate(() => {const q=document.getElementById('pane-drh');
      return {nan:/\bNaN\b|undefined/.test(q.innerText), len:q.innerText.length};});
    console.log('drh:'+s, JSON.stringify(r));
  }
  console.log('erros:', errs.length? errs.slice(0,5):'nenhum');
  await b.close();
})();
