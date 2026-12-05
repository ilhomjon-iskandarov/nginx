'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const WIN = process.platform === 'win32';

const HOLAT_PAPKA =
  process.env.NGINXUZ_HOLAT ||
  (WIN ? path.join(process.env.ProgramData || 'C:\\ProgramData', 'nginxuz') : '/etc/nginxuz');

function ishga(bin, args = [], opts = {}) {
  const r = spawnSync(bin, args, { encoding: 'utf8', windowsHide: true, ...opts });
  let chiqish = `${r.stdout || ''}${r.stderr || ''}`.trim();
  if (r.error) chiqish = `${chiqish}\n${r.error.message}`.trim();
  return { ok: !r.error && r.status === 0, chiqish };
}

function top(nom, qoshimcha = []) {
  const fayl = WIN ? `${nom}.exe` : nom;
  const papkalar = (process.env.PATH || '')
    .split(path.delimiter)
    .filter(Boolean)
    .concat(WIN ? [] : ['/usr/sbin', '/usr/local/sbin', '/sbin', '/usr/local/bin', '/usr/bin'])
    .concat(qoshimcha);
  for (const p of papkalar) {
    const t = path.join(p, fayl);
    try {
      if (fs.statSync(t).isFile()) return t;
    } catch {}
  }
  return null;
}

function rootmi() {
  return WIN || (typeof process.getuid === 'function' && process.getuid() === 0);
}

function yoz(fayl, matn) {
  fs.mkdirSync(path.dirname(fayl), { recursive: true });
  fs.writeFileSync(fayl, matn, 'utf8');
}

function hash(matn) {
  return crypto.createHash('sha256').update(matn, 'utf8').digest('hex');
}

function faylHash(fayl) {
  try {
    return hash(fs.readFileSync(fayl, 'utf8'));
  } catch {
    return null;
  }
}

function zaxira(fayl) {
  if (!fs.existsSync(fayl)) return null;
  const vaqt = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const manzil = path.join(HOLAT_PAPKA, 'zaxira', `${path.basename(fayl)}.${vaqt}`);
  fs.mkdirSync(path.dirname(manzil), { recursive: true });
  fs.copyFileSync(fayl, manzil);
  return manzil;
}

function yolNorm(p) {
  const s = String(p).replace(/\\/g, '/');
  return WIN ? s.toLowerCase() : s;
}

module.exports = { WIN, HOLAT_PAPKA, ishga, top, rootmi, yoz, hash, faylHash, zaxira, yolNorm };
