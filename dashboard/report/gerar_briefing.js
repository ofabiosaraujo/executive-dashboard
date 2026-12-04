/* Briefing semanal por e-mail — o formato alternativo ao deck de oito slides.
   Grava report/saida/briefing_sNN.html.

   ⚠️ NADA AQUI É RECALCULADO. Todo número sai de dados/, pelo mesmo caminho que
   o deck usa: ppt/data.js carrega o saida/check.js que o build montou e devolve
   os blocos prontos. Se o briefing e o dashboard divergirem num número, o
   formato morre na primeira reunião — e a única forma de isso não acontecer é
   não haver uma segunda conta em lugar nenhum.

   ⚠️ E ESTE ARQUIVO NÃO TOCA EM NADA DO PROCESSO ATUAL. ppt/deck.js,
   ppt/data.js, ppt/enviar_weekly.ps1 e a rotina agendada ficam como estão; o
   novo vive só dentro de report/. O data.js é LIDO, nunca alterado.

   Uso:
     node report/gerar_briefing.js            grava o HTML da semana de hoje
     node report/gerar_briefing.js --dados    só imprime os números, sem montar
     node report/gerar_briefing.js --saida X  grava em outro caminho

   ⚠️ COMENTÁRIO NESTE ARQUIVO NÃO LEVA CRASE. Boa parte do HTML é montada em
   template literal, e uma crase solta dentro de um comentário encerra a string
   no meio — o erro sai como SyntaxError longe da causa. É a mesma regra que
   vale para ppt/data.js e drh/rampa.js. */

const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const W = path.join(__dirname, '..') + path.sep;
const D = require(path.join(W, 'ppt', 'data.js'));
const G = require('./grafico.js');
const PIZZA = require('./pizza.js');
const GL = require('./grafico_linha.js');
const BULLET = require('./bullet.js');

/* ⚠️ A VARIANTE INFOGRÁFICO É SÓ UMA CAMADA DE RENDER. A apuração é a mesma,
   nos mesmos `dados/`: só os blocos 1 a 5 (meta, trajetória, causa,
   decomposição e concentração) ganham um segundo caminho de desenho. Novos
   Negócios, DOM, DRH e Áreas de apoio usam exatamente a mesma função nas duas
   versões — gráfico só onde ele diz algo que a tabela não diz (Fábio,
   24/10/2026); ali o leitor quer conferir número linha a linha, e barra
   proporcional só atrapalha.
   Se um número precisar ser calculado só para a variante, ele está no lugar
   errado: a apuração sobe para a parte comum. */
const INFOGRAFICO = process.argv.includes('--infografico');

/* ⚠️ O E-MAIL NÃO LEVA LINK PARA O DASHBOARD enquanto o painel não tiver
   autenticação: a thread que recebe o report é maior do que o público que pode
   abrir o painel. A chave mora AQUI, num lugar só, e não a URL espalhada pelo
   template — no dia em que o login Orion subir, vira true e o botão volta. */
const COM_LINK = false;
const URL_PAINEL = 'http://10.0.0.10:5175/executivo.html';

/* ── a semana ───────────────────────────────────────────────────────────────
   ⚠️ A MESMA CONTA DO deck.js, linha por linha. Uma terceira definição de
   "semana" neste projeto já custou caro: o deck saiu como S37 na Semana 38 e a
   capa ficou congelada em setembro. O briefing e o deck da mesma sexta têm de
   dizer o mesmo número no assunto. */
function semanaISO(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));      // quinta da semana
  const jan1 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - jan1) / 86400000 + 1) / 7);
}
const HOJE = new Date();
const SEMANA = semanaISO(HOJE);
const SEG = new Date(HOJE); SEG.setDate(SEG.getDate() - ((HOJE.getDay() + 6) % 7));
const SEX = new Date(SEG);  SEX.setDate(SEG.getDate() + 4);
const dm = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
                 '-' + String(d.getDate()).padStart(2, '0');
const dbr = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—';

/* ── formatação ──────────────────────────────────────────────────────────── */
const n1 = v => (v == null || isNaN(v)) ? '—' : v.toFixed(1).replace('.', ',');
const n2 = v => (v == null || isNaN(v)) ? '—' : v.toFixed(2).replace('.', ',');
const s2 = v => (v == null || isNaN(v)) ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2).replace('.', ',');
const pct = v => (v == null || isNaN(v)) ? '—' : (v * 100).toFixed(1).replace('.', ',') + '%';
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ── as bases ────────────────────────────────────────────────────────────── */
const RAMPA = JSON.parse(fs.readFileSync(W + path.join('dados', 'rampa_dados.json'), 'utf8')).vagas;
const HIST = JSON.parse(fs.readFileSync(W + path.join('dados', 'pe_hist.json'), 'utf8'));

/* ⚠️ A BASE DE COMPARAÇÃO É A ÚLTIMA EXTRAÇÃO ANTERIOR À SEGUNDA-FEIRA DESTA
   SEMANA, pela DATA do arquivo (Fábio, 23/10/2026). Havia três leituras
   possíveis e elas davam respostas contraditórias para a mesma semana:

     última anterior à segunda (16/10)   premissado  −X
     último ponto da pasta S42 (14/10)   premissado  +X
     extração imediatamente anterior     premissado   X

   ⚠️ E A PASTA NÃO SERVE DE CRITÉRIO: o arquivo 20261016 está em
   "Semana 42" E em "Semana 43" — o gen_pe_hist o atribuiu à 43 porque varre as
   pastas. Perguntar "qual o último da pasta anterior" devolve um arquivo que a
   própria série diz ser desta semana. A data do arquivo é a única chave que não
   depende de onde ele foi parar.

   O rodapé do e-mail imprime a data que serviu de base, sempre. */
function baseComparacao() {
  const corte = iso(SEG);
  const ant = (HIST.pontos || []).filter(p => p.data < corte);
  return ant.length ? ant[ant.length - 1] : null;
}
const BASE = baseComparacao();
const ATUAL = (HIST.pontos || [])[(HIST.pontos || []).length - 1] || null;

const ANO = String(HIST.meta && HIST.meta.ano || new Date().getFullYear());
const vAno = p => (p && p.anos && p.anos[ANO]) || null;

/* o delta dos TOTAIS sai do pe_hist — a mesma série que a aba do Planejamento
   Estratégico desenha, rederivada das pastas de semana */
function deltaTotais() {
  const a = vAno(ATUAL), b = vAno(BASE);
  if (!a || !b) return null;
  return { ytd: a.ytd - b.ytd, outlook: a.outlook - b.outlook,
           deYtd: b.ytd, deOut: b.outlook, base: BASE.data, arquivo: BASE.arquivo };
}

/* ⚠️ A CAUSA DA VARIAÇÃO EXIGE RODAR O GERADOR CONTRA A PLANILHA ANTERIOR.
   "O premissado caiu R$ X" não é informação executiva; "a BLUEYONDER perdeu
   X e a Proseware X" é. O pe_hist só guarda os totais, então a abertura por
   cliente sai de rodar o MESMO gen_fat.py contra o .xlsx da base, numa saída
   temporária, e comparar o array `clientes`. Não é uma segunda conta: é a
   mesma, sobre outro arquivo.

   ⚠️ SEM --sem-crm AQUI: essa flag é do gen_nn.py, não deste. O gen_fat.py
   aceita só --fonte e --saida, e passar o que ele não conhece faz o argparse
   sair com código 2 — que não é nenhum dos três do contrato dos geradores
   (0 gravou, 3 fonte ausente, 1 fonte quebrada) e por isso não se lê como
   falha de dado.

   Falhando, o briefing não inventa: sai com o delta dos totais e diz que não
   conseguiu abrir a causa. */
function deltaPorCliente() {
  if (!BASE || !BASE.arquivo) return { erro: 'sem base de comparação na série' };
  const achado = acharPlanilha(BASE.arquivo);
  if (!achado) return { erro: 'planilha ' + BASE.arquivo + ' não está mais nas pastas de semana' };
  const tmp = path.join(__dirname, 'saida', '_base_' + BASE.data.replace(/-/g, '') + '.js');
  try {
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    const r = cp.spawnSync('python', [path.join(W, 'geradores', 'gen_fat.py'),
      '--fonte', achado, '--saida', tmp],
      { encoding: 'utf8', cwd: W });
    if (r.status !== 0) {
      const saiu = String(r.stderr || r.stdout || '').trim().split('\n').pop();
      return { erro: 'gen_fat.py saiu com codigo ' + r.status + (saiu ? ': ' + saiu : '') };
    }
    const vm = require('vm');
    const ctx = { Math, JSON, String, Number, Array, Object, Date };
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(tmp, 'utf8') + ';globalThis.__F = FAT;', ctx);
    const antes = ctx.__F;
    const ca = {}, cb = {};
    (D.FAT.clientes || []).forEach(c => { ca[c.n] = c.o; });
    (antes.clientes || []).forEach(c => { cb[c.n] = c.o; });
    const nomes = Object.keys(Object.assign({}, ca, cb));
    const mov = nomes.map(n => ({ n: n, de: cb[n] || 0, para: ca[n] || 0, d: (ca[n] || 0) - (cb[n] || 0) }))
      .filter(x => Math.abs(x.d) >= 0.005)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    return { mov: mov, arquivo: BASE.arquivo };
  } catch (e) {
    return { erro: String(e.message || e) };
  } finally {
    try { fs.unlinkSync(tmp); } catch (e) { /* o temporário some; não é dado */ }
  }
}

/* resolve o .xlsx pelo NOME, varrendo as pastas de semana — o mesmo arquivo
   pode estar em duas, e qualquer uma serve: é o mesmo conteúdo */
function acharPlanilha(nome) {
  // ⚠️ DOIS NÍVEIS: W é a raiz do legado, e a oficina fica acima do
  // repositório. Ver "A oficina" no CLAUDE.md.
  const base = path.join(W, '..', '..', 'Base de Dados');
  let achado = null;
  try {
    fs.readdirSync(base, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .forEach(d => {
        const p = path.join(base, d.name, nome);
        if (!achado && fs.existsSync(p)) achado = p;
      });
  } catch (e) { /* sem a pasta-mãe não há como comparar */ }
  return achado;
}

/* ── a rampa: o que o painel já conta, lido do mesmo JSON ─────────────────── */
const EM_PROCESSO = v => v.sit === 'Em andamento' || v.sit === 'Antecipada';

/* ⚠️ "VAGA CRÍTICA" É A COLUNA Q DA RAMPA, e nada além dela (Fábio,
   23/10/2026). A subaba Vagas chama de "Vagas críticas" exatamente isto desde
   22/10: criticidade Alta E em processo. O protótipo propunha "abertas há mais
   de 90 dias", que daria OUTRO número (5, todas da Northwind) sob o MESMO nome —
   duas telas que a mesma pessoa lê, discordando sobre o que é uma vaga crítica.
   Pior: 33 das 72 vagas em processo não têm data de recebimento na Gupy, então
   um corte por idade as deixaria de fora sem nada avisar.
   O valor comparado mora numa constante, como no gerador e no rampa.js: se o
   DRH escrever "ALTA" um dia, a chave normalizada continua achando. */
const CRIT_ALTA = 'Alta';
const chaveC = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function vagasCriticas() {
  const proc = RAMPA.vagas.filter(EM_PROCESSO);
  const cr = proc.filter(v => chaveC(v.crit) === chaveC(CRIT_ALTA));
  const nCli = {};
  cr.forEach(v => { nCli[v.cli] = (nCli[v.cli] || 0) + 1; });
  cr.sort((a, b) => (nCli[b.cli] - nCli[a.cli]) ||
    String(a.cli || '').localeCompare(String(b.cli || ''), 'pt-BR') ||
    String(a.vaga || '').localeCompare(String(b.vaga || ''), 'pt-BR'));
  return { lista: cr, proc: proc.length, porCli: nCli };
}

/* ⚠️ O FUNIL AQUI É O DA COLUNA C, não o dos candidatos. O protótipo desenhava
   o funil de CANDIDATOS (983 avaliados -> 224 contratados), que no painel sai
   de funilNiveis() — código de navegador, que este arquivo teria de duplicar.
   Duplicar conta é exatamente de onde nascem as divergências que o formato não
   pode ter, então a primeira versão usa o campo cru que já está no JSON e que a
   subaba Vagas mostra. Trocar para o de candidatos é decisão do Fábio, e custa
   duplicar funilNiveis() com o aviso que o ppt/data.js já carrega. */
const ORDEM_FUNIL = ['Em Etapa Inicial', 'Em Processo', 'Prováveis Fechamentos'];
/* ⚠️ A COR DE CADA ETAPA É A DO PAINEL, escrita igual no `drh/rampa.js` e no
   `drh/report_rs.js`. Os três rodam em runtimes separados e não têm como
   dividir a constante; o que dá para fazer é escrevê-la igual e registrar por
   quê — "Prováveis Fechamentos" verde numa tela e cinza noutra faria quem lê as
   duas concluir que são medidas diferentes. Etapa que o DRH invente cai no
   cinza de reserva em vez de sair sem cor (a lição do CLI_COLOR). */
const COR_FUNIL = {
  'Em Etapa Inicial': '#9AA6B2',
  'Em Processo': '#F7941D',
  'Prováveis Fechamentos': '#2E7D32',
};
const corFunil = e => COR_FUNIL[e] || '#9E9E9E';

function funilRampa() {
  const proc = RAMPA.vagas.filter(EM_PROCESSO);
  const etapas = ORDEM_FUNIL.map(e => ({ r: e, n: proc.filter(v => v.funil === e).length }));
  const sem = proc.filter(v => !v.funil).length;
  return { etapas: etapas, sem: sem, tot: proc.length };
}

/* ── os três passos da rampa, como no painel ─────────────────────────────────
   ⚠️ ESTA É A MESMA DEFINIÇÃO DO `PASSOS_VAGAS` DO `drh/rampa.js`, e tem de
   continuar sendo. O Fábio pediu (26/10/2026) que a primeira linha de cartões
   do DRH fosse "planejadas, abertas, fechadas" — que são exatamente os três
   passos do workflow "Rampa em andamento de projetos" da subaba Vagas. Dar a
   esses três nomes uma segunda definição aqui faria o e-mail e o painel
   discordarem sobre o que é uma vaga planejada, que é o acidente que a regra 4
   existe para impedir.

   ⚠️ O UNIVERSO É O PROJETO QUE TEM VAGA EM PROCESSO, não o cliente nem a
   janela de mês. Por cliente viria projeto já encerrado do mesmo cliente; pela
   janela, escondia contratação de projeto vivo que fechou antes dela. E
   "contratada" aqui é a PLANEJADA que fechou, nunca toda fechada do projeto:
   em 14/10 contar todas deu 73 contratadas ao lado de 98 planejadas e 72 em
   processo, e os três não cabiam um no outro.

   ⚠️ A GRAFIA DO PROJETO VARIA NA ORIGEM ("KPM FABRIKAM" × "KPM Fabrikam"), então a
   chave é normalizada — pelo texto cru um projeto viraria dois e o universo
   mudaria de tamanho sem nada avisar. */
const chaveProj = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();
const chaveCliProj = v => String(v.cli || '').trim() + '|' + chaveProj(v.proj);

function passosRampa() {
  const ps = new Set();
  RAMPA.vagas.forEach(v => {
    if (EM_PROCESSO(v) && String(v.cli || '').trim()) ps.add(chaveCliProj(v));
  });
  const no = RAMPA.vagas.filter(v => ps.has(chaveCliProj(v)));
  const plan = no.filter(v => v.plan);
  const abertas = no.filter(v => EM_PROCESSO(v) && String(v.cli || '').trim());
  const fech = no.filter(v => v.plan && v.sit === 'Fechada' && v.fechouEm);
  const enc = plan.filter(v => !EM_PROCESSO(v) && !(v.sit === 'Fechada' && v.fechouEm));
  /* ⚠️ AS PARCELAS TÊM DE FECHAR, E A QUE NÃO FECHA É NOMEADA. `abertas` conta
     também a vaga em processo SEM mês orçado, que por definição não está entre
     as planejadas: três números em sequência prometem uma soma, e esta sobra de
     uma ou duas vagas é toda a diferença entre "fecha" e "parece errado". */
  const semPlano = abertas.filter(v => !v.plan).length;
  return { plan: plan.length, abertas: abertas.length, fech: fech.length,
           enc: enc.length, semPlano: semPlano,
           fecha: plan.length === (abertas.length - semPlano) + fech.length + enc.length };
}

/* ── as frases do "o que mudou" ──────────────────────────────────────────────
   ⚠️ REGRAS COM LIMIAR, NÃO TEMPLATE FIXO (Fábio, 23/10/2026). Cada frase só
   existe quando o número cruza um corte; semana parada não gera frase nenhuma.
   É a mesma regra do quadro de análise da subaba Vagas: texto gerado nunca
   envelhece, e frase fixa vira mentira na semana seguinte sem ninguém reabrir
   um parágrafo para conferir.

   ⚠️ E HÁ UM CAMPO À MÃO, OPCIONAL: dados/destaques.js, para a semana em que
   alguém sabe algo que nenhuma regra sabe ("a BLUEYONDER adiou a assinatura"). Ele
   ENTRA PRIMEIRO e é marcado como escrito, não derivado — e a ausência dele
   nunca trava o e-mail. */
const LIMIAR = { mov: 0.10, cli: 0.05, gap: 0.10 };

function destaquesAMao() {
  const p = W + path.join('dados', 'destaques.js');
  if (!fs.existsSync(p)) return [];
  try {
    const vm = require('vm');
    const ctx = { }; ctx.globalThis = ctx;
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(p, 'utf8') + ';globalThis.__D = typeof DESTAQUES !== "undefined" ? DESTAQUES : null;', ctx);
    const d = ctx.__D;
    if (!d) return [];
    /* só os da semana corrente: destaque de semana passada repetido é
       exatamente a frase velha que o bloco existe para evitar */
    if (d.semana != null && Number(d.semana) !== SEMANA) return [];
    return (d.itens || []).filter(t => String(t || '').trim());
  } catch (e) { return []; }
}

function frases(dt, dc) {
  const F = [];
  destaquesAMao().forEach(t => F.push({ t: t, mao: true }));

  const fat = D.FAT;
  if (dt && Math.abs(dt.outlook) >= LIMIAR.mov) {
    const caiu = dt.outlook < 0;
    let f = 'O faturamento premissado ' + (caiu ? 'caiu' : 'subiu') + ' R$ ' +
            n2(Math.abs(dt.outlook)) + ' mi na semana, para R$ ' + n1(fat.outlook) + ' mi.';
    if (dc && dc.mov && dc.mov.length) {
      const dentro = dc.mov.filter(m => (m.d < 0) === caiu).slice(0, 2);
      const contra = dc.mov.filter(m => (m.d < 0) !== caiu).slice(0, 2);
      if (dentro.length) {
        f += ' A causa é concentrada: ' + dentro.map(m =>
          nomeCli(m.n) + ' ' + s2(m.d)).join(' e ') + '.';
      }
      if (contra.length) {
        f += ' ' + contra.map(m => nomeCli(m.n) + ' ' + s2(m.d)).join(' e ') +
             ' não ' + (contra.length > 1 ? 'compensaram' : 'compensou') + '.';
      }
    }
    F.push({ t: f });
  } else if (dt) {
    F.push({ t: 'O faturamento premissado ficou estável em R$ ' + n1(fat.outlook) +
                ' mi — variação de R$ ' + n2(Math.abs(dt.outlook)) +
                ' mi desde ' + dbr(dt.base) + '.' });
  }

  if (fat.gapPremissado != null) {
    F.push({ t: 'Faltam R$ ' + n1(fat.gapPremissado) + ' mi para a meta de R$ ' +
                n1(fat.meta) + ' mi — ' + pct(fat.outlook / fat.meta) +
                ' dela já coberta pelo premissado.' });
  }

  /* ⚠️ O PICO SÓ É CITADO SE AINDA ESTIVER ACIMA DE HOJE. "São R$ X que
     saíram do ano" é a frase mais executiva do bloco — e vira ruído na semana
     em que o ano voltar a subir. */
  const serie = (HIST.pontos || []).map(p => ({ d: p.data, v: (vAno(p) || {}).ytd }))
    .filter(x => x.v != null);
  if (serie.length > 2) {
    const pico = serie.reduce((a, b) => b.v > a.v ? b : a);
    const hojeV = serie[serie.length - 1].v;
    if (pico.v - hojeV >= LIMIAR.gap && pico.d !== serie[serie.length - 1].d) {
      F.push({ t: 'O contratado chegou a R$ ' + n1(pico.v) + ' mi em ' + dbr(pico.d) +
                  ' e está em R$ ' + n1(hojeV) + ' mi: são R$ ' + n1(pico.v - hojeV) +
                  ' mi que saíram do ano e seguem fora.' });
    }
  }

  const op = (D.NN.wf || []).find(w => w.k === 'opor');
  if (op && op.n) {
    F.push({ t: op.n + ' oportunidades com proposta entregue somam R$ ' +
                n1(op.v / 1e6) + ' mi no pipeline — é de onde pode sair a cobertura do gap.' });
  }

  const vc = vagasCriticas();
  if (vc.lista.length) {
    const top = Object.keys(vc.porCli).sort((a, b) => vc.porCli[b] - vc.porCli[a]);
    F.push({ t: vc.lista.length + ' das ' + vc.proc + ' vagas em processo estão marcadas como ' +
                'criticidade alta pelo DRH — ' +
                top.slice(0, 3).map(c => c + ' ' + vc.porCli[c]).join(', ') + '.' });
  }
  return F;
}
/* O painel escreve os clientes em caixa alta; no corpo de um e-mail isso grita.
   ⚠️ PALAVRA A PALAVRA, e não só a primeira: "FOURTH COFFEE / FINEP" saía como
   "Fourth Coffee / finep" quando a conta era feita sobre a string inteira. Sigla de
   até três letras fica em caixa alta — "BLUEYONDER" não vira "Blueyonder".
   ⚠️ E isto é SÓ APRESENTAÇÃO: o nome que casa com as bases continua sendo o
   da origem, em caixa alta. Nada aqui é usado como chave. */
function nomeCli(n) {
  return String(n || '').trim().split(/(\s+|\/)/).map(p => {
    const t = p.trim();
    if (!t || /^[\s/]+$/.test(p)) return p;
    if (t.length <= 3) return t.toUpperCase();
    return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
  }).join('');
}

/* ═══ HTML ══════════════════════════════════════════════════════════════════
   ⚠️ O OUTLOOK DESKTOP RENDERIZA E-MAIL COM O MOTOR DO WORD. Nada de flexbox,
   grid, position, float, SVG ou folha de estilo: só tabela, largura fixa de
   600px e estilo inline.

   ⚠️ E A FONTE É POPPINS, DO INÍCIO AO FIM (Fábio, 26/10/2026). Este comentário
   dizia, desde 23/10, que "a Poppins não carrega" — e estava errado: ela está
   INSTALADA nesta máquina e na frota (18 arquivos em %LOCALAPPDATA%\…\Fonts,
   conferido), e fonte instalada o motor do Word usa sem pedir nada a ninguém.
   O que não funciona em e-mail é a fonte WEB: @font-face é descartado pelo
   Gmail e o Outlook desktop não lê woff2, então embutir os ~31 KB de base64 do
   `modelo/poppins_faces.css` seria peso morto nos dois clientes que importam —
   e peso importa, porque o Gmail corta o e-mail acima de ~102 KB. A pilha
   abaixo resolve onde a fonte existe e degrada sozinha onde não existe.

   ⚠️ A VERSÃO TEXTO NÃO TEM IMAGEM NENHUMA, de propósito. Imagem em e-mail
   corporativo costuma vir bloqueada por padrão: quem não clicar em "baixar
   imagens" recebe um e-mail vazio, que é o problema de hoje em outra forma. No
   celular a imagem também não reflui; a tabela, sim. Na variante infográfico
   existem DUAS, a curva e a pizza, e cada uma entra sob a mesma condição:
   nenhum número depende delas. */
const FONTE = "'Poppins','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const LARG = 600;
const C = { ink: '#1A1A1A', ink2: '#555555', ink3: '#888888', fraco: '#9A9A9A',
            linha: '#E3E0DA', creme: '#FAF8F4', papel: '#FFFFFF',
            laranja: '#C0661A', verde: '#2E7D32', vermelho: '#BF360C', azul: '#1565C0' };

const td = (c, st) => '<td style="' + st + '">' + c + '</td>';

function secao(titulo, corpo, nota) {
  return '<tr><td style="padding:22px 24px 0 24px;font-family:' + FONTE + '">' +
    '<div style="font-size:11px;font-weight:700;letter-spacing:.09em;' +
    'text-transform:uppercase;color:' + C.laranja + ';padding-bottom:3px">' +
    esc(titulo) + '</div>' +
    '<div style="border-top:2px solid ' + C.laranja + ';font-size:1px;line-height:1px">&nbsp;</div>' +
    '</td></tr>' +
    '<tr><td style="padding:10px 24px 0 24px;font-family:' + FONTE + '">' + corpo + '</td></tr>' +
    (nota ? '<tr><td style="padding:6px 24px 0 24px;font-family:' + FONTE +
      ';font-size:11px;line-height:1.5;color:' + C.fraco + '">' + nota + '</td></tr>' : '');
}

/* tabela de dados: cabeçalho, linhas e uma linha de total opcional */
function tabela(cols, linhas, total) {
  const al = i => cols[i].a === 'r' ? 'right' : cols[i].a === 'c' ? 'center' : 'left';
  let h = '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;font-family:' + FONTE + ';font-size:13px">';
  h += '<tr>' + cols.map((c, i) =>
    '<th align="' + al(i) + '" style="padding:0 6px 5px 0;font-size:10px;font-weight:700;' +
    'letter-spacing:.06em;text-transform:uppercase;color:' + C.fraco +
    ';border-bottom:1px solid ' + C.linha + '">' + esc(c.t) + '</th>').join('') + '</tr>';
  linhas.forEach(l => {
    h += '<tr>' + l.map((v, i) =>
      '<td align="' + al(i) + '" style="padding:6px 6px 6px 0;color:' + C.ink2 +
      ';border-bottom:1px solid #F2F0EC">' + v + '</td>').join('') + '</tr>';
  });
  if (total) {
    h += '<tr>' + total.map((v, i) =>
      '<td align="' + al(i) + '" style="padding:7px 6px 2px 0;font-weight:700;color:' + C.ink +
      ';border-top:2px solid ' + C.linha + '">' + v + '</td>').join('') + '</tr>';
  }
  return h + '</table>';
}

/* ── os blocos ───────────────────────────────────────────────────────────── */
function blocoMeta(dt) {
  const f = D.FAT;
  const seta = v => v == null ? '' :
    '<span style="font-size:12px;color:' + (v < 0 ? C.vermelho : C.verde) + '">' +
    (v < 0 ? '▼' : '▲') + ' ' + n2(Math.abs(v)) + '</span>';
  const cob = f.outlook / f.meta;
  const cel = (rot, val, sub) =>
    '<td class="col3" width="33%" align="center" style="padding:4px 6px;font-family:' + FONTE + '">' +
    '<div style="font-size:23px;font-weight:700;color:' + C.ink + ';line-height:1.15">' + val + '</div>' +
    '<div style="font-size:11px;color:' + C.ink3 + ';padding-top:3px">' + rot +
    (sub ? ' ' + sub : '') + '</div></td>';
  const barra = Math.max(0, Math.min(100, cob * 100));
  return '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
    cel('Meta ' + ANO, 'R$ ' + n1(f.meta) + ' mi', '') +
    cel('Faturamento premissado', 'R$ ' + n1(f.outlook) + ' mi', dt ? seta(dt.outlook) : '') +
    cel('Gap a cobrir', 'R$ ' + n1(f.gapPremissado) + ' mi', dt ? seta(-dt.outlook) : '') +
    '</tr></table>' +
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px">' +
    '<tr><td style="padding:0"><table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse"><tr>' +
    '<td width="' + barra.toFixed(1) + '%" bgcolor="' + C.laranja +
    '" style="height:8px;font-size:1px;line-height:8px">&nbsp;</td>' +
    '<td bgcolor="#EDEAE4" style="height:8px;font-size:1px;line-height:8px">&nbsp;</td>' +
    '</tr></table></td></tr></table>' +
    '<div style="font-family:' + FONTE + ';font-size:11px;color:' + C.ink3 +
    ';padding-top:6px">' + pct(cob) + ' da meta coberta pelo faturamento premissado</div>';
}

/* ⚠️ CADA TÓPICO LEVA UM MARCADOR, E ELE É A FIGURA (Fábio, 26/10/2026: "para
   cada tópico você coloca um bullet; o bullet deve ser a figura na imagem 1").
   É o triângulo arredondado laranja do `report/bullet.js`, desenhado como PNG e
   anexado uma vez como `cid:bullet` — a mesma imagem referenciada N vezes, um
   anexo só.

   ⚠️ O MARCADOR VAI NUMA CÉLULA PRÓPRIA, não como `list-style` nem como <img>
   solto antes do texto. O motor do Word não desenha marcador de lista com
   imagem, e um <img> inline empurra a linha inteira para baixo da base do
   texto. Duas colunas resolvem: a da esquerda fixa, com `valign="top"` e um
   respiro que põe a figura na altura da primeira linha.

   ⚠️ E SEM A IMAGEM O TÓPICO NÃO FICA ÓRFÃO: sem `src` (a versão sem anexo, ou
   um cliente que bloqueie imagens) a célula fica vazia e o texto continua no
   lugar — o recuo é o mesmo, porque a largura é da célula, não da figura. */
function blocoMudou(F, src) {
  const bul = src
    ? '<img src="' + src + '" width="9" height="9" alt="" style="display:block;' +
      'width:9px;height:9px;border:0;outline:none" border="0">'
    : '&nbsp;';
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ' +
    'border="0" style="border-collapse:collapse;font-family:' + FONTE + '">' +
    F.map(f =>
      '<tr><td width="20" valign="top" style="width:20px;padding:7px 0 0 0;' +
      'font-size:0;line-height:0">' + bul + '</td>' +
      '<td valign="top" style="font-size:13px;line-height:1.6;color:' + C.ink2 +
      ';padding-bottom:7px">' +
      (f.mao ? '<span style="color:' + C.azul + ';font-weight:700">› </span>' : '') +
      f.t + '</td></tr>').join('') + '</table>';
}

function blocoFat() {
  const f = D.FAT;
  const rot = { '100': 'oportunidades a 100%', '90-95': 'oportunidades a 90-95%',
                '0-90': 'oportunidades a 0-90%' };
  /* ⚠️ A FAIXA EMPILHA O YtD (`y`), NÃO O OUTLOOK (`o`) — e é por isso que o
     subtotal do meio existe. Somando as faixas sobre os projetos chega-se ao
     CONTRATADO; o premissado só aparece depois de somar as conversões, que é
     exatamente a distância entre os dois gaps da planilha. A primeira versão
     desta tabela pulava o subtotal e imprimia "= premissado" embaixo de
     parcelas que davam X contra um total de X: quatro centavos de
     milhão que ninguém conseguiria explicar lendo a coluna (regra 4). */
  const L = [];
  L.push(['Projetos contratados', n2(f.projetos)]);
  (f.opt || []).forEach(o => L.push(['+ ' + (rot[o.k] || o.k) +
    ' <span style="color:' + C.fraco + '">· ' + o.n + (o.n === 1 ? ' linha' : ' linhas') +
    '</span>', n2(o.y)]));
  L.push(['<b style="color:' + C.ink + '">= Faturamento contratado</b>',
          '<b style="color:' + C.ink + '">' + n2(f.ytdytg) + '</b>']);
  const nConv = (D.CONV_SOMA || []).length;
  L.push(['+ ' + nConv + (nConv === 1 ? ' conversão que soma' : ' conversões que somam') +
          ' ao ano', n2(D.CONV_TOTAL)]);
  const comp = tabela([{ t: 'Como o premissado se compõe' }, { t: 'R$ mi', a: 'r' }], L,
    ['= Faturamento premissado', n2(f.outlook)]);

  /* ⚠️ E A CONTA É CONFERIDA ANTES DE SAIR. Se um dia as parcelas deixarem de
     fechar com o total, o e-mail diz de quanto é a diferença em vez de publicar
     os dois números lado a lado como se nada houvesse. */
  const soma = f.projetos + (f.opt || []).reduce((s, o) => s + o.y, 0) + D.CONV_TOTAL;
  const dif = soma - f.outlook;
  const aviso = Math.abs(dif) < 0.005 ? '' :
    '<div style="font-size:12px;color:' + C.vermelho + ';padding-top:6px">' +
    '⚠ As parcelas somam R$ ' + n2(soma) + ' mi e o total diz R$ ' + n2(f.outlook) +
    ' mi — diferença de R$ ' + n2(Math.abs(dif)) + ' mi.</div>';

  /* ⚠️ A TABELA DECOMPÕE O PREMISSADO, NÃO A META. A meta entra só como
     referência do gap, na linha abaixo — somar a meta na mesma coluna faria o
     leitor achar que ela é parcela de alguma coisa. */
  const gap = aviso + '<div style="font-size:12px;color:' + C.ink3 + ';padding-top:7px">' +
    'Gap para a meta de R$ ' + n1(f.meta) + ' mi: <b style="color:' + C.ink + '">R$ ' +
    n1(f.gapPremissado) + ' mi</b>. Em R$ milhões.</div>';

  /* as conversões que somam ao ano, nominalmente — é de onde vem o salto do
     contratado para o premissado, e a tabela acima acabou de citá-las */
  let conv = '';
  if (nConv) {
    const CV = (D.CONV_SOMA || []).map(c => {
      const det = (D.CONVERSOES || []).find(x => x.cli === c.n) || {};
      return [nomeCli(c.n) + (det.proj ? ' <span style="color:' + C.fraco + '">· ' +
              esc(det.proj.length > 34 ? det.proj.slice(0, 33) + '…' : det.proj) +
              '</span>' : ''),
              pct(c.probMin), s2(c.d)];
    });
    conv = '<div style="height:16px;font-size:1px;line-height:16px">&nbsp;</div>' +
      tabela([{ t: 'Conversões que somam ao ano' }, { t: 'Prob.', a: 'r' },
              { t: 'Soma', a: 'r' }], CV, ['Total', '', s2(D.CONV_TOTAL)]);
    const fora = D.CONV_DENTRO || [];
    if (fora.length) {
      conv += '<div style="font-size:11px;color:' + C.fraco + ';padding-top:6px">' +
        'Outras ' + fora.length + ' conversões no board (' +
        fora.map(c => nomeCli(c.n)).join(' e ') + ') não somam ao ano: já estão ' +
        'dentro do contratado ou estão zeradas em ' + ANO + '.</div>';
    }
  }

  /* concentração por cliente, com total — a mesma lista do painel */
  const cl = (f.clientes || []).slice();
  const topo = cl.slice(0, 5);
  const resto = cl.slice(5);
  const somaR = resto.reduce((s, c) => s + c.o, 0);
  const CL = topo.map(c => [nomeCli(c.n), pct(c.c), n1(c.o)]);
  if (resto.length) CL.push(['<span style="color:' + C.fraco + '">Demais ' + resto.length +
    ' clientes</span>', pct(somaR / f.outlook), n1(somaR)]);
  const conc = tabela([{ t: 'Concentração por cliente' }, { t: 'Part.', a: 'r' }, { t: 'R$ mi', a: 'r' }],
    CL, ['Total', '100%', n1(f.outlook)]);

  return comp + gap + conv +
    '<div style="height:16px;font-size:1px;line-height:16px">&nbsp;</div>' + conc;
}

function blocoNN() {
  const wf = D.NN.wf || [];
  const dentro = wf.filter(w => !w.fora);
  const hold = wf.find(w => w.k === 'hold');
  const L = dentro.map(w => [esc(w.rot), String(w.n), n1(w.v / 1e6)]);
  if (hold) L.push([esc(hold.rot), String(hold.n), n1(hold.v / 1e6)]);
  const nAt = dentro.reduce((s, w) => s + w.n, 0) + (hold ? hold.n : 0);
  const vAt = dentro.reduce((s, w) => s + w.v, 0) + (hold ? hold.v : 0);
  /* ⚠️ A LINHA "Fora do pipeline: N oportunidades perdidas no ano" SAIU a pedido
     do Fábio (26/10/2026). A tabela promete o pipeline e fecha com o total do
     pipeline; o que já saiu dele não é parcela de nada que esteja aqui, e lido
     logo abaixo do total convidava a somar as duas coisas. `perdida` continua no
     `D.NN.wf` e devolver a linha é reabrir o `find`. */
  return tabela([{ t: 'Etapa' }, { t: 'Frentes', a: 'r' }, { t: 'R$ mi', a: 'r' }], L,
    ['Total do pipeline', String(nAt), n1(vAt / 1e6)]);
}

function blocoDOM() {
  const P = (D.PROJ_ORD || []).slice()
    .sort((a, b) => (b.out26 || 0) - (a.out26 || 0));
  const L = P.map(p => [
    esc(p.n) + ' <span style="color:' + C.fraco + '">· ' + esc(nomeCli(p.cli)) + '</span>',
    n1(p.hcAloc), n1(p.out26 / 1e6), n1(p.real / 1e6), n1((p.out26 - p.real) / 1e6)]);
  const sum = k => P.reduce((s, p) => s + (p[k] || 0), 0);
  return tabela([{ t: 'Projeto' }, { t: 'HC', a: 'r' }, { t: 'Outlook', a: 'r' },
                 { t: 'Realizado', a: 'r' }, { t: 'Saldo', a: 'r' }], L,
    ['Total dos ' + P.length + ' em execução', n1(sum('hcAloc')), n1(sum('out26') / 1e6),
     n1(sum('real') / 1e6), n1((sum('out26') - sum('real')) / 1e6)]);
}

function blocoDRH() {
  const q = D.QUADRO, fu = funilRampa(), vc = vagasCriticas();

  /* ⚠️ AS PARCELAS DO QUADRO TÊM DE FECHAR COM O TOTAL. O protótipo trazia
     "564 no quadro · 516 diretos · 474 CLTs · 88 estagiários", que são os
     números ANTIGOS escritos à mão no drh.js: 474+88 dá 562 e 516+50 dá 566,
     nenhum deles 564. O quadro de pessoal saiu dessa lista em 25/09/2026 e hoje
     vem da base de RH, onde as parcelas fecham. "Diretos" não existe nessa
     base — é por isso que ele não aparece aqui. */
  const quadro = '<div style="font-size:13px;color:' + C.ink2 + ';padding-bottom:10px">' +
    '<b style="color:' + C.ink + '">' + q.total + '</b> no quadro · ' +
    '<b style="color:' + C.ink + '">' + q.clts + '</b> CLTs · ' +
    '<b style="color:' + C.ink + '">' + q.estagiarios + '</b> estagiários' +
    (q.pesquisadores ? ' · <b style="color:' + C.ink + '">' + q.pesquisadores +
      '</b> pesquisadores' : '') + '</div>';

  /* ⚠️ OS TRÊS CARTÕES SÃO OS TRÊS PASSOS DO WORKFLOW DO PAINEL (Fábio,
     26/10/2026): "planejadas, abertas, fechadas", no lugar de "em andamento /
     antecipadas / fechadas no ano". O que havia era errado de duas maneiras:
     "em andamento" contava só `sit === 'Em andamento'` e deixava a ANTECIPADA
     de fora, embora ela esteja sendo trabalhada do mesmo jeito — ele apontou o
     número —, e "fechadas no ano" eram as 228 do ano inteiro ao lado de dois
     números de vagas em processo, três grandezas diferentes na mesma fileira.

     ⚠️ E A LINHA GANHOU TÍTULO, que é ressalva e não explicação: sem ele
     "fechadas 30" se lê como o fechamento do ano, que é oito vezes maior. */
  const P = passosRampa();
  const cards = (titulo, sub, itens) =>
    '<div style="font-family:' + FONTE + ';font-size:11px;font-weight:700;' +
    'letter-spacing:.05em;text-transform:uppercase;color:' + C.fraco +
    ';padding-bottom:' + (sub ? '2px' : '7px') + '">' + esc(titulo) + '</div>' +
    (sub ? '<div style="font-family:' + FONTE + ';font-size:11px;color:' + C.fraco +
      ';padding-bottom:7px">' + sub + '</div>' : '') +
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse"><tr>' +
    /* o fio da direita é o respiro entre cartões, na cor do papel — e ele NÃO
       sai no último, senão a fileira fica com uma borda solta à direita */
    itens.map((x, i) =>
      '<td class="col3" width="' + Math.floor(100 / itens.length) + '%" align="center" ' +
      'style="padding:7px 4px;font-family:' + FONTE + ';background:' + C.creme +
      (i === itens.length - 1 ? '' : ';border-right:3px solid ' + C.papel) + '">' +
      '<div style="font-size:20px;font-weight:700;color:' + C.ink + '">' + x[0] + '</div>' +
      '<div style="font-size:11px;color:' + C.ink3 + '">' + esc(x[1]) + '</div></td>').join('') +
    '</tr></table>';

  const tres = cards('Rampa em andamento',
    'Vagas dos projetos com rampa em processo — não é o acumulado do ano.',
    [[P.plan, 'planejadas'], [P.abertas, 'abertas'], [P.fech, 'fechadas']]) +
    /* ⚠️ A NOTA SÓ EXISTE QUANDO A SOMA NÃO FECHA — e ela fecha sozinha nas
       semanas em que toda vaga aberta tem mês orçado e nada foi encerrado. Fixa
       todo dia, repetiria o óbvio; ausente sempre, deixaria 101 ao lado de
       72 + 30 sem nada explicando os dois que sobram. */
    (P.plan === P.abertas + P.fech ? '' :
      '<div style="font-family:' + FONTE + ';font-size:11px;color:' + C.fraco +
      ';padding-top:5px">' +
      [P.semPlano ? P.semPlano + ' das ' + P.abertas + ' abertas não ' +
        (P.semPlano > 1 ? 'têm mês orçado e ficam' : 'tem mês orçado e fica') +
        ' fora das ' + P.plan + ' planejadas' : '',
       P.enc ? P.enc + (P.enc > 1 ? ' planejadas foram encerradas' : ' planejada foi encerrada') +
        ' sem contratação' : ''].filter(Boolean).join('; ') + '.</div>');

  /* ⚠️ O DESENHO É O DA REFERÊNCIA QUE ELE MANDOU (Fábio, 26/10/2026): rótulo à
     esquerda, trilho claro atravessando a largura toda e a barra CENTRADA
     dentro dele, com o número por dentro. A leitura é de afunilamento — cada
     degrau mais estreito que o de cima, convergindo para o meio —, que é o que
     o desenho anterior (barra encostada à esquerda, número fora) não dava.

     ⚠️ A LARGURA É PROPORCIONAL AO MAIOR, não ao total. O primeiro degrau ocupa
     o trilho inteiro e os outros são a fração dele; proporcional ao total, as
     três barras somariam o trilho e a figura deixaria de ser um funil.

     ⚠️ MAS A COR NÃO É A DA REFERÊNCIA, e isso é escolha registrada. Lá a
     rampa escurece de degrau em degrau — a cor diz só "mais fundo no funil".
     Aqui ela já SIGNIFICA alguma coisa: cinza, laranja e verde são as etapas da
     coluna C, as mesmas do painel e do .pptx de vagas do DRH. Trocá-las por um
     degradê faria a mesma etapa sair verde numa tela e marrom na outra, que é
     justamente o que o COR_FUNIL existe para impedir. Se ele quiser o degradê,
     é uma linha — e aí vale trocar nos três lugares.

     ⚠️ E AS CÉLULAS VAZIAS DOS LADOS LEVAM `font-size:0` E UM `&nbsp;`: sem o
     espaço o Outlook colapsa a célula e a barra desencosta do centro; sem o
     `font-size:0` ela ganha a altura da linha de texto. Com largura 0 a célula
     nem é desenhada — por isso o degrau cheio sai sem elas. */
  const maxN = Math.max(1, ...fu.etapas.map(e => e.n));
  const TRILHO = '#EFEBE6', ALT = 30;
  const vazia = p => p <= 0 ? '' : '<td width="' + p.toFixed(2) + '%" height="' + ALT +
    '" style="font-size:0;line-height:0">&nbsp;</td>';
  const degraus = '<div style="padding-top:16px">' +
    '<div style="font-family:' + FONTE + ';font-size:11px;font-weight:700;letter-spacing:.05em;' +
    'text-transform:uppercase;color:' + C.fraco +
    /* ⚠️ "vagas abertas" e não "vagas em processo" (Fábio, 26/10/2026). A
       população é a MESMA — `EM_PROCESSO`, que junta em andamento e antecipada;
       o que muda é o nome, e ele é o do passo do workflow do painel ("Vagas
       abertas"), onde esses mesmos 72 já aparecem. Dois nomes para a mesma
       população em telas que a mesma pessoa lê é o que a regra 4 proíbe. */
    ';padding-bottom:8px">Funil de rampa — vagas abertas</div>' +
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;font-family:' + FONTE + '">' +
    fu.etapas.map(e => {
      /* piso de 14%: um degrau de uma vaga ainda precisa caber o número */
      const p = Math.max(14, e.n / maxN * 100);
      const lado = (100 - p) / 2;
      return '<tr>' +
        '<td width="134" valign="middle" style="width:134px;padding:0 12px 6px 0;font-size:12.5px;' +
        'font-weight:700;color:' + C.ink + '">' + esc(e.r) + '</td>' +
        '<td valign="middle" style="padding:0 0 6px 0">' +
        '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
        'style="border-collapse:collapse"><tr><td bgcolor="' + TRILHO + '" style="padding:0">' +
        '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
        'style="border-collapse:collapse"><tr>' + vazia(lado) +
        '<td width="' + p.toFixed(2) + '%" height="' + ALT + '" align="center" bgcolor="' +
        corFunil(e.r) + '" style="height:' + ALT + 'px;line-height:' + ALT +
        'px;font-size:14px;font-weight:700;color:#ffffff">' + e.n + '</td>' +
        vazia(lado) + '</tr></table></td></tr></table></td></tr>';
    }).join('') + '</table>' +
    (fu.sem ? '<div style="font-family:' + FONTE + ';font-size:11px;color:' + C.fraco +
      ';padding-top:4px">' + fu.sem + ' sem etapa preenchida.</div>' : '') + '</div>';

  /* ⚠️ VAGAS CRÍTICAS = COLUNA Q, o mesmo que a subaba Vagas chama assim */
  /* ⚠️ A REQUISIÇÃO VAI JUNTO, em corpo menor. Sem ela a lista mostra o mesmo
     cargo duas vezes seguidas — "Líder Técnico AWS · Northwind" aparece duas
     vezes porque são duas posições distintas, e lado a lado isso se lê como
     linha duplicada. É o identificador por que o DRH chama a vaga, e o painel
     já o imprime pelo mesmo motivo. */
  /* ⚠️ A COLUNA "Cands." SAIU (Fábio, 26/10/2026). Ela trazia `v.vivos` — os
     candidatos ainda em jogo —, que é outra dimensão da vaga e exigia a legenda
     logo abaixo para ser entendida. Quando a saída para um mal-entendido é um
     texto explicando, o certo é tirar o que confunde: é a razão que tirou a
     coluna Complexidade da mesma tabela no painel, em 22/10. O campo continua no
     JSON e devolver a coluna é uma linha. */
  const LC = vc.lista.map(v => [
    esc(v.vaga || '—') + ' <span style="color:' + C.fraco + '">· ' +
    esc(nomeCli(v.cli)) + '</span>' +
    '<div style="font-size:10.5px;color:' + C.fraco + ';padding-top:1px">' +
    esc(v.req || 'sem requisição') +
    (v.sit === 'Antecipada' ? ' · antecipada' : '') + '</div>',
    esc(v.mod || '—')]);

  /* ⚠️ OS CARTÕES VÊM ANTES DA TABELA, e são o total mais um por cliente
     (pedido dele). O total é o primeiro de propósito: as parcelas por cliente
     têm de fechar com ele, e lado a lado isso se confere sem conta nenhuma.
     A ordem é a do volume, a mesma com que a tabela agrupa — duas ordens
     diferentes para a mesma lista fariam procurar a correspondência. */
  const clis = Object.keys(vc.porCli).sort((a, b) => vc.porCli[b] - vc.porCli[a] ||
    String(a).localeCompare(String(b), 'pt-BR'));
  const critCards = cards('Vagas críticas em processo', '',
    [[vc.lista.length, 'no total']].concat(clis.map(c => [vc.porCli[c], nomeCli(c)])));

  /* ⚠️ E A NOTA SAIU INTEIRA: "15 de 72 vagas em processo. A criticidade é a
     coluna que o DRH preenche na rampa… Cands. = candidatos ainda em jogo." O
     denominador virou cartão, a legenda perdeu o objeto junto com a coluna, e a
     procedência da criticidade está no rodapé de fontes. Nada na tela fica
     contraditório sem ela — que é a condição para uma nota poder sair. */
  const crit = '<div style="padding-top:18px">' + critCards +
    '<div style="height:10px;font-size:0;line-height:0">&nbsp;</div>' +
    tabela([{ t: 'Vaga' }, { t: 'Modalidade' }], LC) + '</div>';

  /* destaques do DRH: os PRÓXIMOS PASSOS do Staff_Template, como no slide.
     ⚠️ ELES SAEM DO MESMO DOCUMENTO DAS ÁREAS DE APOIO, então obedecem ao mesmo
     `STAFF_OK`: o `DRH_STAFF` mora no `drh.js`, que persiste entre semanas, e
     sem documento novo estas seriam as ações da semana passada anunciadas como
     as desta. Elas saem caladas porque, ao contrário da seção de apoio, não há
     aqui nenhum número que fique contraditório sem elas. */
  let dest = '';
  const st = STAFF_OK ? D.DRH_STAFF : null;
  if (st && st.topicos) {
    const pp = st.topicos.find(t => /pr[óo]ximo/i.test(t.t));
    if (pp && pp.itens && pp.itens.length) {
      dest = '<div style="padding-top:16px">' +
        '<div style="font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;' +
        'color:' + C.fraco + ';padding-bottom:6px">Próximas ações</div>' +
        pp.itens.slice(0, 5).map(i =>
          '<div style="font-size:12.5px;line-height:1.55;color:' + C.ink2 + ';padding-bottom:4px">' +
          '· ' + esc(i) + '</div>').join('') + '</div>';
    }
  }
  return quadro + tres + degraus + crit + dest;
}

/* ⚠️ AS ÁREAS DE APOIO SÃO AS DO STAFF_TEMPLATE, MENOS O DRH (Fábio,
   23/10/2026): ele tem seção própria logo acima, e repetido aqui diria duas
   vezes a mesma coisa. O DGR entra à parte — ele não vem do slide, vem da
   planilha Controle de SSJ, atualizada todo dia pela rotina diária.
   ⚠️ E ÁREA QUE NÃO ENTREGOU É NOMEADA, não omitida: nesta semana o AIP veio
   com as três caixas em branco e o DTI não veio no arquivo. Sumir com elas
   daria a impressão de que a lista cobre as cinco. */
const AREAS_STAFF = ['APC', 'ACM', 'AIP', 'DTI'];

/* ⚠️ OS BLOCOS DE STAFF PERSISTEM ENTRE SEMANAS, E O E-MAIL NÃO PODE HERDÁ-LOS.
   `apc.js`, `acm.js`, `dti.js` e o `DRH_STAFF` do `drh.js` ficam em dados/ e só
   são regravados quando o `gen_staff.py` roda — sem Staff_Template na semana,
   eles continuam sendo os da anterior. No PAINEL isso é o desenho (cada bloco
   leva a sua data no rodapé, regra 5); no E-MAIL não há rodapé por bloco, e o
   status da semana passada chegaria à diretoria sob o assunto desta.

   Decisão do Fábio (30/10/2026, a semana em que o documento não veio): *"no
   dash você pode manter o mesmo status da semana anterior e no weekly report
   não coloca nada"*. Então quem decide é a PRESENÇA DO ARQUIVO DA SEMANA, não
   um interruptor — na semana em que o documento voltar, o conteúdo volta
   sozinho e ninguém precisa lembrar de nada. */
function temStaffDaSemana() {
  try {
    const dir = path.join(W, '..', '..', 'Base de Dados', 'Semana ' + SEMANA);
    return fs.readdirSync(dir).some(n => /^Staff_Template/i.test(n));
  } catch (e) { return false; }
}
const STAFF_OK = temStaffDaSemana();

function blocoApoio() {
  const linhas = [];
  /* ⚠️ O DGR NÃO É STAFF e por isso fica: ele vem do Controle de SSJ, que a
     rotina diária baixa — é número desta semana, não herança. Tirá-lo junto
     esvaziaria a seção por um motivo que não é o dele. */
  const g = D.DGR;
  if (g) {
    linhas.push(['DGR', g.total + ' contratos e convênios em andamento — ' +
      g.requerAcao + ' sob nossa responsabilidade e ' + g.aguardandoParceiro +
      ' aguardando o parceiro.']);
  }
  const vistas = {};
  (STAFF_OK ? (D.APOIO || []) : []).forEach(a => {
    const sig = String(a.nome || '').split(/[\s—-]/)[0].trim();
    vistas[sig] = true;
    const st = (a.topicos || []).find(t => /status/i.test(t.t));
    const itens = (st && st.itens || []).filter(i => String(i || '').trim());
    linhas.push([sig, itens.slice(0, 3).map(esc).join(' · ') || '—']);
  });
  const faltam = AREAS_STAFF.filter(s => !vistas[s]);
  let h = '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse;font-family:' + FONTE + '">';
  linhas.forEach(l => {
    h += '<tr>' +
      '<td width="58" valign="top" style="padding:7px 10px 7px 0;font-size:11px;font-weight:700;' +
      'letter-spacing:.05em;color:' + C.laranja + ';border-bottom:1px solid #F2F0EC">' + l[0] + '</td>' +
      '<td valign="top" style="padding:7px 0;font-size:12.5px;line-height:1.55;color:' + C.ink2 +
      ';border-bottom:1px solid #F2F0EC">' + l[1] + '</td></tr>';
  });
  h += '</table>';
  /* ⚠️ AS DUAS AUSÊNCIAS NÃO SÃO A MESMA COISA, e a frase diz qual é. "Sem
     reporte: AIP" quer dizer que o documento veio e aquela área não preencheu;
     sem documento nenhum, nomear as quatro atribuiria a cada uma uma omissão
     que foi do arquivo. Omitir as duas frases é que não dá: a seção encolheria
     para uma linha de DGR e quem lê concluiria que as outras deixaram de
     existir (regra 4). */
  if (!STAFF_OK) {
    h += '<div style="font-size:11px;color:' + C.fraco + ';padding-top:7px">' +
      'O documento de staff não foi entregue nesta semana — ' +
      AREAS_STAFF.join(', ') + ' sem reporte.</div>';
  } else if (faltam.length) {
    h += '<div style="font-size:11px;color:' + C.fraco + ';padding-top:7px">' +
      'Sem reporte nesta semana: ' + faltam.join(', ') + '.</div>';
  }
  return h;
}

/* ⚠️ A DATA DO FATURAMENTO SAI DO dados/datas.js, que é quem a rotina escreve —
   não do último ponto do pe_hist. Os dois podem divergir: o pe_hist varre as
   pastas e pode já ter um arquivo que o fat.js ainda não leu (aconteceu em
   23/10/2026, com a planilha das 19:17 entrando na série antes da remontagem).
   Dizer no rodapé uma data que não é a do número é a regra 5 pelo avesso.
   Lido aqui, sem tocar no ppt/data.js, que o briefing não altera. */
function dataFat() {
  try {
    const vm = require('vm');
    const ctx = { Date }; ctx.globalThis = ctx;
    vm.createContext(ctx);
    const src = fs.readFileSync(W + path.join('dados', 'datas.js'), 'utf8');
    vm.runInContext(src.split('/*@TODAY*/')[0] +
      ';globalThis.__F = typeof DATA_FAT !== "undefined" ? DATA_FAT : null;', ctx);
    return ctx.__F;
  } catch (e) { return null; }
}

function rodape(dt) {
  const df = dataFat();
  const partes = [
    (D.FAT_FONTE ? 'Faturamento: cubo ' + D.FAT_FONTE.catalogo
                 : 'Faturamento: MANAUS PROJETOS OPORTUNIDADES') + (df ? ' de ' + df.slice(0, 5) : ''),
    'Novos Negócios: ' + esc(D.NN.base || 'Jira, projeto NNM'),
    'DOM: PEA Incentivados',
    'DRH: Planilha de Rampa de ' + dbr(RAMPA.meta.dataBase),
    'Quadro: ' + esc(D.QUADRO.arquivo || 'base de RH'),
    'DGR: Controle de SSJ',
  ];
  const base = dt ? 'Variação comparada à extração de <b>' + dbr(dt.base) +
    '</b>, a última anterior a segunda-feira desta semana.' :
    'Sem extração anterior a esta semana na série — nenhuma variação foi calculada.';
  return '<tr><td style="padding:20px 24px 24px 24px;font-family:' + FONTE +
    ';font-size:10.5px;line-height:1.65;color:' + C.fraco +
    ';border-top:1px solid ' + C.linha + '">' +
    '<b>Fontes.</b> ' + partes.join(' · ') + '.<br>' + base +
    ' Valores em R$ milhões.<br>' +
    'Gerado automaticamente das mesmas bases do dashboard.' +
    (COM_LINK ? ' <a href="' + URL_PAINEL + '" style="color:' + C.laranja + '">Abrir o painel</a>' : '') +
    '</td></tr>';
}

/* ═══ A VARIANTE INFOGRÁFICO ════════════════════════════════════════════════
   Blocos 1 a 5. Mesma apuração, outro desenho. */

/* ⚠️ A SÉRIE É O ÚLTIMO PONTO DE CADA SEMANA, e a janela são as 12 ÚLTIMAS
   (Fábio, 24/10/2026). Oito, como o protótipo, caberia melhor — mas em dezembro
   o gráfico começaria em outubro, e o pico da Semana 41 que a frase do "o que
   mudou" cita já teria saído da figura antes de sair do texto.

   ⚠️ E O PONTO COM OUTLOOK ZERO VIRA `null`, não some. Zero ali quer dizer
   "não informado" — a planilha da Semana 34 não traz outlook do exercício —, e
   plotar zero faria a linha despencar até o chão. A semana fica no eixo, sem
   ponto e sem linha ligando os vizinhos. Semana sem extração nenhuma (a 37)
   não existe na série e portanto não aparece: são coisas diferentes, e o
   rodapé do bloco diz as duas. */
const JANELA = 12;
function serieSemanas() {
  const ult = {};
  (HIST.pontos || []).forEach(p => { ult[p.semana] = p; });
  const todas = Object.keys(ult).map(s => {
    const p = ult[s], a = vAno(p);
    const v = a && a.outlook ? a.outlook : null;
    /* ⚠️ O CONTRATADO (YtD) ENTRA COMO SÉRIE PRÓPRIA desde 26/10/2026 — é o
       "Realizado" do gráfico do SG&A. Mesma regra do outlook: zero ali quer
       dizer "a planilha daquela data não traz", não "faturamento zero". */
    const y = a && a.ytd ? a.ytd : null;
    return { rot: s.replace(/^Semana\s*/i, 'S'), semana: s, data: p.data, v: v, y: y,
             zerado: !!(a && !a.outlook) };
  });
  const janela = todas.slice(-JANELA);
  return { janela: janela, todas: todas,
           zerados: janela.filter(x => x.zerado).map(x => x.rot) };
}

/* ⚠️ ESTA BARRA MOSTRA O CONTRATADO E O GAP, não o premissado (Fábio,
   26/10/2026: "nesse gráfico mostra só o que está contratado e o gap").

   ⚠️ E ISSO TROCA O GAP JUNTO, obrigatoriamente. Contratado + gap PREMISSADO
   não dá a meta — sobram as conversões no meio —, então a barra passou a usar
   `gapFunil` (meta − contratado), que é a parcela que fecha com o que está ao
   lado dela. As duas parcelas somam exatamente a meta, e é isso que autoriza
   desenhá-las como uma barra só.
   O premissado não sumiu do e-mail: ele é o assunto inteiro da seção "Outlook
   premissado", logo abaixo, onde a decomposição mostra de onde vem a diferença.

   ⚠️ A VARIAÇÃO DA SEMANA ACOMPANHOU: era `dt.outlook` e virou `dt.ytd`. Um
   delta do premissado dentro de uma caixa que fala de contratado seria um
   número de outra medida com a aparência desta. */
function blocoMetaInfo(dt) {
  const f = D.FAT;
  const cob = Math.max(0, Math.min(1, f.ytdytg / f.meta));
  const d = dt ? dt.ytd : null;
  const seta = d != null && Math.abs(d) >= 0.005
    ? '<table role="presentation" cellpadding="0" cellspacing="0" border="0" ' +
      'style="margin-top:12px"><tr><td style="background:' +
      (d < 0 ? G.CORES.gapFraco : '#E3F0E4') + ';padding:5px 10px;font-size:12px;color:' +
      (d < 0 ? G.CORES.gap : G.CORES.soma) + ';font-weight:700">' +
      (d < 0 ? '&#9660;' : '&#9650;') + '&nbsp;R$ ' + n2(Math.abs(d)) +
      ' mi na semana</td><td style="padding-left:10px;font-size:12px;color:' + G.CORES.ink3 +
      '">' + pct(cob) + ' da meta contratada</td></tr></table>'
    : '<div style="margin-top:12px;font-size:12px;color:' + G.CORES.ink3 + '">' +
      pct(cob) + ' da meta contratada</div>';

  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="background:#FFF8F0;border:1px solid #F7D9B4"><tr><td style="padding:18px 20px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
    '<td style="font-size:11px;font-weight:700;color:#B96A08;letter-spacing:.8px;' +
    'text-transform:uppercase">Faturamento</td>' +
    '<td align="right" style="font-size:11px;color:' + G.CORES.fraco + '">meta R$ ' +
    n1(f.meta) + ' mi</td></tr></table>' +
    '<div style="padding-top:12px">' +
    G.barraEmpilhada([{ pct: cob * 100, cor: G.CORES.contratado },
                      { pct: (1 - cob) * 100, cor: G.CORES.gap }], 30) +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
    '<td style="padding-top:7px;font-size:12px;color:' + G.CORES.ink + '">' +
    '<b style="font-size:20px">R$ ' + n1(f.ytdytg) + ' mi</b>&nbsp; faturamento contratado</td>' +
    '<td align="right" style="padding-top:7px;font-size:12px;color:' + G.CORES.gap +
    /* ⚠️ O GAP GANHOU SOBRENOME porque agora há DOIS no mesmo e-mail: este,
       contra o contratado (o "gap de funil" do painel), e o da curva logo
       abaixo, contra o premissado — que o Fábio mandou chamar de "Gap
       Premissado" na legenda, no mesmo pedido. Separam-se por X mi e os dois
       imprimem "X" com uma casa: sem o nome, quem lê os dois conclui que um
       deles está errado (regra 4). O nome é o da origem, não um inventado aqui. */
    ';white-space:nowrap"><b>R$ ' + n1(f.gapFunil) + ' mi</b><br>' +
    '<span style="font-size:10.5px">gap de funil</span></td></tr></table></div>' +
    seta + '</td></tr></table>';
}

/* ⚠️ O DESENHO EM FAIXAS DE COR SAIU EM 26/10/2026, e o `G.linhas()` que o
   montava ficou sem chamador — ver a nota no topo dele. Quem desenha agora é o
   `report/grafico_linha.js`, com a estrutura do gráfico do SG&A: eixo, grade,
   rótulo por linha e três séries (meta tracejada, premissado, contratado).
   Pedido do Fábio: *"o gráfico que eu quero para mostrar a meta, o faturamento
   e o gap tem que ser a mesma estrutura do gráfico que há na aba SG&A"*. */
function blocoLinhas(embutir, arqLinha) {
  const s = serieSemanas();
  const ch = GL.montar(s.janela, D.FAT.meta,
    { alt: 'Meta ' + n1(D.FAT.meta) + ' mi, premissado ' + n1(D.FAT.outlook) +
           ' mi e contratado ' + n1(D.FAT.ytdytg) + ' mi, nas últimas ' +
           s.janela.length + ' semanas' });
  if (!ch) return '';

  /* a figura é gravada aqui porque é aqui que a série existe; o .ps1 a anexa
     como cid:linha, do mesmo jeito que a pizza */
  let src = '';
  if (arqLinha) {
    fs.mkdirSync(path.dirname(arqLinha), { recursive: true });
    fs.writeFileSync(arqLinha, ch.png);
    BYTES_LINHA = ch.png.length;
    /* ⚠️ O `cid:` TEM DE BATER COM O NOME QUE O enviar_briefing.ps1 PÕE em
       PR_ATTACH_CONTENT_ID. Nomes diferentes nos dois lados não dão erro
       nenhum: o anexo vai junto, escondido, e o leitor recebe um retângulo
       vazio no lugar da figura. */
    src = embutir ? 'data:image/png;base64,' + ch.png.toString('base64') : 'cid:curva';
  }

  /* ⚠️ SAÍRAM DAQUI, A PEDIDO DELE (26/10/2026): o subtítulo com a janela, a
     nota da escala e a semana sem outlook, e a frase da trajetória. A legenda
     do gráfico já nomeia cada série e a figura já mostra quais semanas têm
     ponto; o que era explicação virou ruído ao lado do desenho — é a quinta vez
     que ele pede para tirar texto corrido.
     ℹ️ O `ch.nota` e o `fraseTrajetoria` continuam calculados e ninguém os
     imprime: devolver qualquer um dos dois é uma linha. */
  return G.rotuloBloco('Evolução do faturamento', '') + ch.html(src);
}
let BYTES_LINHA = 0;

/* ⚠️ DESATIVADA EM 26/10/2026 — NINGUÉM A CHAMA. Ela saiu da tela junto com o
   subtítulo e a nota do gráfico, no pedido de tirar texto corrido. Fica porque
   é a única coisa que dizia algo que a figura NÃO diz — de quanto o gap se moveu
   desde o ponto mais apertado da janela —, e devolvê-la é uma linha.

   A frase era GERADA, como as do bloco "o que mudou": texto fixo embaixo de um
   gráfico vira mentira na semana seguinte e ninguém reabre um parágrafo para
   conferir. */
function fraseTrajetoriaDesativada(serie, meta) {
  const v = serie.filter(p => p.v != null);
  if (v.length < 2) return 'Série curta demais para comparar semanas.';
  const gaps = v.map(p => ({ rot: p.rot, g: meta - p.v }));
  const menor = gaps.reduce((a, b) => b.g < a.g ? b : a);
  const hoje = gaps[gaps.length - 1];
  /* ⚠️ A FRASE "a faixa laranja clara é o gap" SAIU em 26/10/2026. Ela existia
     porque o desenho anterior não tinha legenda; hoje a legenda nomeia a faixa
     com a própria amostra ao lado, e repetir isso em texto é a explicação que o
     Fábio já pediu quatro vezes para tirar. O que fica é o que a figura NÃO
     diz: de quanto o gap se moveu desde o ponto mais apertado da janela. */
  let f = '<b>O gap</b> esteve mais apertado na ' + menor.rot.replace('S', 'Semana ') +
       ' (R$ ' + n2(menor.g) + ' mi)';
  const dif = hoje.g - menor.g;
  if (Math.abs(dif) >= 0.05) {
    f += ' e está em R$ ' + n2(hoje.g) + ' mi — R$ ' + n2(Math.abs(dif)) + ' mi ' +
         (dif > 0 ? 'mais aberto' : 'mais fechado') + ' desde então.';
  } else {
    f += ' e segue praticamente ali.';
  }
  return f;
}

function blocoMudouInfo(dt, dc, bullet) {
  if (!dc || dc.erro || !dc.mov || !dc.mov.length) {
    /* sem a abertura por cliente o gráfico não tem o que mostrar: cai nas
       frases da versão texto, que continuam valendo — e é esta a versão que o
       e-mail traz numa semana parada, que é quando o marcador aparece */
    return G.rotuloBloco('O que mudou esta semana', '') + blocoMudou(frases(dt, dc), bullet);
  }
  const caiu = dt && dt.outlook < 0;
  const itens = dc.mov.slice(0, 6).map(m => ({ rot: nomeCli(m.n), v: m.d }));
  const dentro = dc.mov.filter(m => (m.d < 0) === !!caiu);
  const maior = dentro[0];
  const parte = maior && dt && dt.outlook
    ? Math.abs(maior.d / dt.outlook) : null;
  let leitura = '';
  if (maior) {
    leitura = '<b>' + nomeCli(maior.n) + ' responde por ' +
      (parte != null ? Math.round(parte * 100) + '% ' : 'a maior parte ') +
      'd' + (caiu ? 'a queda' : 'a alta') + '.</b>';
    const contra = dc.mov.filter(m => (m.d < 0) !== !!caiu);
    if (contra.length) {
      leitura += ' ' + contra.slice(0, 2).map(m => nomeCli(m.n)).join(' e ') +
        (contra.length > 1 ? ' foram no sentido oposto' : ' foi no sentido oposto') +
        ', sem compensar.';
    }
  }
  return G.rotuloBloco('O que explica ' + (caiu ? 'a queda' : 'a alta') + ' de R$ ' +
      n2(Math.abs(dt.outlook)) + ' mi',
      'Variação do premissado por cliente, contra a extração de ' + dbr(dt.base) + '.') +
    G.barrasDivergentes(itens) +
    (leitura ? '<div style="font-size:11.5px;color:#444;line-height:1.5;padding-top:9px">' +
      leitura + '</div>' : '');
}

/* ⚠️ A BARRA EMPILHADA MOSTRA O MESMO QUE A TABELA DA VERSÃO TEXTO, e a conta
   é conferida do mesmo jeito. As faixas de oportunidade e conversão somem
   visualmente — juntas dão R$ X contra um gap de X —, e é esse o
   recado; mas a nota embaixo precisa dizer, senão parece defeito de desenho. */
function blocoFatInfo() {
  const f = D.FAT;
  const opt = (f.opt || []).reduce((s, o) => s + o.y, 0);
  const nOpt = (f.opt || []).reduce((s, o) => s + o.n, 0);
  const conv = D.CONV_TOTAL;
  const gap = f.gapPremissado;
  const tot = f.meta;
  const seg = [
    { pct: f.projetos / tot * 100, cor: G.CORES.contratado },
    { pct: opt / tot * 100, cor: G.CORES.premissado },
    { pct: conv / tot * 100, cor: G.CORES.soma },
    { pct: gap / tot * 100, cor: G.CORES.gap },
  ];
  const lin = (cor, rot, sub, val, destaque) =>
    '<tr><td width="14" style="vertical-align:middle"><div style="width:9px;height:9px;' +
    'background:' + cor + ';font-size:0;line-height:0">&nbsp;</div></td>' +
    '<td style="padding:3px 0;color:' + (destaque ? G.CORES.gap : G.CORES.ink2) +
    (destaque ? ';font-weight:600' : '') + '">' + rot +
    (sub ? ' <span style="color:' + G.CORES.fraco + '">' + sub + '</span>' : '') + '</td>' +
    '<td align="right" style="padding:3px 0;font-weight:700;color:' +
    (destaque ? G.CORES.gap : G.CORES.ink) + '">' + n2(val) + '</td></tr>';

  /* ⚠️ O SUBTÍTULO DA LINHA DE OPORTUNIDADES É O TEXTO QUE ELE ESCREVEU
     (26/10/2026): era "26 linhas · 1 a 100%, 3 a 90-95%, 22 a 0-90%", virou
     "opts 100%, 90-95% e 0-90%" e no mesmo dia perdeu o "opts" — a linha já se
     chama "Oportunidades" ao lado. Perde-se a contagem por faixa; o que fica é
     a lista das faixas que compõem a linha. Não é derivado de nada — é rótulo. */
  const faixas = '100%, 90-95% e 0-90%';
  const soma = f.projetos + opt + conv;
  const difer = soma - f.outlook;

  return G.rotuloBloco('Como o premissado se compõe — e o que falta (em R$ milhões)', '') +
    G.barraEmpilhada(seg, 26) +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="margin-top:9px;font-size:12px;border-collapse:collapse">' +
    lin(G.CORES.contratado, 'Projetos contratados', '', f.projetos) +
    lin(G.CORES.premissado, 'Oportunidades', faixas, opt) +
    lin(G.CORES.soma, 'Conversões que somam ao ano',
        (D.CONV_SOMA || []).map(c => nomeCli(c.n)).join(' e '), conv) +
    lin(G.CORES.gap, 'Gap para a meta', '', gap, true) +
    '<tr><td colspan="2" style="padding:7px 0 0;border-top:1px solid #ececec;color:' +
    G.CORES.ink + ';font-weight:700">Meta ' + ANO + '</td>' +
    '<td align="right" style="padding:7px 0 0;border-top:1px solid #ececec;' +
    'font-weight:700;color:' + G.CORES.ink + '">' + n2(f.meta) + '</td></tr></table>' +
    /* ⚠️ O QUE FICA É SÓ O AVISO DE PARCELA QUE NÃO FECHA, e ele só aparece
       quando não fecha. A nota de rodapé ("Em R$ milhões. Reparar no tamanho
       das faixas laranja e verde…") saiu a pedido do Fábio (26/10/2026): o
       "em R$ milhões" subiu para o título da seção no mesmo lote, e o resto era
       a figura explicada por extenso — a barra já mostra que laranja e verde
       somem ao lado do vermelho. Sexta vez que ele pede para tirar texto. */
    (Math.abs(difer) >= 0.005
      ? '<div style="font-size:12px;color:' + G.CORES.gap + ';padding-top:6px">' +
        '&#9888; As parcelas somam R$ ' + n2(soma) + ' mi e o premissado diz R$ ' +
        n2(f.outlook) + ' mi.</div>' : '');
}
/* ⚠️ DESATIVADO EM 26/10/2026 — ninguém o chama. Ele existia só para a nota de
   rodapé desta seção ("cerca de um terço do gap"), que saiu junto. */
function ordinalDesativado(r) {
  const n = Math.round(r);
  return n <= 2 ? 'meio' : n <= 3 ? 'terço' : n <= 4 ? 'quarto' : n <= 5 ? 'quinto' :
         n <= 10 ? 'décimo' : ('avos de ' + n);
}

/* ⚠️ A PIZZA É A ÚNICA IMAGEM, e nenhum número depende dela: cliente,
   percentual e valor saem na tabela ao lado, com a linha de total. Quem
   bloquear imagens perde o círculo e não perde um número.
   ⚠️ E NO ENVIO ELA VAI COMO CID, não como data: URI — o Outlook desktop não
   renderiza data:. O `src` sai como cid:pizza e o enviar_briefing.ps1 anexa o
   PNG com PR_ATTACH_CONTENT_ID. Para abrir no navegador, `--embutir` troca por
   data: URI, que é como o protótipo funciona. */
function blocoPizza(embutir, arqPizza) {
  const f = D.FAT;
  const fat = PIZZA.fatiasDe(D, 5);
  const src = embutir && arqPizza && fs.existsSync(arqPizza)
    ? 'data:image/png;base64,' + fs.readFileSync(arqPizza).toString('base64')
    : 'cid:pizza';
  const alt = 'Pizza: ' + fat.map(x => nomeCli(x.n) + ' ' + pct(x.pct)).join(', ') + '.';
  const cab = t => '<td align="right" style="padding:0 0 4px;font-size:10px;color:' +
    G.CORES.fraco + ';text-transform:uppercase;letter-spacing:.4px">' + t + '</td>';
  const linhasL = fat.map((x, i) =>
    '<tr><td width="13" style="vertical-align:middle;padding:3px 0">' +
    '<div style="width:9px;height:9px;background:' + x.cor + ';font-size:0;line-height:0">&nbsp;</div></td>' +
    '<td style="padding:3px 0 3px 6px;font-size:12px;color:' + (i === 0 ? G.CORES.ink : G.CORES.ink2) +
    ';font-weight:' + (i === 0 ? 700 : 400) + '">' + esc(nomeCli(x.n)) + '</td>' +
    '<td align="right" style="padding:3px 0;font-size:12px;color:' +
    (i === 0 ? G.CORES.ink : G.CORES.ink2) + ';font-weight:' + (i === 0 ? 700 : 600) + '">' +
    pct(x.pct) + '</td>' +
    '<td align="right" width="58" style="padding:3px 0;font-size:12px;color:' + G.CORES.fraco +
    '">' + n2(x.v) + '</td></tr>').join('');

  /* ⚠️ O TOTAL É O PREMISSADO, e ele FECHA com a soma das fatias — conferido:
     a soma dos `o` de FAT.clientes dá exatamente FAT.outlook. O protótipo
     rotulava X como "faturamento premissado", mas X é o CONTRATADO;
     a diferença são justamente as conversões. Dois números com o mesmo nome em
     telas diferentes é o que mata o formato numa reunião. */
  const somaF = fat.reduce((s, x) => s + x.v, 0);
  const aviso = Math.abs(somaF - f.outlook) >= 0.005
    ? '<div style="font-size:12px;color:' + G.CORES.gap + ';padding-top:6px">&#9888; ' +
      'As fatias somam R$ ' + n2(somaF) + ' mi e o premissado diz R$ ' + n2(f.outlook) +
      ' mi.</div>' : '';

  return G.rotuloBloco('Concentração por cliente', '') +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse"><tr>' +
    '<td width="176" valign="middle" align="center" style="padding:0 16px 0 0">' +
    '<img src="' + src + '" width="168" height="168" alt="' + esc(alt) +
    '" style="display:block;width:168px;height:168px;border:0;outline:none"></td>' +
    '<td valign="middle">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    'style="border-collapse:collapse">' +
    '<tr><td colspan="2" style="padding:0 0 4px;font-size:10px;color:' + G.CORES.fraco +
    ';text-transform:uppercase;letter-spacing:.4px">Cliente</td>' + cab('%') + cab('R$ mi') + '</tr>' +
    linhasL +
    '<tr><td colspan="2" style="padding:7px 0 0;border-top:1px solid #ececec;font-size:12px;color:' +
    G.CORES.ink + ';font-weight:700">Faturamento premissado</td>' +
    '<td align="right" style="padding:7px 0 0;border-top:1px solid #ececec;font-size:12px;color:' +
    G.CORES.ink + ';font-weight:700">100,0%</td>' +
    '<td align="right" style="padding:7px 0 0;border-top:1px solid #ececec;font-size:12px;color:' +
    G.CORES.ink + ';font-weight:700">' + n2(f.outlook) + '</td></tr>' +
    '</table></td></tr></table>' + aviso;
}

/* ── montagem ────────────────────────────────────────────────────────────── */
function montar(opts) {
  const o = opts || {};
  const dt = deltaTotais();
  const dc = dt ? deltaPorCliente() : null;
  const F = frases(dt, dc);

  /* ⚠️ OS BLOCOS 6 A 9 SÃO OS MESMOS NAS DUAS VERSÕES — literalmente a mesma
     função. Novos Negócios, DOM, DRH e Áreas de apoio ficam em tabela porque
     ali o leitor quer conferir número linha a linha. Gráfico só onde ele diz
     algo que a tabela não diz. */
  const comuns =
    /* ⚠️ A NOTA DE NN ENCOLHEU (Fábio, 26/10/2026): "8 das 36 frentes ativas
       ainda estão sem valor estimado — o total real é maior" virou "8 frentes
       ativas ainda estão sem valor estimado". A ressalva continua inteira: o
       que ela precisa dizer é que o total da tabela está subestimado, e isso a
       frase curta já diz. O denominador e a conclusão eram o que sobrava. */
    secao('Novos Negócios — pipeline', blocoNN(),
      D.NN.semValor ? D.NN.semValor + ' frentes ativas ainda estão sem valor estimado.' : '') +
    secao('DOM — projetos em execução', blocoDOM(),
      'Saldo = outlook do ano menos o realizado. O outlook do DOM no ano é R$ ' +
      n1(D.DOM_OUTLOOK_2026 / 1e6) + ' mi: a diferença são projetos já encerrados.') +
    secao('DRH', blocoDRH()) +
    secao('Áreas de apoio', blocoApoio());

  if (o.infografico) {
    const corpoI =
      '<tr><td style="padding:0 28px">' + blocoMetaInfo(dt) + '</td></tr>' +
      '<tr><td style="padding:26px 28px 0">' + blocoLinhas(o.embutir, o.arqLinha) + '</td></tr>' +
      '<tr><td style="padding:26px 28px 0">' + blocoMudouInfo(dt, dc, o.bullet) + '</td></tr>' +
      /* ⚠️ "Outlook Premissado" e não "Faturamento" (Fábio, 26/10/2026): o nome
         "Faturamento" passou para a caixa do topo, que agora mostra o
         CONTRATADO contra a meta. Esta seção é a decomposição do premissado e a
         concentração por cliente — dois blocos com o mesmo nome no mesmo e-mail
         fariam o leitor procurar a diferença onde não há. */
      '<tr><td style="padding:28px 28px 0">' + G.tituloSecao('Outlook Premissado') +
        '<div style="height:14px;font-size:0;line-height:0">&nbsp;</div>' +
        blocoFatInfo() +
        '<div style="height:22px;font-size:0;line-height:0">&nbsp;</div>' +
        blocoPizza(o.embutir, o.arqPizza) + '</td></tr>' +
      comuns;
    return { html: envelope(corpoI, dt), dt: dt, dc: dc, F: F };
  }

  const corpo =
    secao('O ano contra a meta', blocoMeta(dt)) +
    secao('O que mudou esta semana', blocoMudou(F)) +
    secao('Faturamento', blocoFat()) +
    secao('Novos Negócios — pipeline', blocoNN(),
      D.NN.semValor ? D.NN.semValor + ' das ' + D.NN.ativas +
        ' frentes ativas ainda estão sem valor estimado — o total real é maior.' : '') +
    secao('DOM — projetos em execução', blocoDOM(),
      'Saldo = outlook do ano menos o realizado. O outlook do DOM no ano é R$ ' +
      n1(D.DOM_OUTLOOK_2026 / 1e6) + ' mi: a diferença são projetos já encerrados.') +
    secao('DRH', blocoDRH()) +
    secao('Áreas de apoio', blocoApoio());

  return { html: envelope(corpo, dt), dt: dt, dc: dc, F: F };
}

/* ⚠️ O ENVELOPE É O MESMO NAS DUAS VERSÕES. Cabeçalho, largura, media query e
   rodapé de fontes saem daqui: duas cópias divergiriam no dia do primeiro
   ajuste, e a diferença entre os formatos tem de ser só o miolo. */
function envelope(corpo, dt) {
  /* ⚠️ O <style> É ENHANCEMENT, E O LAYOUT NÃO DEPENDE DELE. O Outlook desktop
     renderiza com o motor do Word e ignora media query — e lá o e-mail continua
     exatamente como está, nos 600px fixos do atributo `width`. Quem respeita a
     regra é o cliente de celular (Gmail, Outlook mobile), onde sem ela a tabela
     não reflui e a leitura vira zoom-out: medido em 390px de viewport, a página
     pedia 620px de rolagem horizontal.
     Nada aqui carrega conteúdo; tirar o bloco inteiro não muda um número. */
  const resp = '<style type="text/css">@media only screen and (max-width:620px){' +
    '.wrap{width:100%!important}' +
    '.pad{padding-left:14px!important;padding-right:14px!important}' +
    '.col3{display:block!important;width:100%!important;padding-bottom:10px!important}' +
    '}</style>';
  return '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Weekly Report — Semana ' + SEMANA + '</title>' + resp + '</head>' +
    /* ⚠️ A FONTE É DECLARADA EM TODO NÍVEL QUE CARREGA TEXTO, e não só no body.
       O motor do Word NÃO herda `font-family` para dentro de tabela aninhada
       com confiança: um bloco sairia em Poppins e o vizinho em Times New Roman,
       que é o padrão dele. É por isso que a pilha aparece repetida. */
    '<body style="margin:0;padding:0;background:#F1EFEA;font-family:' + FONTE + '">' +
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F1EFEA"><tr>' +
    '<td align="center" style="padding:18px 10px">' +
    '<table class="wrap" width="' + LARG + '" cellpadding="0" cellspacing="0" border="0" ' +
    'style="width:' + LARG + 'px;max-width:100%;background:' + C.papel + ';border:1px solid ' +
    C.linha + ';font-family:' + FONTE + '">' +
    '<tr><td style="height:4px;background:' + C.laranja + ';font-size:0;line-height:0">&nbsp;</td></tr>' +
    '<tr><td style="padding:20px 24px 4px 24px;font-family:' + FONTE + '">' +
    '<div style="font-size:17px;font-weight:700;color:' + C.ink + '">Weekly Report — Orion</div>' +
    '<div style="font-size:12px;color:' + C.ink3 + ';padding-top:2px">Semana ' + SEMANA +
    ' · ' + dm(SEG) + ' a ' + dm(SEX) + '</div></td></tr>' +
    corpo + rodape(dt) +
    '</table></td></tr></table></body></html>';
}

/* ── saída ───────────────────────────────────────────────────────────────── */
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };

/* as duas figuras só existem na variante que as usa — na versão texto não há
   imagem nenhuma */
let ARQ_PIZZA = null, ARQ_LINHA = null, ARQ_BULLET = null;
if (INFOGRAFICO) {
  ARQ_PIZZA = arg('--pizza') || path.join(__dirname, 'saida', 'pizza_s' + SEMANA + '.png');
  try {
    PIZZA.gerar(D, ARQ_PIZZA, 5);
  } catch (e) {
    console.log('⚠  a pizza nao foi gerada: ' + (e.message || e));
    ARQ_PIZZA = null;
  }
  /* a curva é gravada DENTRO do blocoLinhas, porque é lá que a série existe */
  ARQ_LINHA = arg('--curva') || path.join(__dirname, 'saida', 'curva_s' + SEMANA + '.png');

  /* ⚠️ O MARCADOR É UMA IMAGEM SÓ, referenciada em todos os tópicos. Ele não
     depende de dado nenhum, mas é gerado junto com as outras duas para o .ps1
     ter um lugar só de onde anexar — e para o desenho não virar um arquivo
     binário versionado à mão. */
  ARQ_BULLET = arg('--bullet') || path.join(__dirname, 'saida', 'bullet.png');
  try {
    fs.mkdirSync(path.dirname(ARQ_BULLET), { recursive: true });
    fs.writeFileSync(ARQ_BULLET, BULLET.montar({ lado: 9 }).png);
  } catch (e) {
    console.log('⚠  o marcador nao foi gerado: ' + (e.message || e));
    ARQ_BULLET = null;
  }
}
const r = montar({ infografico: INFOGRAFICO,
                   /* `--embutir` troca o cid: por data: URI, para abrir no
                      navegador. No e-mail de verdade vale o cid: — o Outlook
                      desktop não renderiza data: URI. */
                   embutir: process.argv.includes('--embutir'),
                   arqPizza: ARQ_PIZZA, arqLinha: ARQ_LINHA,
                   bullet: !ARQ_BULLET ? null
                     : process.argv.includes('--embutir')
                       ? 'data:image/png;base64,' + fs.readFileSync(ARQ_BULLET).toString('base64')
                       : 'cid:bullet' });

if (process.argv.includes('--dados')) {
  console.log('Semana ' + SEMANA + ' · ' + dm(SEG) + ' a ' + dm(SEX));
  console.log('base de comparação: ' + (BASE ? BASE.data + '  (' + BASE.arquivo + ')' : 'nenhuma'));
  if (r.dt) console.log('delta ytd ' + s2(r.dt.ytd) + ' · delta premissado ' + s2(r.dt.outlook));
  if (r.dc && r.dc.erro) console.log('causa por cliente: ' + r.dc.erro);
  else if (r.dc) console.log('causa por cliente: ' +
    r.dc.mov.map(m => m.n + ' ' + s2(m.d)).join(' · '));
  console.log('');
  r.F.forEach(f => console.log((f.mao ? '[à mão] ' : '[gerada] ') + f.t));
  console.log('');
  const vc = vagasCriticas();
  console.log('vagas críticas: ' + vc.lista.length + ' de ' + vc.proc + ' em processo · ' +
    Object.keys(vc.porCli).map(c => c + ' ' + vc.porCli[c]).join(', '));
  const fu = funilRampa();
  console.log('funil (coluna C): ' + fu.etapas.map(e => e.r + ' ' + e.n).join(' · ') +
    (fu.sem ? ' · sem etapa ' + fu.sem : ''));
  console.log('quadro: ' + D.QUADRO.total + ' = ' + D.QUADRO.clts + ' CLTs + ' +
    D.QUADRO.estagiarios + ' estagiários');
} else {
  const saida = arg('--saida') || path.join(__dirname, 'saida',
    'briefing_s' + SEMANA + (INFOGRAFICO ? '_infografico' : '') + '.html');
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, r.html, 'utf8');
  const kb = Math.round(r.html.length / 1024);
  console.log('gravado: ' + saida + '  (' + kb + ' KB)');
  console.log('semana ' + SEMANA + ' · base de comparação ' +
    (BASE ? dbr(BASE.data) : 'nenhuma') + ' · ' + r.F.length + ' frases' +
    (INFOGRAFICO ? ' · infográfico' : ''));
  if (ARQ_PIZZA) console.log('pizza  : ' + ARQ_PIZZA);
  if (ARQ_LINHA && BYTES_LINHA) console.log('curva  : ' + ARQ_LINHA +
    '  (' + Math.round(BYTES_LINHA / 1024) + ' KB)');
  if (ARQ_BULLET) console.log('bullet : ' + ARQ_BULLET +
    '  (' + fs.statSync(ARQ_BULLET).size + ' bytes)');
  /* ⚠️ O GMAIL CORTA O E-MAIL ACIMA DE ~102 KB e esconde o fim atrás de um
     "[Mensagem truncada]". O peso aqui é o do HTML; as duas figuras vão como
     anexo e não entram nesta conta, mas o base64 de um data: URI entraria. */
  if (kb > 95) console.log('⚠  ' + kb + ' KB — perto do corte de 102 KB do Gmail.');
  if (r.dc && r.dc.erro) console.log('⚠  causa por cliente nao abriu: ' + r.dc.erro);
}
