
const PROJ_NOTAS = {
  aurora:  { riscos:[], highlights:[], obs:'' },
  split:    { riscos:[], highlights:[], obs:'' },
  boreal:   { riscos:[], highlights:[], obs:'' },
  cedro:     { riscos:[], highlights:[], obs:'' },
  v2s:      { riscos:[], highlights:[], obs:'' },
  s2v:      { riscos:[], highlights:[], obs:'' },
  green:    { riscos:[], highlights:[], obs:'' },
};


const DOM_OUTLOOK_2026 = 16776038;

const DOM_OUT_VIGENTES = PROJ.reduce((s,p) => s + p.out26, 0);
const DOM_OUT_ENCERRADO = DOM_OUTLOOK_2026 - DOM_OUT_VIGENTES;
