/* Lê os mesmos blocos de dados do dashboard, avaliando o script que o build.py
   montou. Assim o deck e o painel nunca divergem: há uma única fonte de números.
   Exige um `python build.py` antes — é ele que grava saida/check.js. */
const fs = require('fs'), vm = require('vm');
const path = require('path');
const W = path.join(__dirname, '..') + path.sep;

const MONTADO = W + path.join('saida', 'check.js');
if (!fs.existsSync(MONTADO)) {
  throw new Error('rode "python build.py" antes: falta ' + MONTADO);
}
let src = fs.readFileSync(MONTADO, 'utf8');
/* o painel de rampa do DRH é do dashboard, não do deck: corta o rabo do
   script antes do eval, senão o `window.RAMPA_DADOS` quebra fora do browser */
const corte = src.indexOf('window.RAMPA_DADOS');
if (corte > 0) src = src.slice(0, src.lastIndexOf('\n', corte));

/* `const` de topo não vira propriedade do contexto — exportar explicitamente */
src += `
;globalThis.__EXPORT = {
  /* as cinco áreas de apoio saem num slide só, então o deck precisa das cinco.
     Sem crase neste comentário: o bloco inteiro é um template literal, e uma
     crase solta aqui o encerra no meio (custou um SyntaxError). O typeof está
     aí porque semana sem Staff_Template deixa o bloco de fora do painel. */
  APOIO: [
    /* O DRH SAIU DESTE SLIDE (Fabio, 25/09/2026): ele tem slide proprio, e os
       proximos passos dele passaram a ser os destaques de la. Repetido aqui,
       ocupava uma das cinco colunas dizendo o que o slide anterior ja dizia. */
    typeof APC       !== 'undefined' ? APC       : null,
    typeof ACM       !== 'undefined' ? ACM       : null,
    typeof INFRA     !== 'undefined' ? INFRA     : null,
    typeof DTI       !== 'undefined' ? DTI       : null,
    /* Area sem slide na semana SAI DO DECK (Fabio, 25/09/2026). O gerador a
       regrava vazia com semSlide:true; no painel ela fica com a secao em branco,
       para se ver que existe e nao entregou, mas no slide uma coluna vazia so
       rouba largura das outras quatro. O teste de topicos com item cobre bloco
       antigo, anterior ao campo. */
  ].filter(a => a && a.topicos && !a.semSlide &&
                a.topicos.some(t => t.itens && t.itens.length)),
  /* o slide do DRH usa os PROXIMOS PASSOS daqui como destaques (25/09/2026) */
  DRH_STAFF: typeof DRH_STAFF !== 'undefined' ? DRH_STAFF : null,
  /* de onde veio o faturamento (o cubo, desde 01/12/2026): o deck e o briefing
     imprimem isso no lugar do nome da planilha antiga */
  FAT_FONTE: typeof FAT_FONTE !== 'undefined' ? FAT_FONTE : null,
  FAT, PROJ, DRH, DGR, INFRA, SGA, NN, DOM_OUTLOOK_2026, DOM_HC_TOTAL,
  DOM_OUT_VIGENTES, DOM_OUT_ENCERRADO, CONVERSOES, CONV_CLI, CONV_SOMA, CONV_DENTRO, CONV_TOTAL,
  PROJ_ORD, PROJ_COLOR, CLI_COLOR, corCli, HUES, SLATE, COR_OUTROS,
  fmt: { brl, comp, mi, mi2, smi, smi2, pctf, spctf, int, scomp, tbv, tbd, nf0, nf1, nf2 }
};`;

/* vagas abertas pela planilha de rampa — a mesma regra da Visão geral do
   dashboard: em andamento na Gupy mais as antecipadas, agrupadas por cliente e
   por família de contratação. O deck lê o JSON direto, sem passar pelo painel. */
/* Quadro de pessoal, da BASE DE RH - a mesma que alimenta a Visao geral do DRH
   no painel desde 25/09/2026. O deck lia o drh.js escrito a mao, onde
   doutorandos e mestrandos eram null e saiam como "n/d", e o total nao fechava
   com as parcelas. Cartao do painel e cartao do slide tem de dar o mesmo numero.

   Diretos e indiretos saem da base de ALOCACAO, contados so entre quem esta no
   cadastro - e por isso fecham com o headcount. Lidos no mes mais recente que
   tenha alocacao indireta, porque a particao Indireto do Power BI so trouxe um
   mes: no mes corrente o numero seria zero sem nada acusar. */
function quadroPessoal() {
  const RH = JSON.parse(fs.readFileSync(W + path.join('dados', 'rh_dep.json'), 'utf8'));
  const M = RH.meta;
  const f = k => ((RH.form || []).find(x => x.k === k) || {}).n || 0;
  const q = { total: M.total, clts: M.naoEstagiarios, estagiarios: M.estagiarios,
              doutores: f('Doutorado'), doutorandos: f('Doutorando'),
              mestres: f('Mestrado'), mestrandos: f('Mestrando'),
              arquivo: M.arquivo, diretos: null, indiretos: null, mesAloc: '',
              pesquisadores: null, baseTitulacao: 'quadro' };
  try {
    const A = JSON.parse(fs.readFileSync(W + path.join('dados', 'rh_aloc.json'), 'utf8'));
    const cad = new Set(RH.pessoas.map(p => p.nome));
    let mes = -1;
    for (let i = (A.rotulos || []).length - 1; i >= 0; i--) {
      if (A.pessoas.some(p => p.p.some(pr => pr.t === 'Indireto' && pr.a[i] > 0))) { mes = i; break; }
    }
    if (mes >= 0) {
      /* ⚠️ A TITULACAO CONTA SO OS DIRETOS (pedido do Fabio, 02/10/2026), e por
         isso sai da MESMA passada: o slide e o painel tem de dar o mesmo numero,
         e duas contagens de "direto" escritas em lugares diferentes divergem no
         dia em que uma for ajustada e a outra nao. */
      /* ⚠️ O DENOMINADOR DA TITULACAO E O PESQUISADOR desde 13/10/2026 (Fabio):
         colaborador a partir de junior, em alocacao direta, com formacao
         completa. As duas primeiras condicoes ja vem marcadas em `p.pq` pelo
         gen_rh.py (regua explicita, que grita o valor que nao souber
         classificar); a terceira e esta passada. O NUMERADOR anda junto: doutor
         que nao e pesquisador ficaria fora do denominador e a porcentagem
         passaria de 100 sem ninguem entender. */
      const forma = {}, pq = {};
      RH.pessoas.forEach(p => { forma[p.nome] = p.form || ''; pq[p.nome] = !!p.pq; });
      let dir = 0, ind = 0, pesq = 0;
      const form = {};
      A.pessoas.forEach(p => {
        if (!cad.has(p.n)) return;
        const t = new Set(p.p.filter(pr => pr.a[mes] > 0).map(pr => pr.t));
        if (t.has('Direto') && t.has('Indireto')) return;   // os dois: nao entra em nenhum
        if (t.has('Direto')) {
          dir++;
          if (!pq[p.n]) return;
          pesq++;
          const g = forma[p.n]; if (g) form[g] = (form[g] || 0) + 1;
        } else if (t.has('Indireto')) ind++;
      });
      q.diretos = dir; q.indiretos = ind; q.mesAloc = A.rotulos[mes]; q.pesquisadores = pesq;
      q.doutores = form['Doutorado'] || 0;   q.doutorandos = form['Doutorando'] || 0;
      q.mestres = form['Mestrado'] || 0;     q.mestrandos = form['Mestrando'] || 0;
      q.baseTitulacao = 'pesquisadores';
    }
  } catch (e) { /* sem base de alocacao, os dois cartoes saem "n/d" e a
                   titulacao fica sobre o quadro inteiro, dizendo isso */ }
  return q;
}

function vagasAbertas() {
  const R = JSON.parse(fs.readFileSync(W + path.join('dados', 'rampa_dados.json'), 'utf8')).vagas;
  /* pela SITUACAO, nao pela marca `ante`: a antecipacao ja preenchida e fechada,
     e pela marca ela entraria aqui como vaga em aberto (o painel faz igual) */
  /* vaga sem cliente sai da tabela (Fabio, 02/10/2026) — o mesmo corte do painel,
     senao o slide mostra uma linha anonima que o dashboard ja nao mostra */
  const V = R.vagas.filter(v => (v.sit === 'Em andamento' || v.sit === 'Antecipada')
                                && String(v.cli || '').trim());
  const fam = m => /bolsista/i.test(m) ? 'bol' : /estag|está/i.test(m) ? 'est' : 'clt';
  const por = {};
  V.forEach(v => {
    const c = por[v.cli] || (por[v.cli] = { cli: v.cli, clt: 0, est: 0, bol: 0, tot: 0, ante: 0 });
    /* em VAGAS, como no dashboard: o DRH não mostra posições em lugar nenhum */
    c[fam(v.mod)]++; c.tot++; if (v.ante) c.ante++;
  });
  const linhas = Object.values(por).sort((a, b) => b.tot - a.tot || String(a.cli).localeCompare(String(b.cli), 'pt-BR'));
  const som = k => linhas.reduce((s, c) => s + c[k], 0);

  /* ⚠️ O MESMO CRUZAMENTO cliente x mes que o painel mostra (Fabio, 04/10/2026):
     no slide ele SUBSTITUIU a tabela por modalidade. O mes e o ORCADO para a
     vaga fechar — coluna A da rampa desde 06/10/2026, antes a coluna T, que o
     DRH removeu; o gerador resolve as duas no campo `plan`. O mes vigente sai
     do calendario, nunca de um indice.
     `vivos` = candidato ainda em jogo (Ativo, On hold, Aceito) — e o que o
     rodape conta, para a coluna do mes nao se ler como "tudo do zero". */
  /* ⚠️ O MES DAS COLUNAS E A COLUNA B, O OUTLOOK (`mesOut`) — nao mais a A.
     Ate 08/10/2026 era `v.plan`, porque a coluna T da rampa tinha sido removida
     e a A era a unica que dizia quando a vaga devia fechar. Com a tabela nova
     ganhando uma coluna PLANEJADO propria (que e a A), deixar os meses tambem
     na A seria dizer a mesma coisa duas vezes - e divergir do painel, onde
     "Vagas abertas" le a B. B e quando o DRH espera HOJE que feche. */
  const mesDe = v => String(v.mesOut || '').slice(0, 7) || '—';
  const chaveMes = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const vistos = {};
  V.forEach(v => { vistos[mesDe(v)] = 1; });
  const colsMes = Object.keys(vistos)
    .sort((a, b) => a === '—' ? 1 : b === '—' ? -1 : a.localeCompare(b));

  /* ⚠️ PLANEJADO E CONTRATADOS SAO DA MESMA POPULACAO (Fabio, 08/10/2026): o
     planejado e toda vaga com mes orcado (coluna A), em qualquer situacao, e o
     contratado e a parte DELE que ja fechou. Contar as fechadas do cliente em
     vez das PLANEJADAS que fecharam poria o numerador fora do denominador, e o
     progresso passaria de 100% sem ninguem entender por que. E a mesma
     armadilha que o painel ja documenta na barra do planejado. */
  const TODAS = R.vagas.filter(v => String(v.cli || '').trim());
  const planDe = cli => TODAS.filter(v => v.cli === cli && v.plan).length;
  const contrDe = cli => TODAS.filter(v => v.cli === cli && v.plan && v.sit === 'Fechada').length;

  /* ⚠️ A LISTA E A UNIAO: cliente com plano e NENHUMA vaga aberta tambem entra.
     Ele e justamente o caso que a coluna Progresso existe para mostrar - quem
     entregou o que planejou -, e ate 08/10 sumia da tabela porque ela nascia so
     das vagas abertas. */
  const clis = Object.keys(TODAS.reduce((a, v) => {
    if (por[v.cli] || v.plan) a[v.cli] = 1; return a;
  }, {}));
  const tempo = clis.map(cli => {
    const c = por[cli] || { cli: cli, tot: 0 };
    const plan = planDe(cli), contr = contrDe(cli);
    return {
      cli: cli, tot: c.tot, plan: plan, contr: contr,
      pct: plan ? contr / plan * 100 : null,
      por: colsMes.map(m => V.filter(v => v.cli === cli && mesDe(v) === m).length),
    };
  }).sort((a, b) => b.tot - a.tot || b.plan - a.plan ||
                    String(a.cli).localeCompare(String(b.cli), 'pt-BR'));

  const hoje = new Date();
  const kHoje = chaveMes(hoje);
  const doMes = V.filter(v => mesDe(v) === kHoje);
  const planTot = tempo.reduce((s, c) => s + c.plan, 0);
  const contrTot = tempo.reduce((s, c) => s + c.contr, 0);

  return { linhas, clt: som('clt'), est: som('est'), bol: som('bol'), tot: som('tot'),
           ante: som('ante'), vagas: V.length, base: R.meta.dataBase,
           colsMes: colsMes, tempo: tempo,
           totMes: colsMes.map(m => V.filter(v => mesDe(v) === m).length),
           planTot: planTot, contrTot: contrTot,
           pctTot: planTot ? contrTot / planTot * 100 : null,
           mesHoje: kHoje, mesProx: chaveMes(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1)),
           nMes: doMes.length, nMesComCand: doMes.filter(v => v.vivos > 0).length };
}

/* Contratacoes do ano, para a linha de cartoes no fim do slide do DRH
   (Fabio, 03/10/2026).

   ⚠️ ESTA CONTA EXISTE DUAS VEZES, e tem de continuar igual nos dois lugares:
   aqui e em contarContratacoes(), no drh/rampa.js. Nao da para reaproveitar a de
   la — rampa.js e codigo de navegador, com window e document — e e a mesma razao
   pela qual vagasAbertas() e quadroPessoal() tambem estao duplicados neste
   arquivo. Mexeu num, confira o outro: cartao do slide e cartao do painel
   dizendo numeros diferentes e pior do que nao ter o cartao. */
function contratacoes() {
  const R = JSON.parse(fs.readFileSync(W + path.join('dados', 'rampa_dados.json'), 'utf8')).vagas;
  const fech = R.vagas.filter(v => v.sit === 'Fechada');
  const ehClt = v => /^clt$/i.test(String(v.mod || '').trim());
  const ehEst = v => /estag|está/i.test(v.mod || '');
  const ehBol = v => /bolsist/i.test(v.mod || '');
  const origem = v => ((v.cands || []).find(c => c.desfecho === 'IN') || {}).origem || '';
  const EFET = 'Efetivação de Estagiário', APR = 'Aproveitamento de Bolsista';
  let totEst = null;
  try {
    totEst = JSON.parse(fs.readFileSync(W + path.join('dados', 'rh_dep.json'), 'utf8')).meta.estagiarios;
  } catch (e) { /* sem base de RH o cartao de efetivacao sai sem denominador */ }
  const bolApr = fech.filter(v => origem(v) === APR).length;
  return {
    tot: fech.length,
    clt: fech.filter(ehClt).length,
    est: fech.filter(ehEst).length,
    bol: fech.filter(ehBol).length,
    efet: fech.filter(v => origem(v) === EFET).length,
    bolApr: bolApr,
    bolEfet: fech.filter(v => origem(v) === APR && ehClt(v)).length,
    totEst: totEst,
  };
}

const ctx = { Intl, Math, JSON, String, Number, Array, Object, Date, console,
              document: { getElementById: () => null } };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);

ctx.__EXPORT.VAGAS = vagasAbertas();
ctx.__EXPORT.QUADRO = quadroPessoal();
ctx.__EXPORT.CONTRAT = contratacoes();
module.exports = ctx.__EXPORT;
