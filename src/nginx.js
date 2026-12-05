'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { WIN, ishga, top, zaxira } = require('./tizim');

const izohsiz = (matn) => matn.replace(/^\s*#.*$/gm, '');

function binTop() {
  if (process.env.NGINXUZ_NGINX) return fs.existsSync(process.env.NGINXUZ_NGINX) ? process.env.NGINXUZ_NGINX : null;
  const qoshimcha = [];
  if (WIN) {
    for (const disk of ['C:\\', 'D:\\']) {
      try {
        for (const n of fs.readdirSync(disk)) if (/^nginx/i.test(n)) qoshimcha.push(path.join(disk, n));
      } catch {}
    }
    qoshimcha.push('C:\\Program Files\\nginx', 'C:\\tools\\nginx');
  }
  return top('nginx', qoshimcha);
}

function topish() {
  const bin = binTop();
  if (!bin) return null;

  let asosiy;
  if (WIN) {
    asosiy = path.join(path.dirname(bin), 'conf', 'nginx.conf');
  } else {
    const m = ishga(bin, ['-V']).chiqish.match(/--conf-path=(\S+)/);
    asosiy = m ? m[1] : '/etc/nginx/nginx.conf';
  }
  if (!fs.existsSync(asosiy)) return null;

  const confDir = path.dirname(asosiy);
  const matn = izohsiz(fs.readFileSync(asosiy, 'utf8'));
  const info = { nom: 'nginx', korinish: 'Nginx', bin, asosiy, confDir, havolaDir: null };

  if (!WIN && /include\s+[^;]*sites-enabled/.test(matn) && fs.existsSync(path.join(confDir, 'sites-available'))) {
    info.uslub = 'sites';
    info.saytDir = path.join(confDir, 'sites-available');
    info.havolaDir = path.join(confDir, 'sites-enabled');
  } else if (!WIN && /include\s+[^;]*conf\.d\/\*\.conf/.test(matn)) {
    info.uslub = 'conf.d';
    info.saytDir = path.join(confDir, 'conf.d');
  } else {
    info.uslub = 'nginxuz';
    info.saytDir = path.join(confDir, 'nginxuz');
  }
  return info;
}

function yollar(info, domain) {
  return {
    fayl: path.join(info.saytDir, `${domain}.conf`),
    havola: info.havolaDir ? path.join(info.havolaDir, `${domain}.conf`) : null,
  };
}

function tayyorla(info) {
  const ishlar = [];
  fs.mkdirSync(info.saytDir, { recursive: true });
  if (info.uslub !== 'nginxuz') return ishlar;

  const matn = fs.readFileSync(info.asosiy, 'utf8');
  if (izohsiz(matn).includes('nginxuz/*.conf')) return ishlar;

  const m = matn.match(/^[ \t]*http\s*\{/m);
  if (!m) throw new Error(`${info.asosiy} faylida "http {" bloki topilmadi.`);
  const qator = WIN ? 'include nginxuz/*.conf;' : `include ${info.saytDir}/*.conf;`;
  const joy = m.index + m[0].length;
  zaxira(info.asosiy);
  fs.writeFileSync(info.asosiy, `${matn.slice(0, joy)}\n    ${qator}  # nginxuz qo'shgan${matn.slice(joy)}`, 'utf8');
  ishlar.push(`${info.asosiy} fayliga "${qator}" qatori qo'shildi`);
  return ishlar;
}

function hashKengaytir(info) {
  const matn = fs.readFileSync(info.asosiy, 'utf8');
  const re = /^([ \t]*)server_names_hash_bucket_size\s+(\d+)\s*;/m;
  const bor = matn.match(re);
  let yangi;
  if (bor) {
    if (Number(bor[2]) >= 128) return false;
    yangi = matn.replace(re, '$1server_names_hash_bucket_size 128;');
  } else {
    const h = matn.match(/^[ \t]*http\s*\{/m);
    if (!h) return false;
    const joy = h.index + h[0].length;
    yangi = `${matn.slice(0, joy)}\n    server_names_hash_bucket_size 128;  # nginxuz qo'shgan (uzun domen nomlari uchun)${matn.slice(joy)}`;
  }
  zaxira(info.asosiy);
  fs.writeFileSync(info.asosiy, yangi, 'utf8');
  return true;
}

function yoq(info, sayt) {
  if (!sayt.havola) return;
  try {
    if (fs.lstatSync(sayt.havola).isSymbolicLink() && fs.realpathSync(sayt.havola) === fs.realpathSync(sayt.fayl)) return;
    fs.unlinkSync(sayt.havola);
  } catch {
    try {
      fs.unlinkSync(sayt.havola);
    } catch {}
  }
  fs.mkdirSync(path.dirname(sayt.havola), { recursive: true });
  fs.symlinkSync(sayt.fayl, sayt.havola);
}

function ochir(info, sayt) {
  for (const f of [sayt.havola, sayt.fayl]) {
    if (!f) continue;
    try {
      fs.unlinkSync(f);
    } catch {}
  }
}

const cwd = (info) => (WIN ? { cwd: path.dirname(info.bin) } : {});

function sinov(info) {
  return ishga(info.bin, ['-t'], cwd(info));
}

function qaytaYukla(info) {
  if (WIN) {
    if (ishga(info.bin, ['-s', 'reload'], cwd(info)).ok) return { ok: true, xabar: 'Nginx qayta yuklandi' };
    const b = spawn(info.bin, [], { ...cwd(info), detached: true, stdio: 'ignore', windowsHide: true });
    b.unref();
    return { ok: true, xabar: 'Nginx ishga tushirildi' };
  }

  const systemctl = top('systemctl');
  if (systemctl && ishga(systemctl, ['is-active', '--quiet', 'nginx']).ok) {
    const r = ishga(systemctl, ['reload', 'nginx']);
    return r.ok ? { ok: true, xabar: 'Nginx qayta yuklandi' } : { ok: false, xabar: r.chiqish };
  }
  if (ishga(info.bin, ['-s', 'reload']).ok) return { ok: true, xabar: 'Nginx qayta yuklandi' };

  let r = systemctl ? ishga(systemctl, ['start', 'nginx']) : { ok: false, chiqish: '' };
  if (!r.ok) r = ishga(info.bin, []);
  return r.ok ? { ok: true, xabar: 'Nginx ishga tushirildi' } : { ok: false, xabar: r.chiqish };
}

module.exports = { topish, yollar, tayyorla, hashKengaytir, yoq, ochir, sinov, qaytaYukla };
