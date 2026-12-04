/* ═══════════════════════════════════════════════════════════════════════════
   Relatório de Vagas R&S · Manaus — o .pptx que o DRH manda para a gerência

   Nasceu do e-mail que a Samuel escreve à mão toda semana ("[Relatório] _ Status
   Vagas R&S MAN"), que o Fábio mandou em 08/10/2026 pedindo "algo similar ao
   report ppt que temos do dashboard geral". O conteúdo é o mesmo; o que muda é
   que aqui ele é GERADO da planilha de rampa, então não envelhece e não depende
   de ninguém recontar linha por linha.

   ⚠️ A FONTE É O MESMO `dados/rampa_dados.json` DO PAINEL. Se o número aqui e o
   número da subaba Vagas divergirem, um dos dois está errado — e é esse o ponto
   de o report não ser escrito à mão.

   ⚠️ O QUE A BASE NÃO TEM, O REPORT NÃO INVENTA. O e-mail da Samuel traz duas
   coisas que a planilha não carrega:
     · o "Indicador de Mulheres" (contratadas/desligadas) — não há gênero na
       rampa, e deduzi-lo do nome seria chute;
     · as observações livres por vaga ("Mini cv em avaliação pelo cliente").
   A primeira fica de fora. A segunda tem um substituto honesto: a ETAPA em que
   o candidato mais avançado parou, que é coluna da planilha.

   Uso:  node drh/report_rs.js          (grava o .pptx e o drh/rs_nome.txt)
         DRH_RS_SAIDA=... node ...      (desvia a saída; ensaio com o arquivo
                                         aberto no PowerPoint dá EBUSY)
   ═══════════════════════════════════════════════════════════════════════════ */
const pptxgen = require('pptxgenjs');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const BASE = JSON.parse(fs.readFileSync(path.join(RAIZ, 'dados', 'rampa_dados.json'), 'utf8'));
/* ⚠️ VAGA "CANCELADA" NA GUPY SAI DA BASE, como no painel (Fábio, 14/10/2026).
   O corte tem de ser o MESMO nos dois: a fonte é o mesmo `rampa_dados.json`, e
   é desse acordo que vem a única garantia de que o .pptx e a subaba Vagas não
   divergem. Um filtro a mais de um lado só seria exatamente a divergência que o
   report existe para evitar. */
const VAGAS = BASE.vagas.vagas.filter(v => !/cancel/i.test(String(v.gupy || '')));
const META = BASE.vagas.meta;

/* ── paleta e medidas: as mesmas do ppt/deck.js, de propósito ───────────────
   Os dois relatórios circulam na mesma diretoria. Dois azuis parecidos e dois
   laranjas quase iguais fazem parecer que um dos dois está errado. */
const OR = 'F7941D', OR_DARK = 'B96A08';
const INK = '1A1A1A', INK2 = '555555', INK3 = '888888', INK4 = '9A9A9A';
const LINE = 'E8E8E8', SOFT = 'FAFAFA', TINT = 'FFF8F0';
const BLUE = '1565C0', GREEN = '2E7D32', RED = 'BF360C', ROXO = '8E6BB5';
const FONT = 'Poppins';
const W = 13.333, M = 0.42, CW = W - 2 * M;

const HOJE = new Date();
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dbr = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—';
const mesRot = k => k ? MESES[+k.slice(5, 7) - 1] + '/' + k.slice(2, 4) : '—';
const MES_HOJE = HOJE.getFullYear() + '-' + String(HOJE.getMonth() + 1).padStart(2, '0');
const DATA_ARQ = HOJE.getFullYear() + String(HOJE.getMonth() + 1).padStart(2, '0') +
  String(HOJE.getDate()).padStart(2, '0');

/* ── recortes ──────────────────────────────────────────────────────────────
   "Em processo" é a mesma definição do painel (Em andamento + Antecipada), que
   por sua vez é a definição do Fábio de 25/09/2026: a cor da coluna Rampa. Não
   se recalcula nada aqui — o gerador já classificou. */
const EM_PROCESSO = VAGAS.filter(v => v.sit === 'Em andamento' || v.sit === 'Antecipada');
const FECHADAS = VAGAS.filter(v => v.sit === 'Fechada' && v.fechouEm);
/* "fechadas no período" = o mês corrente. O e-mail da Samuel lista as do ciclo;
   o mês vigente é o recorte que não precisa de ninguém escolher uma data. */
const FECHOU_NO_MES = FECHADAS.filter(v => (v.fechouEm || '').slice(0, 7) === MES_HOJE);

const fam = m => /bolsista/i.test(m || '') ? 'bol'
  : /estag|está/i.test(m || '') ? 'est' : 'clt';
const FAM_ROT = { clt: 'CLT', est: 'Estágio', bol: 'Bolsista' };

const semAcento = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ⚠️ A ORDEM E AS CORES DO FUNIL MORAM AQUI, não dentro de cada slide: elas
   aparecem no panorama (faixas) e nos cartões de cada modalidade, e duas listas
   fariam o mesmo "Prováveis Fechamentos" sair verde num slide e cinza no outro.
   Valor que o DRH inventar e não estiver na ordem entra no FIM, nunca some. */
const ORDEM_FUNIL = ['Em Etapa Inicial', 'Em Processo', 'Prováveis Fechamentos'];
const FUNIL_DESTAQUE = 'Prováveis Fechamentos';
const COR_FUNIL = {
  'Em Etapa Inicial': '9AA6B2',
  'Em Processo': OR,
  'Prováveis Fechamentos': GREEN,
};

/* ⚠️ AS QUATRO ETAPAS DO E-MAIL NÃO SÃO COLUNA DA PLANILHA — são o agrupamento
   que o próprio DRH usa no relatório dele (Etapa Cliente · Etapa RH · Etapa
   Técnica · Triagem). O que a rampa traz é a etapa fina, uma das ~21 de
   `meta.etapas`. O mapa abaixo reproduz o agrupamento DELES; o que não casar
   não é empurrado para a caixa mais próxima: vai para "Outras", e o relatório
   do gerador imprime quais foram, para a lista crescer quando o DRH criar etapa
   nova em vez de ela sumir calada (regra 4). */
const GRUPO_ETAPA = [
  { g: 'Triagem', termos: ['análise de currículo', 'analise de curriculo'] },
  { g: 'Etapa Técnica', termos: ['entrevista técnica', 'desafio técnico'] },
  { g: 'Etapa RH', termos: ['entrevista rh'] },
  { g: 'Etapa Cliente', termos: ['entrevista com o cliente', 'análise prévia do cliente',
    'preparação para entrevista', 'validação de budget com o cliente'] },
];
const ORDEM_GRUPO = ['Triagem', 'Etapa RH', 'Etapa Técnica', 'Etapa Cliente', 'Outras'];
const FORA_DO_MAPA = {};
function grupoEtapa(etapa) {
  if (!etapa) return null;
  const k = semAcento(etapa);
  for (const r of GRUPO_ETAPA) {
    if (r.termos.some(t => k.indexOf(semAcento(t)) >= 0)) return r.g;
  }
  FORA_DO_MAPA[etapa] = (FORA_DO_MAPA[etapa] || 0) + 1;
  return 'Outras';
}

/* a etapa da VAGA é a do candidato vivo mais avançado — é o que o DRH responde
   quando perguntam "onde está essa vaga". `ordem` é a posição na lista oficial
   de etapas, gravada pelo gerador; sem candidato vivo a vaga não tem etapa, e
   isso aparece como "sem candidato" em vez de virar Triagem por omissão. */
const VIVO = c => c.desfecho === 'Ativo' || c.desfecho === 'On hold' || c.desfecho === 'Aceito';
function etapaDaVaga(v) {
  const vivos = (v.cands || []).filter(VIVO).filter(c => c.etapa);
  if (!vivos.length) return null;
  return vivos.reduce((a, b) => ((b.ordem || 0) > (a.ordem || 0) ? b : a)).etapa;
}
function candsDaVaga(v) {
  const vivos = (v.cands || []).filter(VIVO);
  return {
    ext: vivos.filter(c => semAcento(c.fonte) === 'externo').length,
    int: vivos.filter(c => semAcento(c.fonte) === 'interno').length,
  };
}

/* ═══ INDICADOR DE MULHERES ═════════════════════════════════════════════════
   ⚠️ ESTIMADO PELO PRIMEIRO NOME, por decisão do Fábio (08/10/2026) — e o
   slide diz isso em voz alta. A planilha de rampa **não traz gênero**; o que
   existe é o nome do candidato contratado. Até esta data o relatório preferia
   não dar o número a dar um número deduzido; ele pediu o contrário, e a saída
   honesta é dar o número **com a régua à vista**: o slide imprime o método, o
   gerador lista nome a nome como classificou, e há um mapa de correção para o
   DRH acertar o que a régua errar.

   A régua, nesta ordem:
     1. `GENERO_CORRIGIDO` — o que o DRH disser, vale.
     2. nome masculino terminado em -a (Jonatha, Luca…) → masculino.
     3. nome feminino que NÃO termina em -a (Helena, Anne, Raquel…) → feminino.
     4. termina em -a → feminino.
     5. o resto → masculino.
   ⚠️ A regra 3 é uma LISTA, não um sufixo. "Termina em -e é feminino" quebra em
   Geovane, Heitor, Henrique; e "-l é masculino" quebra em Raquel e Abigail.

   ⚠️ DESLIGADAS FICA EM BRANCO, de propósito: a rampa é de contratação e não
   sabe quem saiu. O slide imprime uma linha para preencher à mão, em vez de um
   zero que se leria como "ninguém saiu". */
const GENERO_CORRIGIDO = {
  /* nome normalizado (sem acento, minúsculo) → 'f' ou 'm'. Entrada aqui existe
     enquanto a régua erra aquele nome; quando ela acertar, a entrada sai. */
};
const M_TERMINA_EM_A = new Set(['jonatha', 'jonata', 'jhonata',
  'luca', 'lucca', 'nicola', 'noa', 'sacha', 'juca', 'elia', 'joshua',
  'josua', 'barnaba', 'akira', 'yuta']);
const F_NAO_TERMINA_EM_A = new Set([
  'abigail', 'adriane', 'alice', 'aline', 'anne', 'helena',
  'carmen', 'caroline', 'cristiane', 'daiane', 'daniele', 'danielle', 'denise',
  'elaine', 'eliane', 'elisabeth', 'elizabeth', 'ester', 'esther',
  'evelyn', 'francine', 'gisele', 'giselle', 'hellen', 'helen', 'ingrid',
  'isabel', 'isabele', 'isabelle', 'ivone', 'jaqueline', 'jacqueline',
  'davi', 'josiane', 'karen', 'karin', 'leticia',
  'liz', 'luane', 'luciane', 'madalena', 'maite', 'michele',
  'michelle', 'lara', 'nathalie', 'nicole', 'rachel', 'raquel',
  'rosane', 'simone', 'solange', 'stephany', 'suzy',
  'tais', 'thais', 'viviane', 'yasmin', 'iris', 'ruth', 'noemi',
  'miriam', 'mirian', 'jussara', 'sueli', 'cleide',
  'rayane', 'juliane', 'emanuelle', 'emanuele',
  'gabrielle', 'isadora', 'kimberly', 'shirley', 'wendy',
]);
const GENERO_DET = {};        // nome → 'f' | 'm', para o relatório do gerador
function generoPeloNome(nome) {
  const p = semAcento(String(nome || '').trim().split(/\s+/)[0] || '');
  if (!p) return null;
  let g;
  if (GENERO_CORRIGIDO[p]) g = GENERO_CORRIGIDO[p];
  else if (M_TERMINA_EM_A.has(p)) g = 'm';
  else if (F_NAO_TERMINA_EM_A.has(p)) g = 'f';
  else if (/a$/.test(p)) g = 'f';
  else g = 'm';
  GENERO_DET[p] = g;
  return g;
}
/* o contratado de uma vaga é o candidato com desfecho IN */
const contratadoDe = v => (v.cands || []).find(c => c.desfecho === 'IN');

/* as contratadas do mês, pela régua acima. Calculado uma vez: o número aparece
   em dois slides e não pode sair diferente num deles. */
const MULHERES = FECHOU_NO_MES.filter(v => {
  const c = contratadoDe(v);
  return c && generoPeloNome(c.nome) === 'f';
});

/* ── o deck ────────────────────────────────────────────────────────────────── */
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Orion Manaus · DRH';
pres.title = 'Status de Vagas · R&S Manaus · ' + dbr(META.dataBase);
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

/* ⚠️ A PÁGINA DE CONTINUAÇÃO VOLTOU A LEVAR TÍTULO E RÉGUA (Fábio, 14/10/2026:
   "nas próximas, pode manter o template nas quebras de página e repetir o
   título se for o caso"). Isto REVERTE a decisão de 08/10/2026, e a reversão
   faz sentido porque o relatório mudou de forma no meio do caminho:

   · em 08/10 ele era um bloco longo por modalidade, paginado em três ou quatro
     telas seguidas. Empilhado no corpo do e-mail, o título repetido com a régua
     laranja parecia um assunto NOVO começando a cada quebra, e a leitura
     travava — daí a página "muda", que emendava a tabela de onde parou;
   · hoje são cinco seções distintas (capa · planejadas · abertas · prováveis ·
     contratadas) e só uma delas chega a paginar. Uma página sem cabeçalho no
     meio dessa sequência é que fica órfã: o leitor não sabe de que tabela ela é.

   ℹ️ A continuação leva "· continuação" no subtítulo. Repetir o cabeçalho
   idêntico faria a lista parecer recomeçar do zero — e é a mesma informação
   que a página muda dava de graça, só que agora escrita.
   `Y_CONT` passou a ser o mesmo começo da primeira página: com o cabeçalho de
   volta, a tabela não tem mais por onde subir. */
const Y_CONT = 0.98;
function slideBase(titulo, sub, cont) {
  const s = pres.addSlide();
  s.background = { color: 'FFFFFF' };
  s.addText(titulo, { x: M, y: 0.16, w: CW * 0.72, h: 0.6, fontFace: FONT, fontSize: 30,
    color: INK, margin: 0, valign: 'middle' });
  const sub2 = (sub || '') + (cont ? (sub ? ' · ' : '') + 'continuação' : '');
  if (sub2) s.addText(sub2, { x: M + CW * 0.72, y: 0.16, w: CW * 0.28, h: 0.6, fontFace: FONT,
    fontSize: 10.5, color: INK4, align: 'right', margin: 0, valign: 'middle' });
  /* line:{width:0} vira fio preto no PowerPoint — o contorno vai de laranja */
  s.addShape(pres.ShapeType.rect, { x: M, y: 0.8, w: CW, h: 0.028,
    fill: { color: OR }, line: { color: OR, width: 0.5 } });
  return s;
}
function subtitulo(s, txt, y, x, w) {
  s.addText(txt, { x: x == null ? M : x, y, w: w == null ? CW : w, h: 0.28, fontFace: FONT,
    fontSize: 12, bold: true, color: OR_DARK, margin: 0, valign: 'middle', charSpacing: 0.6 });
}
function card(s, o) {
  s.addShape(pres.ShapeType.roundRect, { x: o.x, y: o.y, w: o.w, h: o.h, rectRadius: 0.04,
    fill: { color: o.lead ? TINT : SOFT },
    line: { color: o.lead ? OR : 'EEEEEE', width: o.lead ? 1.25 : 0.75 } });
  s.addText(String(o.v), { x: o.x + 0.14, y: o.y + 0.12, w: o.w - 0.28, h: 0.46,
    fontFace: FONT, fontSize: o.vs || 25, bold: true, color: o.vc || OR, margin: 0, valign: 'top' });
  s.addText(o.l, { x: o.x + 0.14, y: o.y + 0.55, w: o.w - 0.28, h: 0.26, fontFace: FONT,
    fontSize: 9.5, color: INK4, margin: 0, valign: 'top' });
  if (o.x2) s.addText(o.x2, { x: o.x + 0.14, y: o.y + 0.78, w: o.w - 0.28, h: o.h - 0.86,
    fontFace: FONT, fontSize: 8.5, color: INK3, margin: 0, valign: 'top' });
}
function tabela(s, o) {
  const head = o.head.map(h => ({ text: h.t, options: Object.assign({ align: h.a || 'right',
    bold: true, fontSize: 8.5, color: INK3, fill: { color: 'FFFFFF' }, valign: 'middle' },
    h.o || {}) }));
  /* ⚠️ `t` PODE SER UMA LISTA DE TRECHOS, cada um com a sua cor: é como a
     célula da vaga põe o nome em tinta cheia e a requisição em cinza, sem virar
     duas colunas. O pptxgenjs aceita um array de `{text, options}` em `text`, e
     o `String()` de antes o teria transformado em "[object Object]". */
  const rows = o.rows.map(r => r.map((c, i) => {
    const cel = (c && typeof c === 'object' && !Array.isArray(c)) ? c : { t: c };
    const base = { align: o.head[i].a || 'right', fontSize: o.fs || 8.5,
                   color: INK2, valign: 'middle' };
    if (Array.isArray(cel.t)) {
      return { text: cel.t.map(p => ({ text: String(p.t),
                 options: Object.assign({}, base, cel.o || {}, p.o || {}) })),
               options: Object.assign({}, base, cel.o || {}) };
    }
    return { text: String(cel.t), options: Object.assign(base, cel.o || {}) };
  }));
  s.addTable([head, ...rows], { x: o.x, y: o.y, w: o.w, colW: o.colW, fontFace: FONT,
    border: { type: 'solid', color: 'F2F2F2', pt: 0.5 }, rowH: o.rowH || 0.2,
    margin: o.pad || [0.03, 0.06, 0.03, 0.06], autoPage: false });
}
/* uma barra do funil, com o número dentro e a repartição embaixo */
function faixaFunil(s, o) {
  s.addShape(pres.ShapeType.roundRect, { x: o.x, y: o.y, w: o.w, h: o.h, rectRadius: 0.03,
    fill: { color: o.c }, line: { color: o.c, width: 0.5 } });
  s.addText(String(o.n), { x: o.x, y: o.y, w: o.w, h: o.h, fontFace: FONT, fontSize: 17,
    bold: true, color: 'FFFFFF', align: 'center', margin: 0, valign: 'middle' });
  s.addText(o.r, { x: o.x, y: o.y + o.h + 0.04, w: o.w, h: 0.22, fontFace: FONT, fontSize: 9,
    bold: true, color: INK2, align: 'center', margin: 0, valign: 'top' });
  if (o.d) s.addText(o.d, { x: o.x, y: o.y + o.h + 0.24, w: o.w, h: 0.22, fontFace: FONT,
    fontSize: 8, color: INK4, align: 'center', margin: 0, valign: 'top' });
}
/* ⚠️ O RODAPÉ SEGUE A TABELA, não o pé do slide (Fábio, 08/10/2026). Preso em
   y=X, a última página de um bloco paginado ficava com um retângulo branco
   de três polegadas entre a última linha e a nota — e o slide parecia quebrado.
   O teto continua existindo: numa página cheia ele encosta no pé. */
const rodape = (s, txt, y) => s.addText(txt, { x: M, y: Math.min(y == null ? 7.02 : y, 7.02),
  w: CW, h: 0.26, fontFace: FONT, fontSize: 8, color: INK4, margin: 0, valign: 'middle' });
/* ⚠️ A ALTURA DA LINHA SAIU DE MEDIR O RENDER, não de somar os parâmetros. Com
   `rowH: 0.2` e `margin: [0.03, …]` a conta "rowH + padding" dá X" e erra:
   exportando o slide e medindo, 19 linhas ocupam X" — X" cada, o próprio
   `rowH`. O padding cabe dentro dele. Chutar X fazia sobrar meia polegada de
   branco no pé de toda página cheia. */
const alturaTabela = (nLinhas, rowH) => (nLinhas + 1) * (rowH || 0.2);

/* ⚠️ A PRIMEIRA PÁGINA VAI CHEIA, e o que sobra desce (Fábio, 08/10/2026).
   Chegou a ser equilibrada — 23 contratações em 12 + 11 — pelo argumento de que
   uma segunda página de cinco linhas parece erro. Deixou de valer quando a
   continuação perdeu título e régua: emendada à anterior, o branco do meio da
   primeira página vira um buraco DENTRO da tabela, que é pior. Enchendo, o
   branco vai para o fim do bloco, onde se lê como espaço entre assuntos.
   `cap1` é menor que `capN` porque a primeira leva cartões no topo e a de
   continuação começa perto da borda. */
function fatias(total, cap1, capN) {
  const out = [Math.min(total, cap1)];
  let falta = total - out[0];
  while (falta > 0) { const t = Math.min(capN, falta); out.push(t); falta -= t; }
  return out;
}

const conta = (lista, f) => {
  const c = {};
  lista.forEach(v => { const k = f(v); if (k != null) c[k] = (c[k] || 0) + 1; });
  return c;
};
const ordDesc = c => Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b, 'pt-BR'));

/* ═══════════════════════════════════════════════════════════════════════════
   RAMPA EM ANDAMENTO DE PROJETOS — os três passos do painel, em slides
   ═══════════════════════════════════════════════════════════════════════════
   ⚠️ AS DEFINIÇÕES SÃO AS DA SUBABA VAGAS, repetidas aqui porque o .pptx é
   outro processo (node lendo o JSON) e não tem como chamar o `rampa.js`. É a
   duplicação que o projeto aceita — e por isso ela vem com o teste: se o número
   de um passo aqui divergir do botão correspondente no painel, um dos dois está
   errado, e é esse o motivo de o report não ser escrito à mão.

       98 planejadas = 72 em processo + 25 contratadas + 1 encerrada
*/
const chaveProj = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();
const chaveCliProj = v => String(v.cli || '').trim() + '|' + chaveProj(v.proj);
const E_PROC = v => v.sit === 'Em andamento' || v.sit === 'Antecipada';
const PROJS = new Set(VAGAS.filter(v => E_PROC(v) && String(v.cli || '').trim())
  .map(chaveCliProj));
const NO_ESCOPO = VAGAS.filter(v => PROJS.has(chaveCliProj(v)));

const P_PLAN = NO_ESCOPO.filter(v => v.plan);
const P_ABERTAS = NO_ESCOPO.filter(v => E_PROC(v) && String(v.cli || '').trim());
const P_CONTR = NO_ESCOPO.filter(v => v.plan && v.sit === 'Fechada' && v.fechouEm);

const PASSOS = [
  {k: 'plan', rot: 'Vagas planejadas', sub: 'das que estão em processo',
   cor: BLUE, lista: P_PLAN, mes: v => (v.plan || '').slice(0, 7)},
  {k: 'abertas', rot: 'Vagas abertas', sub: 'em processo',
   cor: OR, lista: P_ABERTAS, mes: v => (v.mesOut || '').slice(0, 7)},
  {k: 'contr', rot: 'Contratadas', sub: 'das que estão em processo',
   cor: GREEN, lista: P_CONTR, mes: v => (v.fechouEm || '').slice(0, 7)},
];

/* ⚠️ AS SETAS SÃO DESENHADAS COM FORMAS, nunca uma captura da tela. É a regra
   do deck: figura no slide não carrega número, porque print congela e passa a
   contradizer o painel na semana seguinte. `chevron` é tipo nativo do
   pptxgenjs, então o bico e o encaixe saem de graça. */
function setas(s, y, sel) {
  const h = 0.92, gap = 0.06;
  const w = (CW - gap * 2) / 3;
  PASSOS.forEach((p, i) => {
    const on = p.k === sel;
    const x = M + i * (w + gap);
    /* o primeiro é um retângulo: o encaixe à esquerda faria a fila parecer
       começar no meio de um caminho */
    s.addShape(i ? pres.ShapeType.chevron : pres.ShapeType.homePlate, {
      x: x, y: y, w: w, h: h,
      fill: { color: on ? p.cor : 'FFFFFF' },
      line: { color: on ? p.cor : LINE, width: on ? 1 : 0.75 },
    });
    /* ⚠️ AS DUAS SETAS DA DIREITA LEVAM O TEXTO MAIS PARA DENTRO. O bico de
       encaixe do `chevron` morde ~X" da borda esquerda, e com o mesmo recuo
       da primeira o título começava em cima da diagonal — foi o que o Fábio
       corrigiu à mão no .pptx. A primeira é um `homePlate` (sem encaixe), então
       ela mantém o recuo curto; mexer na largura da seta exige medir de novo. */
    const xt = x + (i ? 0.62 : 0.24);
    const wt = w - (i ? 0.95 : 0.55);
    s.addText(p.rot, { x: xt, y: y + 0.10, w: wt, h: 0.24, fontFace: FONT, fontSize: 11,
      bold: true, color: on ? 'FFFFFF' : INK, margin: 0, valign: 'middle' });
    s.addText(p.sub, { x: xt, y: y + 0.32, w: wt, h: 0.2, fontFace: FONT, fontSize: 8,
      color: on ? 'FFFFFF' : INK4, margin: 0, valign: 'middle' });
    s.addText(String(p.lista.length), { x: xt, y: y + 0.50, w: wt, h: 0.38, fontFace: FONT,
      fontSize: 22, bold: true, color: on ? 'FFFFFF' : p.cor, margin: 0, valign: 'middle' });
  });
  return y + h;
}

/* a faixa de números da seção: CLT (modalidade) + as seis senioridades + outras.
   ⚠️ O PRIMEIRO CARTÃO É DE OUTRA DIMENSÃO — "CLT" é a coluna de modalidade e
   os seis seguintes são senioridade; somar os oito daria conta sem significado.
   É o mesmo desenho do painel, com o traço separando o primeiro. */
const SENS = [['Sênior', 'senior'], ['Consultor', 'consultor'], ['Pleno', 'pleno'],
              ['Júnior', 'junior'], ['Estagiário', 'estagiario'], ['Bolsista', 'bolsista']];
const chaveSen = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s+/g, '').trim();
function minis(s, y, lista) {
  const nClt = lista.filter(v => /^clt/i.test(String(v.mod || '').trim())).length;
  const porSen = SENS.map(([rot, k]) =>
    [rot, lista.filter(v => chaveSen(v.sen) === k).length]);
  const outras = lista.length - porSen.reduce((a, x) => a + x[1], 0);
  const itens = [['CLT', nClt, true]].concat(porSen, [['Outras', outras, false, true]]);
  const gap = 0.1, h = 0.62;
  const w = (CW - gap * (itens.length - 1)) / itens.length;
  itens.forEach((it, i) => {
    const x = M + i * (w + gap);
    s.addShape(pres.ShapeType.roundRect, { x: x, y: y, w: w, h: h, rectRadius: 0.03,
      fill: { color: it[2] ? TINT : 'FFFFFF' },
      line: { color: it[2] ? OR : LINE, width: it[2] ? 1 : 0.75 } });
    s.addText(String(it[1]), { x: x, y: y + 0.06, w: w, h: 0.3, fontFace: FONT, fontSize: 15,
      bold: true, color: it[3] ? INK4 : INK, align: 'center', margin: 0, valign: 'middle' });
    s.addText(it[0].toUpperCase(), { x: x, y: y + 0.36, w: w, h: 0.2, fontFace: FONT,
      fontSize: 7, bold: true, color: INK4, align: 'center', margin: 0, valign: 'middle',
      charSpacing: 0.6 });
  });
  return y + h;
}

/* a tabela cliente × mês de um passo. `plano` liga a coluna "(planejado)" e a
   flag ▲ Fechadas, que só existem em "Vagas abertas" — é lá que a comparação
   com o orçamento é a pergunta. */
function tabelaMesRS(s, y, p, opc) {
  opc = opc || {};
  const L = p.lista;
  const meses = [...new Set(L.map(p.mes).filter(Boolean))].sort();
  const clis = [...new Set(L.map(v => String(v.cli || '').trim()).filter(Boolean))];
  const tot = c => L.filter(v => v.cli === c).length;
  clis.sort((a, b) => tot(b) - tot(a) || a.localeCompare(b, 'pt-BR'));
  const planDe = c => P_PLAN.filter(v => v.cli === c).length;
  const cel = n => n || '—';
  const head = [{ t: opc.plano ? 'Cliente (planejado)' : 'Cliente', a: 'left' }]
    .concat(meses.map(m => ({ t: mesRot(m) })), [{ t: 'Total' }]);
  /* ⚠️ O DELTA (▲) SAIU DA TABELA (Fábio, 14/10/2026). No painel ele responde
     "quanto do plano já saiu do aberto" com a legenda ao lado e o tooltip da
     subtração; num slide lido empilhado no corpo de um e-mail, um triângulo
     verde sem legenda é um código que ninguém decifra. A comparação com o plano
     continua à vista: o `(planejado)` fica na coluna do cliente, e a conta
     inteira está no rodapé da página. */
  const rows = clis.map(c => {
    const daqui = L.filter(v => v.cli === c);
    return [{ t: c + (opc.plano ? '  (' + planDe(c) + ')' : ''),
              o: { align: 'left', color: INK, bold: true } }]
      .concat(meses.map(m => ({ t: cel(daqui.filter(v => p.mes(v) === m).length) })),
              [{ t: String(daqui.length), o: { bold: true, color: INK } }]);
  });
  const somaMes = meses.map(m => L.filter(v => p.mes(v) === m).length);
  rows.push([{ t: 'Total', o: { align: 'left', bold: true, color: INK } }]
    .concat(somaMes.map(n => ({ t: cel(n), o: { bold: true, color: INK } })),
            [{ t: String(L.length), o: { bold: true, color: INK } }]));
  const wCli = 3.0;
  const wn = (CW - wCli) / (meses.length + 1);
  tabela(s, { x: M, y: y, w: CW, colW: [wCli].concat(meses.map(() => wn), [wn]),
              head: head, rows: rows, rowH: 0.26, fs: 10 });
  return y + alturaTabela(rows.length, 0.26);
}

/* ═══ SLIDE 1 · panorama ═══════════════════════════════════════════════════ */
function slidePanorama() {
  const s = slideBase('Status de Vagas · R&S Manaus',
    'Base: planilha de rampa de ' + dbr(META.dataBase) + '\nEmitido em ' +
    dbr(HOJE.toISOString().slice(0, 10)));

  const porFam = conta(EM_PROCESSO, v => fam(v.mod));
  const abertas = EM_PROCESSO.filter(v => !v.ante).length;
  const ante = EM_PROCESSO.filter(v => v.ante).length;
  const cw = (CW - 4 * 0.16) / 5;
  const cards = [
    { v: EM_PROCESSO.length, l: 'Vagas em processo', x2: abertas + ' abertas · ' + ante + ' antecipações', lead: true },
    { v: porFam.clt || 0, l: 'CLT', vc: INK, x2: 'posições efetivas' },
    { v: porFam.est || 0, l: 'Estágio', vc: BLUE, x2: 'regular e temporário' },
    { v: porFam.bol || 0, l: 'Bolsista', vc: ROXO, x2: 'pesquisa e inovação' },
    { v: FECHOU_NO_MES.length, l: 'Fechadas em ' + mesRot(MES_HOJE), vc: GREEN,
      x2: FECHADAS.length + ' no ano' },
  ];
  cards.forEach((c, i) => card(s, Object.assign({ x: M + i * (cw + 0.16), y: 1.0, w: cw, h: 1.18 }, c)));

  /* o funil da coluna C, nas etapas que o DRH usa. ⚠️ ELE É DO TOTAL, uma
     faixa por etapa, com a repartição por modalidade embaixo. Em 08/10/2026 ele
     chegou a virar três painéis, um por modalidade — o Fábio mandou voltar: o
     funil por modalidade é assunto do slide de cada uma (ver `slidesEmProcesso`),
     e aqui o que se quer é o panorama. */
  subtitulo(s, 'FUNIL — ONDE ESTÃO AS ' + EM_PROCESSO.length + ' VAGAS EM PROCESSO', 2.42);
  const fu = conta(EM_PROCESSO, v => v.funil || 'Sem etapa no funil');
  const faixas = ORDEM_FUNIL.filter(k => fu[k] != null)
    .concat(Object.keys(fu).filter(k => ORDEM_FUNIL.indexOf(k) < 0));
  const fw = (CW - (faixas.length - 1) * 0.18) / faixas.length;
  faixas.forEach((k, i) => {
    const l = EM_PROCESSO.filter(v => (v.funil || 'Sem etapa no funil') === k);
    const pf = conta(l, v => fam(v.mod));
    faixaFunil(s, { x: M + i * (fw + 0.18), y: 2.78, w: fw, h: 0.62, c: COR_FUNIL[k] || INK3,
      n: fu[k], r: k,
      d: ['clt', 'est', 'bol'].filter(f => pf[f]).map(f => FAM_ROT[f] + ' ' + pf[f]).join(' · ') });
  });

  /* parceiro × etapa — a tabela do e-mail */
  const yTab = 3.96;
  subtitulo(s, 'EM QUE ETAPA ESTÁ CADA VAGA, POR PARCEIRO', yTab);
  const clis = ordDesc(conta(EM_PROCESSO, v => v.cli)).filter(Boolean);
  const gruposUsados = ORDEM_GRUPO.filter(g =>
    EM_PROCESSO.some(v => grupoEtapa(etapaDaVaga(v)) === g));
  const colsEt = gruposUsados.concat(['Sem candidato']);
  const head = [{ t: 'Parceiro', a: 'left' }]
    .concat(colsEt.map(g => ({ t: g }))).concat([{ t: 'Total', o: { color: INK } }]);
  const linha = cli => {
    const l = EM_PROCESSO.filter(v => v.cli === cli);
    const cel = g => l.filter(v => {
      const e = etapaDaVaga(v);
      return g === 'Sem candidato' ? !e : grupoEtapa(e) === g;
    }).length;
    return [{ t: cli, o: { align: 'left', color: INK } }]
      .concat(colsEt.map(g => ({ t: cel(g) || '—' })))
      .concat([{ t: l.length, o: { bold: true, color: INK } }]);
  };
  const rows = clis.map(linha);
  const totCol = g => EM_PROCESSO.filter(v => {
    const e = etapaDaVaga(v);
    return g === 'Sem candidato' ? !e : grupoEtapa(e) === g;
  }).length;
  rows.push([{ t: 'Total', o: { align: 'left', bold: true, color: INK, fill: { color: SOFT } } }]
    .concat(colsEt.map(g => ({ t: totCol(g) || '—', o: { bold: true, color: INK, fill: { color: SOFT } } })))
    .concat([{ t: EM_PROCESSO.length, o: { bold: true, color: OR_DARK, fill: { color: SOFT } } }]));
  const cEt = (CW - 2.6 - 0.8) / colsEt.length;
  tabela(s, { x: M, y: yTab + 0.34, w: CW, head: head, rows: rows, rowH: 0.21,
    colW: [2.6].concat(colsEt.map(() => cEt)).concat([0.8]) });

  rodape(s, 'Vaga em processo = coluna Rampa em branco na planilha (definição do DRH, 25/09/2026). ' +
    'A etapa da vaga é a do candidato ativo mais avançado; vaga sem candidato ativo aparece em coluna própria.');
}

/* ═══ SLIDE 2 · o que fechou ═══════════════════════════════════════════════
   ⚠️ PAGINADA, e os limites não são estéticos: na primeira página a tabela só
   começa em y=X (abaixo dos cartões) e o pé do slide é X — cabem 18
   linhas; nas demais, começando em X, cabem 24. Com um número só, as últimas
   linhas saíam POR CIMA do rodapé, e o pptxgenjs desenha fora do slide sem
   erro nenhum. As páginas são equilibradas por `fatias()`. */
function slideFechadas() {
  if (!FECHOU_NO_MES.length) {
    const s = slideBase('Vagas fechadas em ' + mesRot(MES_HOJE), '0 posições');
    s.addText('Nenhuma vaga fechada no mês corrente até ' + dbr(META.dataBase) + '.',
      { x: M, y: 1.1, w: CW, h: 0.4, fontFace: FONT, fontSize: 12, color: INK3, margin: 0 });
    return;
  }
  const porFam = conta(FECHOU_NO_MES, v => fam(v.mod));
  const porMot = conta(FECHOU_NO_MES, v => v.motivo || 'Sem motivo registrado');
  const ord = FECHOU_NO_MES.slice().sort((a, b) =>
    (a.cli || '').localeCompare(b.cli || '', 'pt-BR') ||
    (a.vaga || '').localeCompare(b.vaga || '', 'pt-BR'));
  /* 20 na primeira (tabela em y=X, abaixo dos cartões) e 30 nas seguintes
     (y=X, sem título): são as linhas que cabem até o pé do slide a X"
     por linha, com a última guardando espaço para o rodapé. Passar disso o
     pptxgenjs desenha FORA do slide, sem reclamar. */
  const quanto = fatias(ord.length, 20, 30);
  const paginas = quanto.length;
  let ini = 0;
  for (let p = 0; p < paginas; p++) {
    const cont = p > 0;
    const s = slideBase('Vagas fechadas em ' + mesRot(MES_HOJE),
      FECHOU_NO_MES.length + ' posições', cont);
    let y = Y_CONT;
    /* os cartões só na primeira página: repetidos, dariam a impressão de que
       cada página tem o seu total */
    if (!cont) {
      const cw = (CW - 3 * 0.16) / 4;
      const cards = [
        { v: FECHOU_NO_MES.length, l: 'Fechadas no mês', lead: true,
          x2: ['clt', 'est', 'bol'].filter(f => porFam[f])
            .map(f => FAM_ROT[f] + ' ' + porFam[f]).join(' · ') },
      ].concat(ordDesc(porMot).slice(0, 3).map(k => ({ v: porMot[k], l: k, vc: INK })));
      cards.forEach((c, i) => card(s, Object.assign(
        { x: M + i * (cw + 0.16), y: 1.0, w: cw, h: 1.04 }, c)));
      subtitulo(s, 'POSIÇÃO A POSIÇÃO', 2.3);
      y = 2.64;
    }
    const fatia = ord.slice(ini, ini + quanto[p]);
    ini += quanto[p];
    const rows = fatia.map(v => [
      { t: v.cli || '—', o: { align: 'left', color: INK } },
      { t: v.req || '—', o: { align: 'left' } },
      { t: v.vaga || '—', o: { align: 'left' } },
      { t: v.sen || '—' },
      { t: v.mod || '—' },
      { t: v.motivo || '—' },
      { t: v.recFechou || v.resp || '—' },
      { t: dbr(v.fechouEm) },
    ]);
    tabela(s, { x: M, y: y, w: CW, rowH: 0.2, fs: 8,
      head: [{ t: 'Parceiro', a: 'left' }, { t: 'Requisição', a: 'left' }, { t: 'Vaga', a: 'left' },
        { t: 'Senioridade' }, { t: 'Modalidade' }, { t: 'Motivo' }, { t: 'Recrutadora' }, { t: 'IN' }],
      colW: [1.2, 1.35, 4.05, 1.0, 1.35, 1.5, 1.15, 0.89],
      rows: rows });
    /* ⚠️ O RODAPÉ SÓ NA ÚLTIMA PÁGINA DO BLOCO. Repetido, ele vira uma linha de
       miudinho no meio da tabela quando os slides são lidos empilhados no
       e-mail — e a nota deixa de se ler como fecho do assunto. */
    if (p === paginas - 1) {
      rodape(s, 'Mês de referência: ' + mesRot(MES_HOJE) +
        '. A data do IN é a que a planilha registra para o candidato contratado; ' +
        '"—" em Recrutadora é vaga sem crédito preenchido.',
        y + alturaTabela(rows.length, 0.2) + 0.16);
    }
  }
}

/* ═══ SLIDES 3+ · as vagas em processo, por modalidade ═════════════════════ */
function slidesEmProcesso() {
  ['clt', 'est', 'bol'].forEach(f => {
    const lista = EM_PROCESSO.filter(v => fam(v.mod) === f);
    if (!lista.length) return;
    /* ⚠️ A TABELA É PAGINADA À MÃO. `autoPage` do pptxgenjs reflui a tabela num
       slide novo sem cabeçalho nem título — e com 42 CLTs isso acontece.
       ⚠️ E A PRIMEIRA PÁGINA CABE MENOS LINHAS: ela leva os cartões de funil no
       topo (Fábio, 08/10/2026), que comem X". Com o mesmo limite das demais, as
       últimas linhas saíam POR CIMA do rodapé — e o pptxgenjs desenha fora do
       slide sem reclamar. */
    const ordem = { 'Prováveis Fechamentos': 0, 'Em Processo': 1, 'Em Etapa Inicial': 2 };
    const ord = lista.slice().sort((a, b) =>
      (ordem[a.funil] == null ? 9 : ordem[a.funil]) - (ordem[b.funil] == null ? 9 : ordem[b.funil]) ||
      (a.cli || '').localeCompare(b.cli || '', 'pt-BR') ||
      (a.vaga || '').localeCompare(b.vaga || '', 'pt-BR'));
    const quanto = fatias(ord.length, 22, 30);
    const paginas = quanto.length;
    let ini = 0;
    for (let p = 0; p < paginas; p++) {
      const fatia = ord.slice(ini, ini + quanto[p]);
      ini += quanto[p];
      const cont = p > 0;
      const s = slideBase(FAM_ROT[f] + ' · vagas em processo',
        lista.length + ' posições', cont);
      /* ═══ os cartões de funil DESTA modalidade (Fábio, 08/10/2026) ═══
         Só na primeira página: repetidos, dariam a impressão de que cada página
         tem o seu funil. As etapas que o DRH criar e não estiverem na ordem
         conhecida entram no fim, em vez de sumir. */
      let yTabela = Y_CONT;
      if (!cont) {
        const fu = conta(lista, v => v.funil || 'Sem etapa no funil');
        const ks = ORDEM_FUNIL.filter(k => fu[k] != null)
          .concat(Object.keys(fu).filter(k => ORDEM_FUNIL.indexOf(k) < 0));
        const cw = (CW - (ks.length - 1) * 0.16) / ks.length;
        ks.forEach((k, i) => card(s, { x: M + i * (cw + 0.16), y: 1.0, w: cw, h: 0.86,
          v: fu[k], l: k, vs: 22, vc: COR_FUNIL[k] || INK3,
          lead: k === FUNIL_DESTAQUE }));
        yTabela = 2.06;
      }
      const rows = fatia.map(v => {
        const c = candsDaVaga(v);
        const et = etapaDaVaga(v);
        const cor = v.funil === 'Prováveis Fechamentos' ? GREEN
          : v.funil === 'Em Etapa Inicial' ? INK4 : OR_DARK;
        return [
          { t: v.cli || '—', o: { align: 'left', color: INK } },
          { t: v.req || (v.ante ? 'antecipação' : '—'), o: { align: 'left',
            color: v.req ? INK2 : INK4 } },
          { t: v.vaga || '—', o: { align: 'left' } },
          { t: v.sen || '—' },
          { t: v.funil || '—', o: { color: cor, bold: v.funil === 'Prováveis Fechamentos' } },
          { t: et || 'sem candidato ativo', o: { color: et ? INK2 : INK4 } },
          { t: c.ext || '—' },
          { t: c.int || '—' },
        ];
      });
      tabela(s, { x: M, y: yTabela, w: CW, rowH: 0.2, fs: 8,
        head: [{ t: 'Parceiro', a: 'left' }, { t: 'Requisição', a: 'left' }, { t: 'Vaga', a: 'left' },
          { t: 'Senioridade' }, { t: 'Funil' }, { t: 'Etapa atual' },
          { t: 'Cand. ext.' }, { t: 'Cand. int.' }],
        colW: [1.05, 1.3, 3.5, 0.95, 1.5, 2.1, 0.72, 0.72],
        rows: rows });
      if (p === paginas - 1) {
        rodape(s, 'Funil = coluna C da planilha. Etapa atual = onde parou o candidato ativo mais ' +
          'avançado. Cand. ext./int. contam só candidatos ainda ativos, pela Fonte de Captação deles.',
          yTabela + alturaTabela(rows.length, 0.2) + 0.16);
      }
    }
  });
}

/* ═══ ÚLTIMO SLIDE · antecipações e o que ficou de fora ═══════════════════ */
function slideAntecipacao() {
  const ante = EM_PROCESSO.filter(v => v.ante);
  const s = slideBase('Antecipação de rampa', ante.length + ' posições sem requisição');
  if (!ante.length) {
    s.addText('Nenhuma antecipação de rampa em aberto.', { x: M, y: 1.1, w: CW, h: 0.4,
      fontFace: FONT, fontSize: 12, color: INK3, margin: 0 });
    return;
  }
  const clis = ordDesc(conta(ante, v => v.cli)).filter(Boolean);
  const rows = clis.map(cli => {
    const l = ante.filter(v => v.cli === cli);
    const pf = conta(l, v => fam(v.mod));
    const meses = [...new Set(l.map(v => (v.mesOut || '').slice(0, 7)).filter(Boolean))].sort();
    const st = ordDesc(conta(l, v => v.gupy || '—'));
    return [
      { t: cli, o: { align: 'left', color: INK } },
      { t: pf.clt || '—' }, { t: pf.est || '—' }, { t: pf.bol || '—' },
      { t: l.length, o: { bold: true, color: INK } },
      { t: st.join(' · ') || '—', o: { align: 'left' } },
      { t: meses.length ? meses.map(mesRot).join(' · ') : 'sem mês de fechamento',
        o: { color: meses.length ? INK2 : INK4 } },
    ];
  });
  const pfT = conta(ante, v => fam(v.mod));
  rows.push([{ t: 'Total', o: { align: 'left', bold: true, color: INK, fill: { color: SOFT } } },
    { t: pfT.clt || '—', o: { bold: true, fill: { color: SOFT } } },
    { t: pfT.est || '—', o: { bold: true, fill: { color: SOFT } } },
    { t: pfT.bol || '—', o: { bold: true, fill: { color: SOFT } } },
    { t: ante.length, o: { bold: true, color: OR_DARK, fill: { color: SOFT } } },
    { t: '', o: { fill: { color: SOFT } } }, { t: '', o: { fill: { color: SOFT } } }]);
  tabela(s, { x: M, y: 1.06, w: CW, rowH: 0.24, fs: 9,
    head: [{ t: 'Cliente', a: 'left' }, { t: 'CLT' }, { t: 'Estágio' }, { t: 'Bolsista' },
      { t: 'Total' }, { t: 'Status na Gupy', a: 'left' }, { t: 'Previsão de fechamento' }],
    colW: [2.4, 0.8, 0.9, 0.9, 0.8, 3.3, 3.39],
    rows: rows });

  const yBase = 1.26 + rows.length * 0.3 + 0.5;

  /* ═══ Indicador de Mulheres ═══════════════════════════════════════════════
     ⚠️ CONTRATADAS SAI DO PRIMEIRO NOME; DESLIGADAS FICA EM BRANCO. A rampa é
     de contratação e não sabe quem saiu — um "0" ali se leria como "ninguém
     saiu", que é uma afirmação que não temos como fazer. A linha pontilhada diz
     o que é: campo para preencher à mão. */
  subtitulo(s, 'INDICADOR DE MULHERES', yBase, M, 4.4);
  const nF = MULHERES.length;
  const porFamF = conta(MULHERES, v => fam(v.mod));
  tabela(s, { x: M, y: yBase + 0.36, w: 4.4, rowH: 0.26, fs: 10,
    head: [{ t: 'Status', a: 'left' }, { t: 'Quant.' }, { t: 'Origem', a: 'left' }],
    colW: [1.5, 0.8, 2.1],
    rows: [
      [{ t: 'Contratadas', o: { align: 'left', color: INK } },
       { t: nF, o: { bold: true, color: INK } },
       { t: mesRot(MES_HOJE) + ' · ' + (['clt', 'est', 'bol'].filter(f => porFamF[f])
          .map(f => FAM_ROT[f] + ' ' + porFamF[f]).join(' · ') || '—'),
        o: { align: 'left', color: INK4, fontSize: 8.5 } }],
      [{ t: 'Desligadas', o: { align: 'left', color: INK } },
       { t: '________', o: { color: INK4 } },
       { t: 'preencher à mão', o: { align: 'left', color: INK4, fontSize: 8.5 } }],
    ] });
  s.addText('Contratadas é estimado pelo PRIMEIRO NOME das ' + FECHOU_NO_MES.length +
    ' contratações do mês — a planilha de rampa não traz gênero. Desligadas não ' +
    'vem da rampa: ela registra quem entra, não quem sai.',
    /* ⚠️ a nota começa DEPOIS da tabela de três linhas: cabeçalho + 2 linhas a
       X mais o padding de X dão X" — com X" ela subia por cima da
       linha "Desligadas" */
    { x: M, y: yBase + 1.44, w: 4.4, h: 0.6, fontFace: FONT, fontSize: 8,
      color: INK4, margin: 0, valign: 'top' });

  /* ═══ o que continua fora ═════════════════════════════════════════════════ */
  subtitulo(s, 'O QUE ESTE RELATÓRIO NÃO COBRE', yBase, M + 4.9, CW - 4.9);
  s.addText([
    { text: 'Observações livres por vaga', options: { bold: true, color: INK2 } },
    { text: ' ("mini CV em avaliação pelo cliente") — elas não existem como coluna da ' +
      'planilha. No lugar delas, o relatório traz a etapa em que o candidato ativo mais ' +
      'avançado parou, que é coluna.', options: {} },
  ], { x: M + 4.9, y: yBase + 0.36, w: CW - 4.9, h: 0.8, fontFace: FONT,
    fontSize: 9.5, color: INK3, margin: 0, valign: 'top', lineSpacing: 15 });

  rodape(s, 'Antecipação = vaga sem número de requisição na Gupy: necessidade acordada com o ' +
    'cliente, requisição ainda não aberta.');
}

/* ═══ SLIDE 1 · capa ═══════════════════════════════════════════════════════
   ⚠️ A MESMA ARTE DO WEEKLY REPORT (Fábio, 14/10/2026), e com o mesmo cuidado:
   o JPG traz "Set-2026" e "Semana 37" GRAVADOS, então as duas faixas são
   tapadas com o laranja exato (#F18A21, medido no arquivo) e reescritas da data
   de hoje. Figura que carrega número é o que a regra do deck proíbe — e esta
   passa despercebida porque a capa não tem caixa de texto nenhuma.
   As medidas vieram do JPG de 2560×1440 e são as mesmas do `deck.js`: trocar a
   arte exige medir de novo NOS DOIS. */
const MESES_ABR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
function semanaISO(d) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  t.setDate(t.getDate() + 4 - (t.getDay() || 7));
  return Math.ceil(((t - new Date(t.getFullYear(), 0, 1)) / 86400000 + 1) / 7);
}
function slideCapa() {
  const H = 7.5;
  const s = pres.addSlide();
  const capa = path.join(RAIZ, 'ppt', 'capa_2560.jpg');
  if (!fs.existsSync(capa)) return;          // sem a arte, o relatório começa no slide 2
  s.addImage({ path: capa, x: 0, y: 0, w: W, h: H });
  const seg = new Date(HOJE); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7));
  const sex = new Date(seg); sex.setDate(sex.getDate() + 4);
  const dm = d => String(d.getDate()).padStart(2, '0') + '/' +
                  String(d.getMonth() + 1).padStart(2, '0');
  const px = (v, tot, pol) => v / tot * pol;
  const tapa = (y0, y1) => s.addShape(pres.ShapeType.rect, {
    x: 0, y: px(y0, 1440, H), w: px(1340, 2560, W), h: px(y1 - y0, 1440, H),
    fill: { color: 'F18A21' }, line: { color: 'F18A21', width: 0.5 } });
  tapa(140, 192);
  s.addText(MESES_ABR[HOJE.getMonth()] + '-' + HOJE.getFullYear(),
    { x: px(154, 2560, W), y: px(140, 1440, H), w: 3.2, h: px(52, 1440, H),
      fontFace: FONT, fontSize: 13, color: 'FFFFFF', charSpacing: 2.2,
      margin: 0, valign: 'middle' });
  /* ⚠️ O TÍTULO DA ARTE DIZ "Weekly Report" — é a capa do deck executivo, e
     este relatório é outro (Fábio, 14/10/2026: "trocar título por Relatório
     Semanal de Vagas"). Mesma técnica do mês e da semana: tapa-se a faixa com
     o laranja exato e reescreve-se por cima.
     A faixa foi medida no JPG de 2560×1440: "Weekly" começa em y≈512 e
     "Report" termina em y≈794, com folga até a linha da semana (840). O corpo
     é menor que o da arte porque o texto novo tem o dobro de caracteres e
     ocupa duas linhas na mesma caixa. Trocar a arte exige medir de novo. */
  /* ⚠️ A FAIXA DESCE ATÉ 836, não 800: o "p" de "Report" tem descida, e cortada
     em 794 ela deixava um traço solto entre o título novo e a linha da semana.
     836 é o limite — a tapa da semana começa em 840. */
  tapa(500, 836);
  s.addText('Relatório Semanal\nde Vagas',
    { x: px(154, 2560, W), y: px(500, 1440, H), w: 6.1, h: px(300, 1440, H),
      fontFace: FONT, fontSize: 40, bold: true, color: 'FFFFFF',
      margin: 0, valign: 'middle', lineSpacing: 44 });
  tapa(840, 936);
  s.addText('Semana ' + semanaISO(HOJE) + ' – ' + dm(seg) + ' a ' + dm(sex),
    { x: px(154, 2560, W), y: px(840, 1440, H), w: 6.0, h: px(96, 1440, H),
      fontFace: FONT, fontSize: 26, color: 'FFFFFF', margin: 0, valign: 'middle' });
}

/* ═══ SLIDES 2, 3 e 5 · um por passo da rampa ══════════════════════════════ */
function slidePasso(k, opc) {
  opc = opc || {};
  const p = PASSOS.find(x => x.k === k);
  const s = slideBase('Rampa em andamento de projetos',
    'base de ' + dbr(META.dataBase));
  let y = setas(s, 0.98, k);
  subtitulo(s, p.rot.toUpperCase() + '  ·  ' + p.lista.length + ' vagas', y + 0.16);
  y = minis(s, y + 0.5, p.lista);
  y = tabelaMesRS(s, y + 0.18, p, opc);
  /* ⚠️ O RODAPÉ FICA NO PÉ DA PÁGINA, não colado na tabela (Fábio, 14/10/2026).
     Em 08/10 ele passou a seguir a tabela para não deixar três polegadas de
     branco no meio de um slide paginado; aqui cada passo é um slide só, e a
     nota flutuando logo abaixo da última linha se lia como parte da tabela.
     `rodape()` sem o `y` usa o pé fixo — e isso vale para TODOS os slides. */
  if (opc.rodape) rodape(s, opc.rodape);
}

/* ═══ SLIDE 4 · prováveis fechamentos, vaga a vaga ═════════════════════════
   ⚠️ O VALOR É O DA COLUNA C, e nada além dela — a mesma constante do painel.
   Deduzir "quem está perto de fechar" da etapa do candidato daria outro número
   E seria classificação de negócio inventada por nós (regra 3). */
const CARA_GOL = 'Prováveis Fechamentos';
function slideProvaveis() {
  const L = P_ABERTAS.filter(v => v.funil === CARA_GOL)
    .sort((a, b) => String(a.cli).localeCompare(String(b.cli), 'pt-BR') ||
                    String(a.vaga).localeCompare(String(b.vaga), 'pt-BR'));
  const head = [{ t: 'Vaga', a: 'left' }, { t: 'Cliente', a: 'left' },
                { t: 'Projeto', a: 'left' }, { t: 'Captação', a: 'left' },
                { t: 'Situação', a: 'left' }, { t: 'Complexidade', a: 'left' },
                { t: 'Recrutadora', a: 'left' }];
  const colW = [4.2, 1.35, 2.5, 1.1, 1.0, 1.25, 1.09];
  /* ⚠️ A REQUISIÇÃO E A SENIORIDADE VÃO EM CINZA (Fábio, 14/10/2026): elas
     identificam a vaga, não a nomeiam, e na mesma tinta do título competiam com
     ele linha a linha. Dois trechos na mesma célula, não duas colunas — o nome
     é longo e uma coluna a mais espremeria tudo. */
  const linha = v => [
    { t: [{ t: (v.vaga || '—') + '\n', o: { color: INK, fontSize: 9, bold: false } },
          { t: (v.req || '') + (v.sen ? ' · ' + v.sen : ''),
            o: { color: INK4, fontSize: 7.5 } }],
      o: { align: 'left' } },
    { t: v.cli || '—', o: { align: 'left' } },
    { t: v.proj || '—', o: { align: 'left', fontSize: 8 } },
    { t: v.fonte || '—', o: { align: 'left',
        color: /intern/i.test(v.fonte || '') ? BLUE : (v.fonte ? OR_DARK : INK4) } },
    { t: v.sit === 'Antecipada' ? 'Antecipada' : 'Aberta', o: { align: 'left', color: BLUE } },
    { t: v.cx || '—', o: { align: 'left' } },
    { t: recDe(v) || '—', o: { align: 'left' } },
  ];
  if (!L.length) {
    const s = slideBase('Prováveis fechamentos', 'base de ' + dbr(META.dataBase));
    s.addText('Nenhuma vaga marcada como "' + CARA_GOL + '" na coluna Funil.',
      { x: M, y: 1.1, w: CW, h: 0.4, fontFace: FONT, fontSize: 12, color: INK3, margin: 0 });
    return;
  }
  /* ⚠️ A CAPACIDADE CAIU DE 17 PARA 12 (14/10/2026), e `rowH` é a razão: ele é
     um PISO, não um teto. Nomes como "Pesquisador para Relações Comunitárias e
     Governança de Dados (Bolsista Doutorado)" quebram em duas linhas e a linha
     passa dos X" — medindo o render, a média deu X". Com 17, a tabela
     saía por baixo do slide e o rodapé atravessava a última linha; pptxgenjs
     desenha fora e não reclama.
     12 é o que cabe com folga mesmo quando quatro nomes quebram.
     ⚠️ As duas capacidades são IGUAIS desde que a continuação voltou a ter
     cabeçalho: ela começa no mesmo `y` da primeira, então cabe o mesmo tanto.
     Eram 12 e 15 quando a página de continuação subia até X". */
  const partes = fatias(L.length, 12, 12);
  let i = 0;
  partes.forEach((n, k) => {
    const s = slideBase('Prováveis fechamentos',
      L.length + ' vagas · base de ' + dbr(META.dataBase), k > 0);
    const y = k ? Y_CONT : 0.98;
    /* ⚠️ O TEXTO ESTAVA COLADO NO TOPO DA CÉLULA (Fábio, 14/10/2026). A célula
       tem duas linhas — nome e requisição — e o padding de X" só dava
       respiro para uma. Com X" em cima e embaixo, e `rowH` acompanhando, as
       linhas respiram sem a tabela crescer de página. */
    tabela(s, { x: M, y: y, w: CW, colW: colW, head: head,
                rows: L.slice(i, i + n).map(linha), rowH: 0.34, fs: 9,
                pad: [0.07, 0.06, 0.07, 0.06] });
    if (k === partes.length - 1) {
      rodape(s, 'Vagas com "' + CARA_GOL + '" na coluna Funil da planilha de rampa — ' +
        'é o valor da própria coluna, não uma leitura nossa da etapa do candidato.');
    }
    i += n;
  });
}
const recDe = v => {
  const c = (v.cands || []).find(x => x.rec);
  return c ? c.rec : '';
};

slideCapa();
slidePasso('plan');
slidePasso('abertas', { plano: true,
  /* ⚠️ A NOTA PERDEU A METADE QUE EXPLICAVA O ▲ junto com o próprio ▲. Nota que
     explica um símbolo que não está na tela é pior que nota nenhuma: quem lê
     procura o símbolo e não acha. O que ficou é a conta, que é o que faz os
     três números das setas se lerem um contra o outro. */
  rodape: '(planejado) é o total orçado do cliente nos projetos em processo. ' +
          P_PLAN.length + ' planejadas = ' + P_ABERTAS.length + ' em processo + ' +
          P_CONTR.length + ' contratadas + ' +
          (P_PLAN.length - P_ABERTAS.length - P_CONTR.length) + ' encerradas.' });
slideProvaveis();
slidePasso('contr', { rodape: 'As vagas PLANEJADAS destes projetos que já fecharam, ' +
  'pelo mês do IN. Não é o total de contratações do ano.' });

const NOME = 'Relatorio_Vagas_RS_MAN_' + DATA_ARQ + '.pptx';
const OUT = process.env.DRH_RS_SAIDA || path.join(__dirname, NOME);
fs.writeFileSync(path.join(__dirname, 'rs_nome.txt'), NOME, 'utf8');

const fora = Object.keys(FORA_DO_MAPA);
if (fora.length) {
  console.log('  ℹ️ etapas fora do mapa de quatro grupos (saem em "Outras"):');
  fora.sort((a, b) => FORA_DO_MAPA[b] - FORA_DO_MAPA[a])
    .forEach(k => console.log('       %s: %d', k, FORA_DO_MAPA[k]));
}
/* ⚠️ A CLASSIFICAÇÃO DE GÊNERO SAI NOME A NOME NO RELATÓRIO, sempre. É uma
   estimativa pelo primeiro nome, e estimativa que ninguém consegue auditar vira
   número de fé. Nome que a régua errar entra no `GENERO_CORRIGIDO`. */
const _fem = FECHOU_NO_MES.map(contratadoDe).filter(Boolean)
  .filter(c => generoPeloNome(c.nome) === 'f').map(c => c.nome.split(/\s+/)[0]);
const _mas = FECHOU_NO_MES.map(contratadoDe).filter(Boolean)
  .filter(c => generoPeloNome(c.nome) === 'm').map(c => c.nome.split(/\s+/)[0]);
console.log('  mulheres contratadas em %s: %d de %d (estimado pelo primeiro nome)',
  mesRot(MES_HOJE), MULHERES.length, FECHOU_NO_MES.length);
console.log('       f: %s', [...new Set(_fem)].sort().join(', ') || '—');
console.log('       m: %s', [...new Set(_mas)].sort().join(', ') || '—');
console.log('  em processo: %d (CLT %d · Estágio %d · Bolsista %d) · fechadas em %s: %d',
  EM_PROCESSO.length,
  EM_PROCESSO.filter(v => fam(v.mod) === 'clt').length,
  EM_PROCESSO.filter(v => fam(v.mod) === 'est').length,
  EM_PROCESSO.filter(v => fam(v.mod) === 'bol').length,
  mesRot(MES_HOJE), FECHOU_NO_MES.length);

pres.writeFile({ fileName: OUT }).then(() => console.log('gerado:', OUT));
