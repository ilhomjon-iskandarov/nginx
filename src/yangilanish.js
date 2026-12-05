'use strict';

const { spawnSync } = require('child_process');
const ui = require('./ui');
const { WIN, rootmi } = require('./tizim');
const { olib, kichik } = require('./ornat');
const { name, version } = require('../package.json');

const GITHUB = 'ilhomjon-iskandarov/nginx';

async function versiyaOl(manzil) {
  try {
    const v = JSON.parse(await olib(manzil, 3000)).version;
    return /^\d+\.\d+\.\d+$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

async function songgi() {
  const [npm, github] = await Promise.all([
    versiyaOl(`https://registry.npmjs.org/${name}/latest`),
    versiyaOl(`https://raw.githubusercontent.com/${GITHUB}/main/package.json`),
  ]);
  if (npm && !(github && kichik(npm, github))) return { versiya: npm, paket: `${name}@latest` };
  if (github) return { versiya: github, paket: `github:${GITHUB}` };
  return null;
}

async function tekshir(opt) {
  if (opt.yes || process.env.NGINXUZ_YANGILANDI || !rootmi()) return;
  const yangi = await songgi();
  if (!yangi || !kichik(version, yangi.versiya)) return;

  const buyruq = `${WIN ? '' : 'sudo '}npm install -g ${yangi.paket}`;
  ui.ogoh(`nginxuz'ning yangi versiyasi chiqdi: ${version} → ${yangi.versiya}`);
  if (!(await ui.haYoq('Hozir yangilansinmi?', true))) {
    ui.malumot(`Mayli. Keyinroq yangilash:  ${ui.rang.qalin(buyruq)}`);
    ui.bosh();
    return;
  }
  ui.yop();
  ui.jarayon('nginxuz yangilanmoqda...');
  const r = spawnSync('npm', ['install', '-g', yangi.paket], { stdio: 'inherit', shell: WIN });
  if (r.status !== 0) {
    ui.xato(`Yangilab bo'lmadi. Qo'lda yangilash:  ${buyruq}`);
    ui.bosh();
    return;
  }
  ui.ok(`nginxuz yangilandi: ${yangi.versiya}`);
  const q = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: 'inherit',
    env: { ...process.env, NGINXUZ_YANGILANDI: '1' },
  });
  process.exit(q.status === null ? 1 : q.status);
}

module.exports = { tekshir, songgi };
