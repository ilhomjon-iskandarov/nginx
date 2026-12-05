'use strict';

const { spawnSync } = require('child_process');
const ui = require('./ui');
const { WIN, rootmi } = require('./tizim');
const { olib, kichik } = require('./ornat');
const { name, version } = require('../package.json');

async function songgi() {
  const javob = await olib(`https://registry.npmjs.org/${name}/latest`, 3000);
  try {
    const v = JSON.parse(javob).version;
    return /^\d+\.\d+\.\d+$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

async function tekshir(opt) {
  if (opt.yes || process.env.NGINXUZ_YANGILANDI || !rootmi()) return;
  const yangi = await songgi();
  if (!yangi || !kichik(version, yangi)) return;

  const buyruq = `${WIN ? '' : 'sudo '}npm install -g ${name}@latest`;
  ui.ogoh(`nginxuz'ning yangi versiyasi chiqdi: ${version} → ${yangi}`);
  if (!(await ui.haYoq('Hozir yangilansinmi?', true))) {
    ui.malumot(`Mayli. Keyinroq yangilash:  ${ui.rang.qalin(buyruq)}`);
    ui.bosh();
    return;
  }
  ui.yop();
  ui.jarayon('nginxuz yangilanmoqda...');
  const r = spawnSync('npm', ['install', '-g', `${name}@latest`], { stdio: 'inherit', shell: WIN });
  if (r.status !== 0) {
    ui.xato(`Yangilab bo'lmadi. Qo'lda yangilash:  ${buyruq}`);
    ui.bosh();
    return;
  }
  ui.ok(`nginxuz yangilandi: ${yangi}`);
  const q = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: 'inherit',
    env: { ...process.env, NGINXUZ_YANGILANDI: '1' },
  });
  process.exit(q.status === null ? 1 : q.status);
}

module.exports = { tekshir };
