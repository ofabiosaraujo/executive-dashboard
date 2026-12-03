/* Abre o navegador dos testes.

   O Chromium que o Playwright baixa não passa pela rede desta máquina
   ("Failed to download Chrome for Testing"), mas o Edge que já vem no Windows
   serve. Tenta o Chromium primeiro; não havendo, cai no Edge.
   PW_CANAL força um canal (ex.: PW_CANAL=chrome). */
const { chromium } = require('playwright');

module.exports = async function abrir(opcoes = {}) {
  if (process.env.PW_CANAL) {
    return chromium.launch({ ...opcoes, channel: process.env.PW_CANAL });
  }
  try {
    return await chromium.launch(opcoes);
  } catch (e) {
    return chromium.launch({ ...opcoes, channel: 'msedge' });
  }
};
