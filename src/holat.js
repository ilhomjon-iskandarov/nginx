'use strict';

const fs = require('fs');
const path = require('path');
const { HOLAT_PAPKA } = require('./tizim');

const FAYL = path.join(HOLAT_PAPKA, 'saytlar.json');

function oqi() {
  try {
    const h = JSON.parse(fs.readFileSync(FAYL, 'utf8'));
    if (h && typeof h.saytlar === 'object' && h.saytlar) return h;
  } catch {}
  return { versiya: 1, saytlar: {} };
}

function saqla(h) {
  fs.mkdirSync(HOLAT_PAPKA, { recursive: true });
  fs.writeFileSync(FAYL, JSON.stringify(h, null, 2) + '\n', 'utf8');
}

function saytSaqla(sayt) {
  const h = oqi();
  h.saytlar[sayt.domain] = sayt;
  saqla(h);
}

function saytOchir(domain) {
  const h = oqi();
  delete h.saytlar[domain];
  saqla(h);
}

module.exports = { FAYL, oqi, saqla, saytSaqla, saytOchir };
