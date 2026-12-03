/* ---------------------------------------------------------------------------
   telas.js — enumera a matriz de telas DO PRÓPRIO DOM.

   ⚠️ NUNCA DE UMA LISTA ESCRITA À MÃO, e por um motivo que já aconteceu duas
   vezes neste projeto: quando a Visão Geral virou "Início" e quando as subabas
   "RHs em departamentos"/"Alocações de RHs no Tempo" entraram entre Vagas e
   Desligamentos, qualquer lista fixa teria deixado telas sem teste nenhum e sem
   ninguém notar. Aqui é pior que nos testes que já existem: as subabas do DOM
   são **uma por projeto vigente** (`tpl_script2.js:1258`), então a contagem muda
   com os dados da semana.

   Três níveis:
     1. abas     — `.tab-btn` -> `#tab-<id>`
     2. subabas  — `#pane-<t> [data-subid]`
     3. variantes de estado dentro de uma subaba (ver VARIANTES)
--------------------------------------------------------------------------- */
'use strict';

/* ⚠️ Estados que mudam o LAYOUT e não são subaba nenhuma. Sem eles, ramos
   inteiros de código ficam sem baseline — e o mais grave é o workflow de Vagas,
   que nasce em `abertas`: `plan` e `contr` NUNCA seriam fotografados.

   Cada variante é um clique a partir do estado padrão, e só um: não é a
   combinatória inteira. Encadear variantes multiplicaria a matriz sem cobrir
   ramo novo — o que cobre ramo é cada seletor ser exercitado uma vez. */
const VARIANTES = [
  { aba: 'fat', nome: 'ano2', seletor: '#pane-fat [data-fatano]:not(.active):not(.on)' },
  { aba: 'sga', nome: 'cc', seletor: '#pane-sga [data-cc]:not(.active):not(.on)' },
  { aba: 'nn', nome: 'wf', seletor: '#pane-nn [data-nnwf]:not(.active):not(.on)' },
  { aba: 'dom', nome: 'fold', seletor: '#pane-dom [data-fold]' },
  { aba: 'dom', nome: 'radp', seletor: '#pane-dom [data-radp]' },
  /* os três passos do workflow de Vagas. O padrão é `abertas`. */
  { aba: 'drh', sub: 'vagas', nome: 'wf-plan', seletor: '#pane-drh [data-wfvaga="plan"]' },
  { aba: 'drh', sub: 'vagas', nome: 'wf-contr', seletor: '#pane-drh [data-wfvaga="contr"]' },
  /* uma linha de cliente expandida: é o que prova o estado compartilhado entre a
     subaba Vagas e a Visão geral (`est.cliAberto`), que é o caso mais delicado
     do porte do DRH. */
  { aba: 'drh', sub: 'vagas', nome: 'cli-exp', seletor: '#pane-drh [data-exp][data-cli]' },
];

/**
 * Descobre as abas que este painel tem.
 * Devolve `[{id, lab}]` na ordem da barra.
 */
async function abas(page) {
  return page.evaluate(() => [...document.querySelectorAll('.nav-tabs .tab-btn')]
    .map((b) => ({ id: String(b.id || '').replace(/^tab-/, ''), lab: b.textContent.trim() }))
    .filter((t) => t.id));
}

/**
 * As subabas da aba ATIVA.
 *
 * ⚠️ O seletor é `[data-subid]` e não `.subtabs .sub-btn`: o PE desenha os
 * botões dele fora de `.subtabs` e marca a ativa com `.on` em vez de `.active`
 * (`pe/kpis.js:677`). Procurar pela classe deixaria as duas subabas do
 * Planejamento Estratégico de fora.
 */
async function subabas(page, aba) {
  return page.evaluate((a) => [...document.querySelectorAll('#pane-' + a + ' [data-subid]')]
    .map((b) => ({ id: b.dataset.subid, lab: b.textContent.trim() })), aba);
}

/** O seletor que leva a uma subaba, para o clique. */
const seletorSub = (aba, sub) => '#pane-' + aba + ' [data-subid="' + sub + '"]';

/**
 * Monta a matriz inteira: `[{aba, sub, variante, nome, passos}]`.
 *
 * `passos` é a sequência de seletores a clicar, a partir da página recém-aberta
 * — sempre começando pela aba, para que cada tela seja alcançada do mesmo
 * estado inicial. ⚠️ Nunca a partir da tela anterior: ordem de clique vira
 * estado acumulado, e aí a foto depende de quem veio antes.
 */
async function matriz(page, opcoes = {}) {
  const so = opcoes.so ? String(opcoes.so).split(',') : null;
  const comVariantes = opcoes.variantes !== false;
  const fora = [];

  for (const t of await abas(page)) {
    if (so && !so.includes(t.id)) continue;

    await page.evaluate((id) => document.getElementById('tab-' + id).click(), t.id);
    const subs = await subabas(page, t.id);
    const passoAba = ['#tab-' + t.id];

    if (!subs.length) {
      fora.push({ aba: t.id, nome: t.id, passos: passoAba });
    } else {
      for (const s of subs) {
        fora.push({
          aba: t.id, sub: s.id, nome: t.id + '.' + s.id,
          passos: [...passoAba, seletorSub(t.id, s.id)],
        });
      }
    }

    if (!comVariantes) continue;
    for (const v of VARIANTES) {
      if (v.aba !== t.id) continue;
      const passos = [...passoAba];
      if (v.sub) passos.push(seletorSub(t.id, v.sub));
      passos.push(v.seletor);
      fora.push({
        aba: t.id, sub: v.sub, variante: v.nome,
        nome: t.id + (v.sub ? '.' + v.sub : '') + '~' + v.nome,
        passos, opcional: true,      // variante que não existir no recorte é pulada
      });
    }
  }

  return fora;
}

module.exports = { abas, subabas, matriz, seletorSub, VARIANTES };
