'use strict';

const fs = require('fs');
const https = require('https');
const { spawnSync } = require('child_process');
const { WIN, top, ishga, zaxira } = require('./tizim');

const MENEJERLAR = [
  { nom: 'apt-get', oldin: ['update'], ornat: ['install', '-y'], yangila: ['install', '-y', '--only-upgrade'] },
  { nom: 'dnf', ornat: ['install', '-y'], yangila: ['upgrade', '-y'] },
  { nom: 'yum', ornat: ['install', '-y'], yangila: ['update', '-y'] },
  { nom: 'zypper', ornat: ['--non-interactive', 'install'], yangila: ['--non-interactive', 'update'] },
  { nom: 'pacman', ornat: ['-S', '--noconfirm'], yangila: ['-S', '--noconfirm'] },
  { nom: 'apk', ornat: ['add'], yangila: ['add', '--upgrade'] },
];

const KALIT = '/usr/share/keyrings/nginxuz-nginx.asc';
const MANBA = '/etc/apt/sources.list.d/nginxuz-nginx.list';
const PIN = '/etc/apt/preferences.d/99-nginxuz-nginx';
const APT_SAQLA = ['-o', 'Dpkg::Options::=--force-confold', '-o', 'Dpkg::Options::=--force-confdef'];

const aptEnv = () => ({ ...process.env, DEBIAN_FRONTEND: 'noninteractive' });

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

function olib(manzil, ms = 8000) {
  return new Promise((hal) => {
    const req = https.get(manzil, { timeout: ms }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        hal(null);
        return;
      }
      let t = '';
      res.setEncoding('utf8');
      res.on('data', (d) => {
        if (t.length < 500000) t += d;
      });
      res.on('end', () => hal(t));
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => hal(null));
  });
}

function versiya(bin) {
  const m = ishga(bin, ['-v']).chiqish.match(/nginx\/(\d+\.\d+\.\d+)/);
  return m ? m[1] : null;
}

function kichik(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] < y[i];
  }
  return false;
}

async function songgiVersiya() {
  const sahifa = await olib('https://nginx.org/en/download.html');
  const m = sahifa && sahifa.match(/Stable version[\s\S]*?nginx-(\d+\.\d+\.\d+)/);
  return m ? m[1] : null;
}

function aptOila() {
  const os = {};
  try {
    for (const q of fs.readFileSync('/etc/os-release', 'utf8').split('\n')) {
      const m = q.match(/^([A-Z_]+)=(.*)$/);
      if (m) os[m[1]] = m[2].replace(/^"|"$/g, '');
    }
  } catch {
    return null;
  }
  const oxshash = ` ${os.ID_LIKE || ''} `;
  if (os.ID === 'ubuntu' && os.VERSION_CODENAME) return { oila: 'ubuntu', kod: os.VERSION_CODENAME };
  if (os.ID === 'debian' && os.VERSION_CODENAME) return { oila: 'debian', kod: os.VERSION_CODENAME };
  if (oxshash.includes(' ubuntu ') && os.UBUNTU_CODENAME) return { oila: 'ubuntu', kod: os.UBUNTU_CODENAME };
  if (oxshash.includes(' debian ') && os.DEBIAN_CODENAME) return { oila: 'debian', kod: os.DEBIAN_CODENAME };
  return null;
}

function rasmiyRepoOchir() {
  for (const f of [KALIT, MANBA, PIN]) {
    try {
      fs.unlinkSync(f);
    } catch {}
  }
}

async function rasmiyRepoQosh(m) {
  if (!m || m.nom !== 'apt-get') return false;
  const o = aptOila();
  if (!o) return false;
  const kalit = await olib('https://nginx.org/keys/nginx_signing.key');
  if (!kalit || !kalit.includes('BEGIN PGP PUBLIC KEY BLOCK')) return false;

  fs.mkdirSync('/usr/share/keyrings', { recursive: true });
  fs.writeFileSync(KALIT, kalit);
  fs.writeFileSync(MANBA, `deb [signed-by=${KALIT}] http://nginx.org/packages/${o.oila} ${o.kod} nginx\n`);
  fs.writeFileSync(PIN, 'Package: *\nPin: origin nginx.org\nPin-Priority: 900\n');
  ishga(m.bin, ['update'], { env: aptEnv() });

  const aptCache = top('apt-cache');
  if (aptCache && /nginx\.org/.test(ishga(aptCache, ['policy', 'nginx']).chiqish)) return true;
  rasmiyRepoOchir();
  ishga(m.bin, ['update'], { env: aptEnv() });
  return false;
}

async function nginxOrnat(m = menejer()) {
  if (!m) return false;
  const rasmiy = await rasmiyRepoQosh(m);
  if (!rasmiy && m.oldin) spawnSync(m.bin, m.oldin, { stdio: 'inherit', env: aptEnv() });
  const r = spawnSync(m.bin, [...m.ornat, 'nginx'], { stdio: 'inherit', env: aptEnv() });
  if (r.status !== 0) return false;
  const systemctl = top('systemctl');
  if (systemctl) spawnSync(systemctl, ['enable', '--now', 'nginx'], { stdio: 'ignore' });
  return true;
}

function ornat(paket, m = menejer()) {
  if (!m) return false;
  if (m.oldin) spawnSync(m.bin, m.oldin, { stdio: 'inherit', env: aptEnv() });
  return spawnSync(m.bin, [...m.ornat, paket], { stdio: 'inherit', env: aptEnv() }).status === 0;
}

function paketVersiya(paket) {
  const dpkg = top('dpkg-query');
  if (!dpkg) return null;
  const r = ishga(dpkg, ['-W', '-f=${Version}', paket]);
  return r.ok && r.chiqish ? r.chiqish : null;
}

function qaytaIshga(info) {
  const systemctl = top('systemctl');
  if (systemctl && ishga(systemctl, ['is-active', '--quiet', 'nginx']).ok) {
    if (ishga(systemctl, ['restart', 'nginx']).ok) return true;
  }
  ishga(info.bin, ['-s', 'stop']);
  spawnSync('sleep', ['1']);
  return ishga(info.bin, []).ok;
}

function confQaytar(info, asl, defaultBorEdi) {
  if (fs.readFileSync(info.asosiy, 'utf8') !== asl) fs.writeFileSync(info.asosiy, asl, 'utf8');
  const def = '/etc/nginx/conf.d/default.conf';
  if (!defaultBorEdi && fs.existsSync(def)) fs.unlinkSync(def);
}

async function yangila(info, m = menejer()) {
  const natija = { ok: false, eski: versiya(info.bin), yangi: null, rasmiy: false, modullar: false, chiqish: '' };
  if (!m) return natija;

  const asl = fs.readFileSync(info.asosiy, 'utf8');
  const defaultBorEdi = fs.existsSync('/etc/nginx/conf.d/default.conf');
  zaxira(info.asosiy);

  let r;
  if (m.nom === 'apt-get') {
    try {
      natija.modullar = fs.readdirSync('/etc/nginx/modules-enabled').length > 0;
    } catch {}
    const eskiPaket = paketVersiya('nginx');
    const eskiCommon = paketVersiya('nginx-common');
    if (!natija.modullar) natija.rasmiy = await rasmiyRepoQosh(m);
    else ishga(m.bin, ['update'], { env: aptEnv() });

    const args = natija.rasmiy
      ? ['install', '-y', ...APT_SAQLA, 'nginx']
      : ['install', '-y', '--only-upgrade', ...APT_SAQLA, 'nginx'];
    r = ishga(m.bin, args, { env: aptEnv() });
    confQaytar(info, asl, defaultBorEdi);

    const sinov = ishga(info.bin, ['-t']);
    if (natija.rasmiy && (!r.ok || !sinov.ok)) {
      natija.chiqish = `${r.ok ? '' : r.chiqish}\n${sinov.chiqish}`.trim();
      rasmiyRepoOchir();
      ishga(m.bin, ['update'], { env: aptEnv() });
      const paketlar = [eskiPaket && `nginx=${eskiPaket}`, eskiCommon && `nginx-common=${eskiCommon}`].filter(Boolean);
      if (paketlar.length) {
        ishga(m.bin, ['install', '-y', '--allow-downgrades', ...APT_SAQLA, ...paketlar], { env: aptEnv() });
      }
      confQaytar(info, asl, defaultBorEdi);
      natija.qaytarildi = ishga(info.bin, ['-t']).ok;
      qaytaIshga(info);
      natija.yangi = versiya(info.bin);
      return natija;
    }
  } else {
    r = ishga(m.bin, [...m.yangila, 'nginx']);
    confQaytar(info, asl, defaultBorEdi);
  }

  natija.yangi = versiya(info.bin);
  const sinov = ishga(info.bin, ['-t']);
  if (!sinov.ok) {
    natija.chiqish = sinov.chiqish;
    return natija;
  }
  if (!r.ok && natija.yangi === natija.eski) {
    natija.chiqish = r.chiqish;
    return natija;
  }
  natija.ishgaTushdi = qaytaIshga(info);
  natija.ok = true;
  return natija;
}

module.exports = { olib, menejer, buyruq, ornat, nginxOrnat, yangila, versiya, kichik, songgiVersiya };
