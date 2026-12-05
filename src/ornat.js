'use strict';

const { spawnSync } = require('child_process');
const { WIN, top } = require('./tizim');

const MENEJERLAR = [
  { nom: 'apt-get', oldin: ['update'], ornat: ['install', '-y'] },
  { nom: 'dnf', ornat: ['install', '-y'] },
  { nom: 'yum', ornat: ['install', '-y'] },
  { nom: 'zypper', ornat: ['--non-interactive', 'install'] },
  { nom: 'pacman', ornat: ['-S', '--noconfirm'] },
  { nom: 'apk', ornat: ['add'] },
];

function menejer() {
  if (WIN) return null;
  for (const m of MENEJERLAR) {
    const bin = top(m.nom);
    if (bin) return { ...m, bin };
  }
  return null;
}

function buyruq(paket, m = menejer()) {
  if (!m) return null;
  return `sudo ${m.nom} ${m.ornat.join(' ')} ${paket}`;
}

function ornat(paket, m = menejer()) {
  if (!m) return false;
  const env = { ...process.env, DEBIAN_FRONTEND: 'noninteractive' };
  if (m.oldin) spawnSync(m.bin, m.oldin, { stdio: 'inherit', env });
  const r = spawnSync(m.bin, [...m.ornat, paket], { stdio: 'inherit', env });
  if (r.status !== 0) return false;

  const systemctl = paket === 'nginx' ? top('systemctl') : null;
  if (systemctl) spawnSync(systemctl, ['enable', '--now', 'nginx'], { stdio: 'ignore' });
  return true;
}

module.exports = { menejer, buyruq, ornat };
