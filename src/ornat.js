'use strict';

const { spawnSync } = require('child_process');
const { WIN, top } = require('./tizim');

const MENEJERLAR = [
  { nom: 'apt-get', nginx: ['nginx'], oldin: ['update'], ornat: ['install', '-y'] },
  { nom: 'dnf', nginx: ['nginx'], ornat: ['install', '-y'] },
  { nom: 'yum', nginx: ['nginx'], ornat: ['install', '-y'] },
  { nom: 'zypper', nginx: ['nginx'], ornat: ['--non-interactive', 'install'] },
  { nom: 'pacman', nginx: ['nginx'], ornat: ['-S', '--noconfirm'] },
  { nom: 'apk', nginx: ['nginx'], ornat: ['add'] },
];

function menejer() {
  if (WIN) return null;
  for (const m of MENEJERLAR) {
    const bin = top(m.nom);
    if (bin) return { ...m, bin };
  }
  return null;
}

function buyruq(m = menejer()) {
  if (!m) return null;
  return `sudo ${m.nom} ${m.ornat.join(' ')} ${m.nginx.join(' ')}`;
}

function ornat(m = menejer()) {
  if (!m) return false;
  const env = { ...process.env, DEBIAN_FRONTEND: 'noninteractive' };
  if (m.oldin) spawnSync(m.bin, m.oldin, { stdio: 'inherit', env });
  const r = spawnSync(m.bin, [...m.ornat, ...m.nginx], { stdio: 'inherit', env });
  if (r.status !== 0) return false;

  const systemctl = top('systemctl');
  if (systemctl) spawnSync(systemctl, ['enable', '--now', 'nginx'], { stdio: 'ignore' });
  return true;
}

module.exports = { menejer, buyruq, ornat };
