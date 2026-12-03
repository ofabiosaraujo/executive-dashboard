
const FAT_FONTE = { tipo:'cubo', catalogo:"as_SalesCube", arquivo:'PEL Manaus cubo 20261202.csv', extraido:'02/12/2026 16:02' };
const FAT = {
  ano: 2026,
  meta: 108.612,             
  metaFonte: "Comentou sobrecarga nas últimas entregas e pediu mais planejamento.", metaRot: 'Target da planilha',
  gapFunil: 2.084417,      
  gapPremissado: 2.084417, 
  ytdytg: 106.527583,      
  outlook: 106.527583,     
  projetos: 106.527583,    
  nProjetos: 92,
  nLinhas: 118,
  nSemTipo: 0,
  opt: [ { k:'100', y:0, o:0, n:3 }, { k:'90-95', y:0, o:0, n:4 }, { k:'0-90', y:0, o:0, n:19 } ],
  assump: { v:0, n:0,
    partes: [  ],
    itens: [  ] },
  clientes: [
    { n:"NORTHWIND",        y:  79.397116, o:  79.397116, p:  79.397116, a:    0, c:0.74532 },
    { n:"LITWARE",           y:   7.576354, o:   7.576354, p:   7.576354, a:    0, c:0.07112 },
    { n:"TAILSPIN",        y:   7.380666, o:   7.380666, p:   7.380666, a:    0, c:0.06928 },
    { n:"CONTOSO",          y:   6.658411, o:   6.658411, p:   6.658411, a:    0, c:0.06250 },
    { n:"ADVENTURA",         y:    2.734351, o:    2.734351, p:    2.734351, a:    0, c:0.02567 },
    { n:'DEMO — MAN',  y:    1.454223, o:    1.454223, p:    1.454223, a:    0, c:0.01365 },
    { n:"FABRIKAM",          y:    1.234899, o:    1.234899, p:    1.234899, a:    0, c:0.01159 },
    { n:'FINEP',           y:    0.092253, o:    0.092253, p:    0.092253, a:    0, c:0.00087 },
    { n:"LAMNA",              y:    0.000374, o:    0.000374, p:    0.000374, a:    0, c:0.00000 },
    { n:"BLUEYONDER",             y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"PROSEWARE",          y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"TASMAN CULTURAL",  y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"PROXIMA",           y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"WOODGROVE",       y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"COHO",           y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"CALDERA",        y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"ALPINE",            y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"MEDIQ",         y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"ARCADIA",            y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"ZETA SOFTWARE LTDA", y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"WIDEWORLD",         y:   -0.001063, o:   -0.001063, p:   -0.001063, a:    0, c:-0.00001 },
  ],
  fomentos: [ {n:'SUFRAMA',v:0.556353,ldi:true}, {n:'SOFTEX',v:0.040257,ldi:true}, {n:'LI',v:0.020727,ldi:true}, {n:'LET',v:0.008631,ldi:false}, {n:'DIRETO',v:0.003528,ldi:false}, {n:'FINEP',v:0.000567,ldi:false}, {n:'ANP',v:0,ldi:false}, {n:"Projeto Lumen 69",v:0,ldi:false} ],
  corteOutros: 0.63
};
const CONVERSOES = [
  { id:"Item Ímpeto 91", cli:"WOODGROVE", proj:"Projeto Atlas 83",
    tipo:'Conversão', y:0, o:0, prob:1.00,
    anos:{2026:[0,0], 2027:[0.522322,0.522322]} },
  { id:"Item Bússola 99", cli:"CONTOSO", proj:"Projeto Zênite 57",
    tipo:'Conversão', y:0, o:0, prob:1.00,
    anos:{2026:[0,0], 2027:[2.778908,2.778908]} },
  { id:"Item Rubi 92", cli:"BLUEYONDER", proj:"Monitoramento De Fauna",
    tipo:'Conversão', y:0, o:0, prob:0.90,
    anos:{2026:[0,0], 2027:[1.013337,1.125931]} },
  { id:"Item Íris 38", cli:"TASMAN CULTURAL", proj:"Polar Beacon",
    tipo:'Conversão', y:0, o:0, prob:1.00,
    anos:{2026:[0,0], 2027:[0.0945,0.0945]} },
  { id:"Item Aurora 15", cli:"CONTOSO", proj:"Kairos",
    tipo:'Conversão', y:0, o:0, prob:0.02,
    anos:{2026:[0,0], 2027:[0.049832,2.491575]} },
  { id:"Item Granito 89", cli:"CONTOSO", proj:"Projeto Lótus 31",
    tipo:'Conversão', y:0, o:0, prob:0.02,
    anos:{2026:[0,0], 2027:[0.026448,1.3224]} },
  { id:"Item Jade 39", cli:"CONTOSO", proj:"Projeto Gaia 61",
    tipo:'Conversão', y:0, o:0, prob:0.02,
    anos:{2026:[0,0], 2027:[0.039456,1.972822]} },
  { id:"Item Fênix 25", cli:"CONTOSO", proj:"Sequoia",
    tipo:'Conversão', y:0, o:0, prob:0.02,
    anos:{2026:[0,0], 2027:[0.067307,3.365326]} },
];
const RENOVACOES = [
  { id:"Item Aurora 60", cli:"TAILSPIN", proj:"Cedro [Renovacao 2027]",
    tipo:'Renovação', y:0, o:0, prob:0.95,
    anos:{2026:[0,0], 2027:[1.261671,1.328075]} },
  { id:"Item Lótus 26", cli:"TAILSPIN", proj:"Boreal [Renovacao 2027]",
    tipo:'Renovação', y:0, o:0, prob:0.95,
    anos:{2026:[0,0], 2027:[1.876977,1.975764]} },
  { id:"Item Lumen 44", cli:"TAILSPIN", proj:"Delta Hub [Renovacao 2027]",
    tipo:'Renovação', y:0, o:0, prob:0.95,
    anos:{2026:[0,0], 2027:[1.689005,1.7779]} },
  { id:"Item Hélio 45", cli:"ADVENTURA", proj:"Aurora Fase 2 [Renovacao]",
    tipo:'Renovação', y:0, o:0, prob:0.10,
    anos:{2026:[0,0], 2027:[0.272652,2.726523]} },
];
const OPORTUNIDADES = [
  { id:"Item Granito 74", cli:"CALDERA", proj:"Projeto Dínamo 91", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'LI', marca:null, anos:{2026:[0,0], 2027:[0.102606,1.026062]} },
  { id:"Item Íris 23", cli:"FABRIKAM", proj:"Future Academy", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.117882,1.178823]} },
  { id:"Item Umbra 80", cli:"ALPINE", proj:"Projeto Meridiano 77", prob:0.10, fase:'PROPOSTA ENVIADA', fom:"Item Lumen 69", marca:null, anos:{2026:[0,0], 2027:[0.089815,0.898144]} },
  { id:"Item Tróia 84", cli:"MEDIQ", proj:"Projeto Vega 91", prob:0.02, fase:"Item Nebulosa 43", fom:'DIRETO', marca:null, anos:{2026:[0,0], 2027:[0.026459,1.322934]} },
  { id:"Item Bússola 99", cli:"CONTOSO", proj:"Projeto Zênite 57", prob:1.00, fase:"Item Polaris 35", fom:'LI', marca:'conversao', anos:{2026:[0,0], 2027:[2.778908,2.778908]} },
  { id:"Item Jade 39", cli:"CONTOSO", proj:"Projeto Gaia 61", prob:0.02, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'conversao', anos:{2026:[0,0], 2027:[0.039456,1.972822]} },
  { id:"Item Granito 89", cli:"CONTOSO", proj:"Projeto Lótus 31", prob:0.02, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'conversao', anos:{2026:[0,0], 2027:[0.026448,1.3224]} },
  { id:"Item Fênix 25", cli:"CONTOSO", proj:"Sequoia", prob:0.02, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'conversao', anos:{2026:[0,0], 2027:[0.067307,3.365326]} },
  { id:"Item Polaris 75", cli:"CONTOSO", proj:"Teclado Digital Multilingue", prob:0.30, fase:'PROPOSTA ENVIADA', fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.341044,1.136813]} },
  { id:"Item Aurora 15", cli:"CONTOSO", proj:"Kairos", prob:0.02, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'conversao', anos:{2026:[0,0], 2027:[0.049832,2.491575]} },
  { id:"Item Quartzo 61", cli:"PROXIMA", proj:"Projeto Órion 94", prob:0.04, fase:"Item Nebulosa 43", fom:'ANP', marca:null, anos:{2026:[0,0], 2027:[0.174197,4.35493]} },
  { id:"Item Rubi 92", cli:"BLUEYONDER", proj:"Monitoramento De Fauna", prob:0.90, fase:'PROPOSTA ENVIADA', fom:'DIRETO', marca:'conversao', anos:{2026:[0,0], 2027:[1.013337,1.125931]} },
  { id:"Item Hélio 85", cli:"PROSEWARE", proj:"Projeto Sirius 43", prob:0.30, fase:'PROPOSTA ENVIADA', fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.476273,1.587577]} },
  { id:"Item Hélio 45", cli:"ADVENTURA", proj:"Aurora Fase 2 [Renovacao]", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'LI', marca:'renovacao', anos:{2026:[0,0], 2027:[0.272652,2.726523]} },
  { id:"Item Ímpeto 91", cli:"WOODGROVE", proj:"Projeto Atlas 83", prob:1.00, fase:"Item Polaris 35", fom:'ANP', marca:'conversao', anos:{2026:[0,0], 2027:[0.522322,0.522322]} },
  { id:"Item Júpiter 62", cli:"WOODGROVE", proj:"Projeto Atlas 23", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'ANP', marca:null, anos:{2026:[0,0], 2027:[0.031927,0.319268]} },
  { id:"Item Íris 38", cli:"TASMAN CULTURAL", proj:"Polar Beacon", prob:1.00, fase:"Item Polaris 35", fom:'DIRETO', marca:'conversao', anos:{2026:[0,0], 2027:[0.0945,0.0945]} },
  { id:"Item Lótus 26", cli:"TAILSPIN", proj:"Boreal [Renovacao 2027]", prob:0.95, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'renovacao', anos:{2026:[0,0], 2027:[1.876977,1.975764]} },
  { id:"Item Órion 39", cli:"TAILSPIN", proj:"Projeto Sirius 78", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.076356,0.763561]} },
  { id:"Item Aurora 60", cli:"TAILSPIN", proj:"Cedro [Renovacao 2027]", prob:0.95, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'renovacao', anos:{2026:[0,0], 2027:[1.261671,1.328075]} },
  { id:"Item Júpiter 22", cli:"TAILSPIN", proj:"Projeto Domo X", prob:0.06, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.045121,0.75201]} },
  { id:"Item Lumen 44", cli:"TAILSPIN", proj:"Delta Hub [Renovacao 2027]", prob:0.95, fase:"Item Nebulosa 43", fom:'SUFRAMA', marca:'renovacao', anos:{2026:[0,0], 2027:[1.689005,1.7779]} },
  { id:"Item Delta 68", cli:"ARCADIA", proj:"Projeto Eclipse 72", prob:0.02, fase:"Item Nebulosa 43", fom:'FINEP', marca:null, anos:{2026:[0,0], 2027:[0.012136,0.606771]} },
  { id:"Item Íris 38", cli:"COHO", proj:"Automacao Genomicx", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.326639,3.266386]} },
  { id:"Item Equinox 99", cli:"COHO", proj:"Projeto Lótus 11", prob:0.10, fase:'PROPOSTA ENVIADA', fom:'SUFRAMA', marca:null, anos:{2026:[0,0], 2027:[0.227223,2.272225]} },
  { id:"Item Aurora 10", cli:"ZETA SOFTWARE LTDA", proj:"[Finep] Falcon Sdk - IA para Jogos", prob:0.02, fase:"Item Nebulosa 43", fom:'FINEP', marca:null, anos:{2026:[0,0], 2027:[0.007511,0.375586]} },
];
const APOSTAS_ORFAS = [];
const FAT_2027 = {
  ano: 2027,
  meta: 114.336915,             
  metaFonte: "Destacou o ambiente colaborativo e o aprendizado técnico.", metaRot: 'receita projetada do cubo',
  gapFunil: -0,      
  gapPremissado: -11.789632, 
  ytdytg: 53.283283,      
  outlook: 126.126546,     
  projetos: 41.535681,    
  nProjetos: 44,
  nLinhas: 70,
  nSemTipo: 0,
  opt: [ { k:'100', y:3.39573, o:3.39573, n:3 }, { k:'90-95', y:5.84099, o:6.20767, n:4 }, { k:'0-90', y:2.510882, o:13.933833, n:19 } ],
  assump: { v:61.053631, n:6,
    partes: [ { k:'kam', rot:'Assump. (KAM)', v:55.509631, n:2 }, { k:'nkam', rot:'Assump. (nKAM)', v:3.339, n:3 }, { k:'let', rot:'LET', v:2.205, n:1 } ],
    itens: [ { id:"Item Lótus 61", cli:"NORTHWIND", proj:"Assumption Funil - Northwind MAN", fom:'SUFRAMA', classe:'kam', v:53.178631 }, { id:"Item Nebulosa 43", cli:"CONTOSO", proj:"Assumption Funil - Contoso MAN", fom:'SUFRAMA', classe:'kam', v:2.331 }, { id:"Item Jade 89", cli:'DEMO — MAN', proj:"Projeto Kappa 55", fom:'LET', classe:'let', v:2.205 }, { id:"Item Kelvin 73", cli:"ADVENTURA", proj:"Assumption Funil - Adventura MAN", fom:'LI', classe:'nkam', v:1.701 }, { id:"Item Ímpeto 51", cli:"FABRIKAM", proj:"Assumption Upsell Fabrikamlead", fom:'SUFRAMA', classe:'nkam', v:0.819 }, { id:"Item Sirius 98", cli:"ADVENTURA", proj:"Assumption Upsell Adventura", fom:'LI', classe:'nkam', v:0.819 } ] },
  clientes: [
    { n:"NORTHWIND",        y:   19.864284, o:  73.042916, p:   19.864284, a:   53.178631, c:0.57912 },
    { n:"CONTOSO",          y:   6.596121, o:   17.896202, p:    3.293127, a:    2.331, c:0.14189 },
    { n:"FABRIKAM",          y:   9.478727, o:   10.297727, p:   9.360844, a:    0.819, c:0.08165 },
    { n:"LITWARE",           y:   7.049083, o:   7.049083, p:   7.049083, a:    0, c:0.05589 },
    { n:"TAILSPIN",        y:   6.448247, o:   6.702334, p:    1.499118, a:    0, c:0.05314 },
    { n:"ADVENTURA",         y:    0.539487, o:    5.513357, p:    0.266835, a:    2.52, c:0.04371 },
    { n:'DEMO — MAN',  y:    0, o:    2.205, p:    0, a:    2.205, c:0.01748 },
    { n:"BLUEYONDER",             y:    1.013337, o:    1.125931, p:    0, a:    0, c:0.00893 },
    { n:"WOODGROVE",       y:    0.554249, o:    0.554249, p:    0, a:    0, c:0.00439 },
    { n:"COHO",           y:    0.553861, o:    0.553861, p:    0, a:    0, c:0.00439 },
    { n:"PROSEWARE",          y:    0.476273, o:    0.476273, p:    0, a:    0, c:0.00378 },
    { n:'FINEP',           y:    0.202391, o:    0.202391, p:    0.202391, a:    0, c:0.00160 },
    { n:"PROXIMA",           y:    0.174197, o:    0.174197, p:    0, a:    0, c:0.00138 },
    { n:"CALDERA",        y:    0.102606, o:    0.102606, p:    0, a:    0, c:0.00081 },
    { n:"TASMAN CULTURAL",  y:    0.0945, o:    0.0945, p:    0, a:    0, c:0.00075 },
    { n:"ALPINE",            y:    0.089815, o:    0.089815, p:    0, a:    0, c:0.00071 },
    { n:"MEDIQ",         y:    0.026459, o:    0.026459, p:    0, a:    0, c:0.00021 },
    { n:"ARCADIA",            y:    0.012136, o:    0.012136, p:    0, a:    0, c:0.00010 },
    { n:"ZETA SOFTWARE LTDA", y:    0.007511, o:    0.007511, p:    0, a:    0, c:0.00006 },
    { n:"WIDEWORLD",         y:    0, o:    0, p:    0, a:    0, c:0.00000 },
    { n:"LAMNA",              y:    0, o:    0, p:    0, a:    0, c:0.00000 },
  ],
  fomentos: [ {n:'SUFRAMA',v:0.530397,ldi:true}, {n:'LI',v:0.041958,ldi:true}, {n:'SOFTEX',v:0.035217,ldi:true}, {n:'LET',v:0.011025,ldi:false}, {n:'DIRETO',v:0.006237,ldi:false}, {n:'ANP',v:0.003654,ldi:false}, {n:'FINEP',v:0.001134,ldi:false}, {n:"Projeto Lumen 69",v:0.000441,ldi:false} ],
  corteOutros: 0.63
};
const FAT_ANOS = {2026: FAT, 2027: FAT_2027};
const FAT_ANO_META = 2026;
const FAT_HIST = {
  anos: [2022, 2023, 2024, 2025],
  total: {2022:69.281845, 2023:100.250555, 2024:98.735285, 2025:106.886734},
  cli: {
    "NORTHWIND": {2022:54.683625, 2023:66.913976, 2024:74.113379, 2025:86.178116},
    "WIDEWORLD": {2022:10.386057, 2023:11.65895, 2024:7.293487, 2025:2.465797},
    "LITWARE": {2022:1.673875, 2023:6.255818, 2024:8.515183, 2025:4.86184},
    "TAILSPIN": {2022:0.693636, 2023:3.559351, 2024:5.535574, 2025:9.082941},
    "COHO": {2022:0, 2023:6.437882, 2024:1.041946, 2025:0},
    'GERTEC': {2022:1.101274, 2023:1.599922, 2024:0.74567, 2025:0},
    'JABIL': {2022:0.613841, 2023:2.65198, 2024:0.16542, 2025:0},
    "LAMNA": {2022:0, 2023:0.723668, 2024:1.025212, 2025:1.536948},
    "CONTOSO": {2022:0, 2023:0, 2024:0.147164, 2025:2.312128},
    'DEMO — MAN': {2022:0, 2023:0, 2024:0.046071, 2025:0.443071},
    "PROSEWARE": {2022:0, 2023:0.436841, 2024:0.007082, 2025:0},
    'FUNDAPE': {2022:0.09213, 2023:0, 2024:0, 2025:0},
    "TASMAN CULTURAL": {2022:0, 2023:0.019048, 2024:0.057227, 2025:-0.02897},
    "Item Delta 18": {2022:0.037408, 2023:0, 2024:0, 2025:0},
    "ADVENTURA": {2022:0, 2023:0, 2024:0, 2025:0.034864},
    "Item Atlas 38": {2022:0, 2023:0, 2024:0.022743, 2025:0},
    "Item Boreal 41": {2022:0, 2023:0, 2024:0.019127, 2025:0},
    "Item Equinox 54": {2022:0, 2023:-0.006883, 2024:0, 2025:0},
  },
  fom: {
    'SUFRAMA': { ldi:true, v:{2022:67.478433, 2023:92.554895, 2024:89.756249, 2025:100.587143} },
    'SOFTEX': { ldi:true, v:{2022:1.714917, 2023:6.255818, 2024:8.515183, 2025:3.788228} },
    'LI': { ldi:true, v:{2022:-0.041043, 2023:1.29841, 2024:-0.052824, 2025:1.108476} },
    'DIRETO': { ldi:false, v:{2022:0.129537, 2023:0.141432, 2024:0.470606, 2025:0.959816} },
    'LET': { ldi:false, v:{2022:0, 2023:0, 2024:0.046071, 2025:0.443071} },
  },
};
const APOSTAS_SERVIDOR = (() => {
  try {
    // demo: no apostas service behind GitHub Pages or a local file
    if (!/^https?:$/.test(location.protocol) || /github\.io$/.test(location.hostname)) return null;
    const x = new XMLHttpRequest();
    x.open('GET', 'api/apostas', false);
    x.send();
    if (x.status !== 200) return null;
    const j = JSON.parse(x.responseText);
    return j && j.apostas && typeof j.apostas === 'object' ? j : null;
  } catch (e) { return null; }
})();
(function aplicarMarcasDoServidor() {
  if (!APOSTAS_SERVIDOR) return;
  const nova = {};
  Object.keys(APOSTAS_SERVIDOR.apostas).forEach(id => {
    const t = (APOSTAS_SERVIDOR.apostas[id] || {}).tipo;
    if (t === 'conversao' || t === 'renovacao') nova[id] = t;
  });
  const faixa = p => p >= 1 ? '100' : (p >= .90 ? '90-95' : '0-90');
  const ROT = { conversao: 'Conversão', renovacao: 'Renovação' };
  let mudou = false;
  OPORTUNIDADES.forEach(o => {
    const antes = o.marca || null, depois = nova[o.id] || null;
    if (!!antes === !!depois) { o.marca = depois; if (antes !== depois) mudou = true; return; }
    mudou = true;
    const sinal = depois ? 1 : -1;
    Object.keys(FAT_ANOS).forEach(a => {
      const A = FAT_ANOS[a], v = o.anos[a];
      if (!v) return;
      const d = sinal * (v[1] - v[0]);
      if (!d) return;
      const outAntes = A.outlook;
      A.outlook += d;
      if (A.meta != null) A.gapPremissado = A.meta - A.outlook;
      const fx = (A.opt || []).find(f => f.k === faixa(o.prob));
      if (fx) fx.o += d;
      /* todo exercício leva clientes e fomentos desde 01/12/2026 */
      if (A.clientes) {
        const c = A.clientes.find(c => c.n === o.cli);
        if (c) c.o += d;
      }
      if (A.fomentos) {
        A.fomentos.forEach(f => { f.v = f.v * outAntes / A.outlook; });
        const f = A.fomentos.find(f => f.n === o.fom);
        if (f) f.v += d / A.outlook;
      }
    });
    o.marca = depois;
  });
  if (!mudou) return;
  Object.keys(FAT_ANOS).forEach(a => {
    const A = FAT_ANOS[a];
    (A.clientes || []).forEach(c => { c.c = A.outlook ? c.o / A.outlook : 0; });
  });
  const lista = t => OPORTUNIDADES.filter(o => o.marca === t).map(o => {
    const v = o.anos[FAT_ANO_META] || [0, 0];
    return { id: o.id, cli: o.cli, proj: o.proj, tipo: ROT[t], y: v[0], o: v[1], prob: o.prob, anos: o.anos };
  }).sort((a, b) => (Math.round((b.o - b.y) * 1e6) - Math.round((a.o - a.y) * 1e6)) ||
                    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  CONVERSOES.splice(0, CONVERSOES.length, ...lista('conversao'));
  RENOVACOES.splice(0, RENOVACOES.length, ...lista('renovacao'));
  const ids = new Set(OPORTUNIDADES.map(o => o.id));
  APOSTAS_ORFAS.splice(0, APOSTAS_ORFAS.length, ...Object.keys(nova).filter(id => !ids.has(id)).map(id => ({
    id, tipo: ROT[nova[id]], cli: (APOSTAS_SERVIDOR.apostas[id] || {}).cliente || '',
    proj: (APOSTAS_SERVIDOR.apostas[id] || {}).nome || id, motivo: 'não é oportunidade no cubo hoje' })));
  /* a conferência: depois de refeito, o salto entre ponderado e premissado de
     cada exercício tem de ser exatamente a soma das apostas (fora os assumptions,
     que são a outra parcela do premissado e não se marcam) */
  Object.keys(FAT_ANOS).forEach(a => {
    const A = FAT_ANOS[a];
    const s = OPORTUNIDADES.reduce((t, o) => t + (o.marca && o.anos[a] ? o.anos[a][1] - o.anos[a][0] : 0), 0);
    const salto = A.outlook - A.ytdytg - ((A.assump || {}).v || 0);
    if (Math.abs(salto - s) > 0.0005)
      console.warn('apostas: o premissado refeito de ' + a + ' não fecha (' +
        salto.toFixed(4) + ' × ' + s.toFixed(4) + ')');
  });
})();

const CONV_CLI = (() => {
  const m = new Map();
  CONVERSOES.forEach(c => {
    const a = m.get(c.cli) || { n:c.cli, y:0, o:0, qtd:0, probMin:1 };
    a.y += c.y; a.o += c.o; a.qtd++; a.probMin = Math.min(a.probMin, c.prob);
    m.set(c.cli, a);
  });
  return [...m.values()].map(a => Object.assign(a, { d: a.o - a.y }))
    .sort((x, y) => y.d - x.d || y.o - x.o);
})();
const CONV_SOMA = CONV_CLI.filter(c => c.d > 0.0005);
const CONV_DENTRO = CONV_CLI.filter(c => c.d <= 0.0005);
const CONV_TOTAL = CONV_SOMA.reduce((s, c) => s + c.d, 0);
const FUNIL_COR = { meta:'#404040', base:'#1565C0', out:'#F7941D', gap:'#BF360C',
  opt100:'#42A5F5', opt95:'#90CAF9', opt90:'#E0B650',
  
  kam:'#8E6CC2', nkam:'#B39DDB', let:'#6A4C93', ass:'#9A85C9', acima:'#2E7D32' };
