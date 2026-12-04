/* ═══════════════════════════════════════════════════════════════════════════
   PLANEJAMENTO ESTRATÉGICO 2027–2031 · Regional Manaus
   ───────────────────────────────────────────────────────────────────────────
   Duas subabas:
     · Apresentação — o deck inteiro, verbatim, mais o que a planilha do SAM
       sustenta (plano por cliente, fomentos, premissas, SAM).
     · KPIs — a execução do plano medida contra as bases de Faturamento e de
       Novos Negócios que o painel já carrega.

   ⚠️ O PLANO É ESTÁTICO E A EXECUÇÃO NÃO. `PE` sai do `gen_pe.py`, que roda à
   mão porque a fonte não muda e mora fora da pasta da semana; `FAT` e `NN` são
   regerados todo dia pela rotina. É isso que faz o KPI andar sozinho sem que
   ninguém toque no plano.

   ⚠️ NADA AQUI INVENTA NÚMERO. Onde a fonte não dá a resposta, a tela diz que
   não dá — e diz o que falta. É a regra 4 aplicada a um painel de metas, onde
   a tentação de preencher a célula vazia é maior que em qualquer outro.
   ═══════════════════════════════════════════════════════════════════════════ */

const PE = __PE__;
const PEH = __PE_HIST__;
/* os slides exportados do deck, em base64. ⚠️ Bloco próprio e não dentro do
   `pe.json` porque ele é ~X MB e tem outra cadência: o `gen_pe.py` roda em
   segundos, o `exportar_slides.ps1` abre o PowerPoint. Separados, mexer num não
   obriga a refazer o outro. */
const PES = __PE_SLIDES__;

/* ── helpers locais ───────────────────────────────────────────────────────── */
const peEsc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const peMi = v => v == null ? '—' : 'R$ ' + v.toFixed(1).replace('.', ',') + ' mi';
const peMi2 = v => v == null ? '—' : 'R$ ' + v.toFixed(2).replace('.', ',') + ' mi';
const pePct = v => v == null ? '—' : v.toFixed(1).replace('.', ',') + '%';
/* ⚠️ A LACUNA SAI SEM SINAL, porque a palavra ao lado já o carrega. "faltam
   +X p.p. a reduzir" tem dois sinais contraditórios na mesma frase — o "+"
   do formatador e o "a reduzir" do rótulo —, e foi assim que a primeira
   montagem saiu. Quem diz a direção é o texto; o número só diz o tamanho. */
const pePp = v => v == null ? '—' : v.toFixed(1).replace('.', ',') + ' p.p.';
/* ⚠️ VALOR PEQUENO NÃO PODE SAIR COMO "R$ X". A lista de clientes
   contratados tem uma conta de R$ X — e em milhões ela imprime zero, que é a
   única informação da linha que importa: é ela que faz alguém decidir se aquilo
   conta como cliente. Abaixo de R$ X o número sai em reais. */
const peMiFino = v => v == null ? '—' : (Math.abs(v) >= 0.01 ? peMi2(v)
  : 'R$ ' + Math.round(v * 1e6).toLocaleString('pt-BR'));
/* contagem: o KPI de clientes é gente, não dinheiro — e "R$ X clientes"
   seria o tipo de rótulo que faz desconfiar da tela inteira */
const peNum = v => v == null ? '—' : String(Math.round(v));
/* a chave de casamento de nome: sem acento, sem caixa, sem pontuação. É a
   mesma ideia do `chaveProj()` da rampa, e pelo mesmo motivo — a origem escreve
   o mesmo cliente de jeitos diferentes. */
const peCh = s => String(s == null ? '' : s).normalize('NFD')
  .replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* ⚠️ OS APELIDOS SÃO DECISÃO DE NEGÓCIO, e cada entrada diz de onde veio.
   Entrada aqui existe enquanto as duas grafias convivem na origem (regra 3):
   quando o plano e a planilha passarem a escrever igual, a entrada sai.
   · "Principal Cliente" é anonimizado no deck, mas a PRÓPRIA premissa da aba
     Breakdown o nomeia ("Northwind vai manter o volume de investimento…").
   · "Coho" (plano) × "COHO" (faturamento) é divergência de grafia.
   ⚠️ FABRIKAM × FABRIKAMLEAD NÃO ESTÁ AQUI de propósito: o `CLAUDE.md` registra que
   as duas contas convivem no faturamento e que quem decide se são a mesma é o
   Fábio. Forçar o apelido seria decidir no lugar dele. */
const PE_APELIDO = {
  'principalcliente': 'northwind',
  'coho': 'coho',
  'fabrikamlead': 'fabrikam',
};
const peChCli = s => { const k = peCh(s); return PE_APELIDO[k] || k; };

/* ═══════════════════════════════════════════════ A PONTE ATÉ 2031
   ⚠️ O ALVO PASSOU A SER 2031, E ISSO TROCA A CONTA (Fábio, 20/10/2026:
   "vamos medir a meta de 2031, então é comparar como está hoje com o que
   queremos atingir em 2031").

   O que havia até 19/10 era ATINGIMENTO contra a linha do plano para o ano
   corrente — `realizado ÷ meta × 100`. Levar essa fórmula para um alvo de cinco
   anos à frente faria a tela inteira sair vermelha: R$ X contra R$ X
   é "X% da meta", que se lê como atraso quando na verdade é o primeiro ano
   de um ciclo de cinco. Número certo com a leitura errada é pior que número
   velho — ninguém que lê "X%" tem como desconfiar.

   A conta que serve a um alvo de ciclo é a do CAMINHO ANDADO:

       passo = (hoje − partida) ÷ (alvo − partida) × 100

   Ela é indiferente à direção: na dependência do maior parceiro a partida é
   X% e o alvo X%, então o denominador é negativo e descer X p.p. dá
   passo TAILSPIN. Não há mais "maior é melhor" × "menor é melhor" como duas
   fórmulas — há uma, e o sentido sai dos próprios extremos. O `dir` continua
   existindo, mas só para escrever a frase na tela.

   ⚠️ PARTIDA IGUAL AO ALVO NÃO É "100%", É "NÃO HÁ CAMINHO". Dividir por zero
   devolveria Infinity, que o painel imprimiria como número. */
function pePasso(partida, hoje, alvo) {
  if (partida == null || hoje == null || alvo == null) return null;
  if (Math.abs(alvo - partida) < 1e-9) return null;
  return (hoje - partida) / (alvo - partida) * 100;
}
/* o que ainda falta, nas unidades do próprio indicador */
function peFalta(hoje, alvo) {
  return (hoje == null || alvo == null) ? null : alvo - hoje;
}

/* ⚠️ CINCO SITUAÇÕES, CINCO CORES, CADA UMA UMA VEZ. É a lição de 19/10, quando
   a legenda saiu com dois rótulos no mesmo verde — duas entradas com a mesma
   amostra é exatamente "cor sem significado definido". Os dois verdes daqui são
   graus da MESMA coisa (andar na direção do alvo), e cada um tem a sua entrada.
   ⚠️ Cor usada na subaba sem entrada no `PE_SIT` é defeito: há teste. */
const PE_SIT = [
  {k: 'fim',  rot: 'Alvo alcançado',      cor: '#2E7D32', de: 100,
   diz: 'o número de hoje já está no alvo de ' },
  {k: 'anda', rot: 'Avançando',           cor: '#7CB342', de: 0.5,
   diz: 'andou na direção do alvo de '},
  {k: 'zero', rot: 'No ponto de partida', cor: '#6C8794', de: -0.5,
   diz: 'praticamente não se moveu desde o ponto de partida'},
  {k: 'volta', rot: 'Afastando',          cor: '#BF360C', de: -Infinity,
   diz: 'andou na direção CONTRÁRIA ao alvo'},
];
const PE_SEM_MEDIDA = {k: 'sem', rot: 'Sem medição', cor: '#9E9E9E',
  diz: 'a base de hoje não traz este número'};
function peSit(passo) {
  if (passo == null) return PE_SEM_MEDIDA;
  return PE_SIT.find(s => passo >= s.de);
}

/* ═══════════════════════════════════════════════ O PLANO, ANO A ANO */
const peIdx = ano => PE.anos.indexOf(ano);
function peSerie(chave) { return (PE.series && PE.series[chave]) || []; }
function peNo(chave, ano) {
  const i = peIdx(ano);
  const s = peSerie(chave);
  return (i >= 0 && i < s.length) ? s[i] : null;
}
const peNatureza = ano => (PE.natureza || {})[String(ano)] || '';

/* o exercício que o painel de faturamento carrega hoje */
function peAnosFat() {
  const a = [];
  if (typeof FAT !== 'undefined' && FAT && FAT.ytdytg != null) a.push(2026);
  if (typeof FAT_ANOS !== 'undefined' && FAT_ANOS) {
    Object.keys(FAT_ANOS).map(Number).forEach(x => { if (a.indexOf(x) < 0) a.push(x); });
  }
  return a.sort((x, y) => x - y);
}
function peFatDoAno(ano) {
  if (typeof FAT_ANOS !== 'undefined' && FAT_ANOS && FAT_ANOS[ano]) return FAT_ANOS[ano];
  if (ano === 2026 && typeof FAT !== 'undefined') return FAT;
  return null;
}

/* ═══════════════════════════════════════════════ O REALIZADO
   ⚠️ O REALIZADO PRINCIPAL É O OUTLOOK PREMISSADO (Fábio, 19/10/2026), e a
   escolha tem consequência analítica: o plano é uma PREVISÃO de receita do ano
   inteiro, então compará-lo com o YtD — que é o contratado até agora — mediria
   um ano inteiro contra uma fração dele e daria "atingimento" baixo em todo
   mês de janeiro. O premissado é a previsão equivalente, de ano cheio contra
   ano cheio. O YtD vai ao lado, porque é o que já está assinado. */
function peRealizado(ano) {
  const A = peFatDoAno(ano);
  if (!A) return null;
  /* ⚠️ NADA DE CAIR NO `FAT.clientes` QUANDO O ANO NÃO TEM O SEU. O bloco dos
     exercícios que não são o do Target é REDUZIDO de propósito — só o que a
     cascata lê —, e não traz a composição por cliente. A primeira versão disto
     caía no `FAT.clientes` como reserva, e aí a dependência do maior cliente de
     2027 saía igual à de 2026 (X%), com cara de medida. Dois indicadores do
     ano errado, sem nada avisando: é o acidente da regra 5 na forma mais cara.
     Sem composição do próprio ano, os dois indicadores que dependem dela ficam
     SEM realizado, e a tabela diz por quê. */
  const r = {ytd: A.ytdytg, premissado: A.outlook, meta: A.meta,
             clientes: A.clientes || null};
  if (!r.clientes) {
    r.semComposicao = 'A planilha de faturamento traz a composição por cliente '
      + 'só do exercício do Target; para ' + ano + ' ela dá o total, não a '
      + 'repartição. Sem isso não dá para dizer quanto é do maior cliente sem '
      + 'usar a carteira de outro ano.';
    return r;
  }
  /* o maior cliente sai da própria lista, nunca de um nome escrito aqui: no dia
     em que outro cliente for o maior, o indicador o acompanha */
  const cs = r.clientes.slice().sort((a, b) => (b.o || 0) - (a.o || 0));
  r.maior = cs[0] || null;
  r.totalCli = r.clientes.reduce((s, c) => s + (c.o || 0), 0);
  if (r.maior && r.totalCli) {
    r.pctMaior = r.maior.o / r.totalCli * 100;
    r.semMaior = r.totalCli - r.maior.o;
  }
  return r;
}

/* ═══════════════════════════════════════════════ FOMENTO: LdI × OUTROS
   ⚠️ OS DOIS LADOS NÃO ESCREVEM IGUAL, e o mapa diz qual rótulo é qual. O plano
   separa `SUFRAMA`, `LdI`, `OSG` e `ANP`; o faturamento traz `SUFRAMA`, `LI` e
   `OUTROS`. Só o primeiro nome é o mesmo dos dois lados.

   ⚠️ E A REGRA É DECLARADA PELO LADO DA LEI DE INFORMÁTICA, nunca pelo de
   "outros": o que não estiver na lista cai em OUTROS, que é o balde da
   diversificação. É a reserva-primeiro do `CLI_COLOR` aplicada a rótulo de
   fomento — fonte nova que a origem invente entra como diversificação e
   APARECE na tela, em vez de ser absorvida calada dentro da Lei de Informática,
   que é o lado em que ela inflaria o número errado. */
const PE_LDI_PLANO = ['suframa', 'ldi'];
const PE_LDI_FAT = ['suframa', 'li'];
/* ⚠️ A META DE "OUTROS" É DELE, NÃO DA PLANILHA (Fábio, 20/10/2026:
   "diversificação de fomentos — aumentar o outros para 20%"). A Breakdown
   projeta X% para 2031; o alvo dele é mais do que o dobro disso. O painel usa
   o dele e imprime o da planilha ao lado, sem escolher em silêncio (regra 4). */
const PE_FOM_ALVO = 20;
const PE_FOM_ALVO_FONTE = 'informada pelo Fábio em 20/10/2026';
function peRepartirFom(itens, chaves, val) {
  const r = {ldi: 0, outros: 0, nLdi: [], nOutros: [], tot: 0};
  (itens || []).forEach(i => {
    const v = val(i);
    if (v == null) return;
    r.tot += v;
    /* ⚠️ `ldi` DA ORIGEM GANHA DA LISTA DE NOMES (01/12/2026). Desde que o
       faturamento sai do cubo, cada fomento traz a coluna LdI do próprio
       cubo — e o SOFTEX é Lei de Informática sem se chamar "li". Pela lista
       ele cairia em OUTROS e inflaria a diversificação. A lista fica para o
       plano, que não traz o sinal. */
    const ehLdi = typeof i.ldi === 'boolean' ? i.ldi : chaves.indexOf(peCh(i.n)) >= 0;
    if (ehLdi) { r.ldi += v; r.nLdi.push(i.n); }
    else { r.outros += v; r.nOutros.push(i.n); }
  });
  return r;
}
const peFomPlano = (ano, val) => peRepartirFom(
  ((PE.fomentos || {})[String(ano)] || {}).itens, PE_LDI_PLANO, val);
const peFomHoje = val => peRepartirFom(
  (typeof FAT !== 'undefined' && FAT) ? FAT.fomentos : [], PE_LDI_FAT, val);

/* ═══════════════════════════════════════════════ NOVOS MERCADOS
   ⚠️ ESTA É A LEITURA MAIS FRÁGIL DO PAINEL, e a tela diz isso. O faturamento
   NÃO carrega a classificação de mercado do plano, então não há como perguntar
   a ele "quanto veio de fora de indústria de componentes". O que dá para
   afirmar sai das PRÓPRIAS PREMISSAS da planilha do plano: a de Mineração
   nomeia a BLUEYONDER, e a de O&G nomeia o "OP 2991", que é o projeto da linha da
   Woodgrove. Essas duas entram, e o cartão imprime por que cada uma entrou.

   ⚠️ O OrionLab (R$ X no plano de 2026) FICA DE FORA. O faturamento tem uma
   conta "ORION — MAN" de R$ X que se parece — mas parecer não é ser, e
   enquadrá-la multiplicaria a resposta por dez. A dúvida é nomeada no cartão em
   vez de ser resolvida por conta própria (regra 3). */
const PE_FORA_COMPONENTES = {
  'mrn': 'a premissa de Mineração da planilha nomeia a BLUEYONDER',
  'woodgrove': 'a premissa de O&G nomeia o "OP 2991", que é o projeto desta conta',
};
const PE_FORA_DUVIDA = 'OrionLab';
function peForaComponentes() {
  const cs = (typeof FAT !== 'undefined' && FAT) ? (FAT.clientes || []) : [];
  const dentro = cs.filter(c => PE_FORA_COMPONENTES[peCh(c.n)]);
  return {v: dentro.reduce((s, c) => s + (c.o || 0), 0),
          contas: dentro.map(c => ({n: c.n, v: c.o, p: c.p,
                                    porque: PE_FORA_COMPONENTES[peCh(c.n)]}))};
}

/* ═══════════════════════════════════════════════ QUANTOS CLIENTES TEMOS
   ⚠️ ESTE KPI NÃO ESTÁ NO PLANO — a meta é do Fábio (20/10/2026): "temos a meta
   de saltar de 6 clientes para 15". Por isso o alvo viaja marcado como
   informado, e o cartão imprime isso no lugar de "linha do plano". É a mesma
   regra do `META_INFORMADA` do `gen_fat.py`: alvo que veio por fora não pode
   passar por dado da planilha (regra 5).

   ⚠️ E CLIENTE É CONTA COM PROJETO CONTRATADO, não com oportunidade. Definição
   dele no mesmo dia: "os demais estão em oportunidades e não em projetos
   contratados, ou seja, ainda não viraram clientes de fato". Quem separa é a
   coluna B da planilha, que o `gen_fat.py` passou a somar em `c.p` — NÃO um
   piso em reais: a BLUEYONDER tem R$ X de oportunidade e a FINEP R$ X de
   projeto, então nenhum corte por valor separaria as duas. */
const PE_CLI_ALVO = 15;
const PE_CLI_ALVO_FONTE = 'informada pelo Fábio em 20/10/2026';
/* a linha de base: as seis contas que a unidade tinha quando o plano foi
   escrito. ⚠️ `ch` é a grafia do FATURAMENTO, não a do plano — "FINEP/FOURTH COFFEE"
   lá é "FINEP" aqui, e casar pelo rótulo bonito não acharia a linha. */
const PE_CLI_BASE = [
  {rot: 'Northwind', ch: 'northwind'},
  {rot: 'Tailspin', ch: 'tailspin'},
  {rot: 'Litware', ch: 'litware'},
  {rot: 'Contoso', ch: 'contoso'},
  {rot: 'Adventura', ch: 'adventura'},
  {rot: 'FINEP/FOURTH COFFEE', ch: 'finep'},
];
/* ⚠️ EXCLUSÃO DECLARADA, com motivo e prazo de validade (regra 3). Entrada aqui
   existe enquanto a decisão valer; o cartão nomeia quem saiu e por quê, para a
   lista não encolher calada. */
const PE_CLI_FORA = {
  'orionman': 'é o laboratório de confiabilidade da própria unidade — '
               + 'Fábio em 20/10/2026: "não iremos considerar para a meta"',
};
function peClientes() {
  const cs = (typeof FAT !== 'undefined' && FAT) ? (FAT.clientes || []) : [];
  if (!cs.length) return null;
  /* ⚠️ `c.p` é campo novo do `gen_fat.py`. Um `fat.js` de antes dele não o traz,
     e contar "todo cliente com receita" no lugar daria 13 onde a definição dá 8
     — número errado com cara de medido. Sem o campo, o cartão fica SEM realizado
     e diz que o bloco precisa ser regerado. */
  if (!cs.some(c => c.p != null)) return {semCampo: true};
  const dentro = [], fora = [];
  cs.forEach(c => {
    if (!(c.p > 0)) return;
    const m = PE_CLI_FORA[peCh(c.n)];
    (m ? fora : dentro).push({n: c.n, v: c.p, porque: m});
  });
  dentro.sort((a, b) => b.v - a.v);
  const base = PE_CLI_BASE.map(b => b.ch);
  const novos = dentro.filter(d => base.indexOf(peCh(d.n)) < 0);
  const perdidos = PE_CLI_BASE.filter(b => !dentro.some(d => peCh(d.n) === b.ch));
  /* só oportunidade: tem receita prevista, mas nenhuma linha de projeto */
  const soOpt = cs.filter(c => !(c.p > 0) && (c.o || 0) > 0).map(c => c.n);
  return {dentro: dentro, fora: fora, novos: novos, perdidos: perdidos,
          soOpt: soOpt, n: dentro.length};
}

/* ═══════════════════════════════════════════════ OS INDICADORES DO CICLO
   A lista é a do Fábio (20/10/2026), na ordem em que ele a escreveu — não na
   ordem do plano nem na do volume. Cada um é uma PONTE: onde estávamos, onde
   estamos, onde queremos chegar em 2031.

   ⚠️ A FUNÇÃO NÃO SE CHAMA `peKpis7`, e isso deixou de ser detalhe no dia em
   que o faturamento total saiu do grid: o nome afirmava uma contagem que o
   corpo não garante mais. Quem conta é `peKpisCiclo().length`, e a tela imprime
   esse número — rótulo escrito à mão envelhece junto com o que ele conta, que
   é a lição do "Realizado Jan–Ago" do SG&A.

   ⚠️ A "ÁREA" SAI DO PRÓPRIO PLANO, não de uma lista nossa: são os pilares do
   slide 8 mais a leitura financeira. Nenhum dos dois arquivos traz área nem
   responsável por indicador — o responsável fica "a definir" até ele nomear, e
   a tela diz isso em vez de inventar um nome. */
const PE_SEM_RESP = 'a definir';
const PE_ALVO_ANO = () => PE.meta.anoAlvo;

function peAnoHoje() {
  return (typeof FAT_ANO_META !== 'undefined' && FAT_ANO_META)
    ? FAT_ANO_META : PE.meta.anoBase;
}

function peKpisCiclo() {
  const anoH = peAnoHoje();
  const alvo = PE.meta.anoAlvo;
  const R = peRealizado(anoH) || {};
  const L = [];
  const add = o => L.push(Object.assign(
    {resp: PE_SEM_RESP, anoHoje: anoH, anoAlvo: alvo, fonteAlvo: 'plano',
     fmt: peMi, un: 'R$ mi'}, o));

  /* 1 ─ dependência do principal parceiro ─────────────────────────────── */
  const dep0 = peNo('pctNorthwind', anoH), dep1 = peNo('pctNorthwind', alvo);
  add({n: 1, id: 'dep', nome: 'Dependência do principal parceiro',
       curto: 'Dependência', area: 'Financeiro', dir: 'menor', fmt: pePct,
       un: '%', faltaFmt: pePp,
       partida: dep0 == null ? null : dep0 * 100,
       hoje: R.pctMaior == null ? null : R.pctMaior,
       alvoV: dep1 == null ? null : dep1 * 100,
       pergunta: 'Estamos reduzindo a dependência do principal parceiro?',
       oQueE: 'Quanto do faturamento do ano vem de um cliente só. É o único dos '
            + 'sete em que o número tem de CAIR: quanto menor, menos o '
            + 'fechamento do ano depende de uma decisão de fora.',
       semReal: R.semComposicao || null,
       linhas: R.maior ? [['Hoje o maior é a ' + R.maior.n,
                           peMi(R.maior.o) + ' de ' + peMi(R.totalCli)]] : []});

  /* 2 ─ base de clientes LdI (nacional e SUFRAMA) ─────────────────────── */
  const lp0 = peFomPlano(anoH, i => i.v), lp1 = peFomPlano(alvo, i => i.v);
  const lh = peFomHoje(i => i.v);
  const outTot = (typeof FAT !== 'undefined' && FAT) ? FAT.outlook : null;
  const ldiHoje = outTot == null ? null : lh.ldi * outTot;
  add({n: 2, id: 'ldi', nome: 'Base de clientes LdI (nacional e SUFRAMA)',
       curto: 'Receita LdI', area: 'Pilar · base e novos clientes',
       dir: 'maior', faltaFmt: peMi,
       partida: lp0.tot ? lp0.ldi : null, hoje: ldiHoje,
       alvoV: lp1.tot ? lp1.ldi : null,
       oQueE: 'A receita que vem da Lei de Informática, somando a SUFRAMA (Zona '
            + 'Franca) e a nacional. É o motor atual da unidade e o plano quer '
            + 'que ele continue crescendo — só que mais devagar que o resto.',
       nota: 'Em reais cresce; em participação cai, de '
           + pePct(lp0.tot ? lp0.ldi / lp0.tot * 100 : null) + ' para '
           + pePct(lp1.tot ? lp1.ldi / lp1.tot * 100 : null) + '.',
       notaMais: 'Os dois são verdade e medem coisas diferentes: a receita da '
           + 'Lei de Informática cresce em valor, e ao mesmo tempo perde '
           + 'participação porque o resto da carteira cresce mais rápido. O '
           + 'arco mede o valor, que é o que o indicador pede.',
       linhas: [['No plano conta como LdI', lp1.nLdi.join(' + ') || '—'],
                ['No faturamento', lh.nLdi.join(' + ') || '—'],
                ['Hoje, em participação',
                 pePct(lh.tot ? lh.ldi / lh.tot * 100 : null)]]});

  /* 3 ─ novos mercados ────────────────────────────────────────────────── */
  const fc = peForaComponentes();
  add({n: 3, id: 'merc', nome: 'Novos mercados', curto: 'Novos mercados',
       area: 'Pilar · setores estratégicos', dir: 'maior', faltaFmt: peMi,
       partida: peNo('novosMercados', anoH), hoje: fc.v,
       alvoV: peNo('novosMercados', alvo),
       pergunta: 'Estamos acessando outros setores, além de indústria de componentes?',
       oQueE: 'A receita que vem de fora da indústria de componentes — mineração, '
            + 'óleo e gás, logística, monitoramento ambiental. É a aposta de '
            + 'longo prazo do plano, e hoje ela mal começou.',
       /* ⚠️ A CAIXA DE AVISO VIROU UM ASTERISCO (Fábio, 20/10/2026), e isso é
          mais do que encurtar: a ressalva mudou de assunto. A frase antiga
          dizia "leitura frágil" — um julgamento nosso sobre o número inteiro —,
          e o que ele quis registrar é só o que FICA DE FORA dele. O argumento
          completo continua no `title`, onde quem quiser conferir o acha.
          ⚠️ O que NÃO pode sumir é a menção ao OrionLab: sem ela o cartão afirma
          "R$ X de novos mercados" quando o plano previu R$ X para uma
          conta que o faturamento talvez já tenha — e quem lê não teria como
          desconfiar da diferença de dez vezes (regra 4). */
       obs: '* sem contar o ' + PE_FORA_DUVIDA,
       obsMais: 'O faturamento não carrega a classificação de mercado do '
            + 'plano, então não há como perguntar a ele quanto veio de fora de '
            + 'indústria de componentes. Entram só as duas contas que a própria '
            + 'premissa da planilha nomeia: a de Mineração nomeia a BLUEYONDER e a de '
            + 'O&G nomeia o "OP 2991", que é o projeto da Woodgrove. O '
            + PE_FORA_DUVIDA + ' (R$ 3,0 mi no plano deste ano) fica de fora '
            + 'porque a conta "ORION — MAN" do faturamento apenas se parece '
            + 'com ele — e enquadrá-la multiplicaria a resposta por dez.',
       linhas: fc.contas.map(c => [c.n + (c.p > 0 ? '' : ' · ainda oportunidade'),
                                   peMi2(c.v)])});

  /* 4 ─ faturamento sem o principal cliente ───────────────────────────── */
  add({n: 4, id: 'semprinc', nome: 'Faturamento sem o principal cliente',
       curto: 'Sem o principal', area: 'Financeiro', dir: 'maior',
       faltaFmt: peMi,
       partida: peNo('semNorthwind', anoH), hoje: R.semMaior,
       alvoV: peNo('semNorthwind', alvo),
       oQueE: 'O que a unidade fatura sem contar o maior cliente — a medida de '
            + 'quanto o resto da carteira se sustenta sozinho. O plano quer '
            + 'que ele mais que dobre no ciclo.',
       semReal: R.semComposicao || null});

  /* ⚠️ O VELOCÍMETRO DE "FATURAMENTO TOTAL" SAIU (Fábio, 20/10/2026): "esse
     dado já está sendo mostrado em Evolução do faturamento". E está mesmo — a
     faixa de abertura abre com `hoje → alvo 2031 → o que falta andar`, que é
     exatamente a ponte que o arco desenhava, com as dez barras do ciclo ao
     lado. Dois lugares com o mesmo número é o que faz parar de confiar nos
     dois, mesmo quando concordam.

     ⚠️ O INDICADOR NÃO SUMIU DA LISTA DO FÁBIO — mudou de forma. Ele continua
     sendo um dos sete que ele pediu; o que deixou de existir é a SEGUNDA
     representação dele. Se um dia a faixa de abertura mudar de assunto, este
     cartão volta: são oito linhas.

     ℹ️ Com ele saiu também o único lugar dos cartões que imprimia o YtD. Ele
     continua na curva mensal, que é onde a leitura "contratado × previsto" tem
     um eixo de tempo para se apoiar. */

  /* 5 ─ quantidade de clientes ────────────────────────────────────────── */
  const C = peClientes();
  add({n: 5, id: 'cli', nome: 'Quantidade de clientes', curto: 'Clientes',
       area: 'Pilar · base e novos clientes', dir: 'maior',
       un: 'clientes', fmt: peNum, faltaFmt: peNum,
       fonteAlvo: 'informada', fonteAlvoTxt: PE_CLI_ALVO_FONTE,
       partida: PE_CLI_BASE.length,
       hoje: (C && !C.semCampo) ? C.n : null,
       alvoV: PE_CLI_ALVO,
       partidaRot: 'quando o plano foi escrito',
       oQueE: 'Quantas contas têm PROJETO CONTRATADO hoje. Conta em negociação '
            + 'não conta: ela ainda não virou cliente.',
       semReal: (C && C.semCampo)
         ? 'O bloco de faturamento ainda não traz a repartição entre projeto '
         + 'contratado e oportunidade por cliente. Regere o `dados/fat.js` com '
         + 'a versão nova do gerador.' : null,
       cli: C});

  /* 6 ─ diversificação de fomentos ────────────────────────────────────── */
  const op0 = peFomPlano(anoH, i => i.p), op1 = peFomPlano(alvo, i => i.p);
  const oh = peFomHoje(i => i.v);
  add({n: 6, id: 'fom', nome: 'Fomentos fora da Lei de Informática',
       curto: 'Outros fomentos', area: 'Pilar · diversificação', dir: 'maior',
       fmt: pePct, un: '%', faltaFmt: pePp,
       partida: op0.tot ? op0.outros * 100 : null,
       hoje: oh.tot ? oh.outros * 100 : null,
       alvoV: PE_FOM_ALVO, fonteAlvo: 'informada',
       fonteAlvoTxt: PE_FOM_ALVO_FONTE,
       /* ⚠️ O PLANO TEM OUTRO ALVO, e ele fica à vista no arco (regra 4): a
          Breakdown projeta X% de OSG + ANP em 2031, e a meta dele é 20%. Dois
          alvos para o mesmo indicador é divergência de verdade — escolher um e
          esconder o outro seria escolher em silêncio. */
       refV: op1.tot ? op1.outros * 100 : null,
       refRot: 'o plano previu',
       pergunta: 'Estamos diversificando as fontes de fomento?',
       oQueE: 'A fatia da receita que NÃO vem da Lei de Informática. Hoje quase '
            + 'tudo vem de um incentivo só, e o plano é justamente reduzir essa '
            + 'dependência — de incentivo, não de cliente.',
       linhas: [['No plano, fora da LdI', op1.nOutros.join(' + ') || '—'],
                ['No faturamento', oh.nOutros.join(' + ') || '—']]});

  return L;
}

/* ⚠️ A TABELA DE ATINGIMENTO POR ANO SAIU, e não ficou desativada (20/10/2026).
   Ela media `realizado ÷ meta do ano × 100` e listava seis indicadores — e o
   dono da regra trocou a pergunta: o alvo agora é 2031. Código desativado
   existe para voltar (`blocoModalidadeDesativado`, `renderGeralDesativada`);
   este não volta, porque a PREMISSA dele foi revertida, como a leitura do
   Status Gupy de 25/09 foi revertida em 14/10. O que ela mostrava está na
   ponte de cada um dos sete indicadores. */

/* ═══════════════════════════════════════════════ AS APOSTAS × O FUNIL
   ⚠️ O QUE ESTE BLOCO MEDE: de todas as contas que o plano nomeia, quais já
   aparecem com receita no faturamento e quais já têm frente no funil do Jira.
   É a leitura de "a aposta saiu do papel".

   ⚠️ E ELE MOSTRA OS DOIS LADOS DO QUE NÃO CASOU. Aposta sem frente é o alerta;
   frente fora do plano é oportunidade que o plano não previu. Esconder
   qualquer um dos dois daria a impressão de que a lista cobre tudo. */
function peApostas() {
  const fatCli = {}, nnCli = {};
  const A = typeof FAT !== 'undefined' && FAT ? (FAT.clientes || []) : [];
  A.forEach(c => { fatCli[peChCli(c.n)] = c; });
  const NC = (typeof NN !== 'undefined' && NN && NN.carteira) ? NN.carteira : [];
  NC.forEach(c => { nnCli[peChCli(c.c)] = c; });

  /* ⚠️ SEGMENTO NÃO É CLIENTE. "O&G", "Mineração" e "OrionLab" são linhas de
     MERCADO no plano, não contas — no faturamento elas aparecem com o nome da
     empresa (Woodgrove, BLUEYONDER). Marcar essas linhas como "sem frente" seria
     mentir; elas saem separadas, como o que são. */
  const SEGMENTO = ['og', 'mineracao', 'eldlab', 'energia', 'saude',
                    'diffmeta2031'];

  const linhas = (PE.clientes || []).map(c => {
    const k = peChCli(c.nome);
    const seg = SEGMENTO.indexOf(k) >= 0;
    const f = fatCli[k], n = nnCli[k];
    const planoAno = (c.v || [])[peIdx(PE.meta.anoAlvo)];
    return {nome: c.nome, grupo: c.grupo, situacao: c.situacao, seg: seg,
            plano2031: planoAno,
            fat: f ? f.o : null, fatNome: f ? f.n : null,
            nn: n ? n.v / 1e6 : null, nnNome: n ? n.c : null,
            nnAtivas: n ? n.ativas : null};
  });
  const noPlano = {};
  linhas.forEach(l => { noPlano[peChCli(l.nome)] = true; });
  const foraDoPlano = NC.filter(c => !noPlano[peChCli(c.c)] && c.ativas > 0)
    .map(c => ({nome: c.c, v: c.v / 1e6, ativas: c.ativas}))
    .sort((a, b) => b.v - a.v);
  return {linhas: linhas, foraDoPlano: foraDoPlano};
}

/* ═══════════════════════════════════════════════ A SÉRIE DO ANO VIGENTE */
function peMensal() {
  const m = (PEH && PEH.mensal) || [];
  return m.filter(x => x.ytd != null || x.outlook != null);
}

/* ⚠️ A ESTIMATIVA DE FECHAMENTO, E POR QUE ELA É A LEITURA MAIS FRACA DA TELA.
   A melhor previsão de fechamento do exercício JÁ ESTÁ na planilha: é o outlook
   premissado, que é exatamente o que a área projeta para o ano. O cálculo pelo
   ritmo só existe como conferência — e com três pontos de base ele é frágil.

   ⚠️ E O "RITMO" AQUI NÃO É RECEITA DO MÊS. O YtD é o contratado ACUMULADO e
   pode CAIR quando uma linha é reavaliada (de ago para set/2026 ele caiu de
   X para X). A diferença entre dois pontos é movimento de carteira,
   não faturamento do período — por isso a estimativa sai rotulada e com a
   ressalva na própria tela.

   ⚠️ DIAS CORRIDOS, não úteis: os pontos são datados pela modificação da
   planilha no SharePoint, que não respeita calendário de expediente. Dizer
   "dias úteis" exigiria um calendário de feriados que este projeto não tem. */
function peProjecao() {
  const m = peMensal();
  if (m.length < 2) return null;
  const a = m[0], b = m[m.length - 1];
  const d0 = new Date(a.data + 'T00:00:00'), d1 = new Date(b.data + 'T00:00:00');
  const dias = Math.round((d1 - d0) / 86400000);
  if (dias <= 0 || a.ytd == null || b.ytd == null) return null;
  const porDia = (b.ytd - a.ytd) / dias;
  const fim = new Date((PEH.meta.ano) + '-12-31T00:00:00');
  const restam = Math.round((fim - d1) / 86400000);
  return {de: a.data, ate: b.data, dias: dias, porDia: porDia, restam: restam,
          base: b.ytd, estimativa: b.ytd + porDia * restam, pontos: m.length};
}

/* ═══════════════════════════════════════════════ ESTADO
   ⚠️ A BARRA DE FILTROS (período · área · responsável) SAIU DA TELA em
   20/10/2026, junto com a troca do alvo para 2031. Cada um tinha deixado de
   fazer sentido por um motivo próprio, e nenhum deles é estilo:

   · PERÍODO — com o alvo em 2031 não há mais um ano a escolher. O "hoje" sai do
     exercício que a planilha de faturamento carrega (`FAT_ANO_META`), e o alvo
     é sempre `PE.meta.anoAlvo`.
   · ÁREA — são sete indicadores numa tela. Filtrar sete cartões esconde mais do
     que revela, e a área continua escrita em cada um deles.
   · RESPONSÁVEL — todos valem "a definir", porque nenhuma das duas fontes traz
     responsável por indicador. Um seletor de um valor só é um controle que
     promete recorte e não entrega nenhum.

   Devolver qualquer um é refazer a `div.pe-filtros` e as linhas do listener —
   e é por isso que `area` e `resp` continuam no estado, inertes, como
   `est.sit` e `est.rec` da rampa desde 08/10. Guardar o estado de um controle
   que sai da tela é o que transforma "tirar da tela" numa decisão reversível. */
const peEst = {sub: 'apres', area: null, resp: null};
