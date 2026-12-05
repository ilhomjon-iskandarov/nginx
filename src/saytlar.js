'use strict';

const fs = require('fs');
const { spawnSync } = require('child_process');
const { WIN, top, ishga, yoz, hash, faylHash, zaxira, yolNorm } = require('./tizim');
const holat = require('./holat');
const ornat = require('./ornat');
const { nginxConf } = require('./shablon');

const ADAPTER = { nginx: require('./nginx') };
const ACME_PAPKA = '/var/www/nginxuz-acme';

function sertYollar(domain) {
  const p = `/etc/letsencrypt/live/${domain}`;
  return { cert: `${p}/fullchain.pem`, key: `${p}/privkey.pem` };
}

function sertBor(domain) {
  const s = sertYollar(domain);
  return !WIN && fs.existsSync(s.cert) && fs.existsSync(s.key);
}

function ipv6Bor() {
  if (WIN) return false;
  try {
    return fs.readFileSync('/proc/net/if_inet6', 'utf8').trim() !== '';
  } catch {
    return false;
  }
}

function muhit(sayt) {
  return {
    ipv6: ipv6Bor(),
    acmeDir: WIN ? null : ACME_PAPKA,
    ssl: sayt.ssl && sertBor(sayt.domain) ? sertYollar(sayt.domain) : null,
  };
}

function matnYasa(sayt) {
  return nginxConf(sayt, muhit(sayt));
}

function saytYoz(sayt, info) {
  const matn = matnYasa(sayt);
  if (!WIN) fs.mkdirSync(`${ACME_PAPKA}/.well-known/acme-challenge`, { recursive: true });
  yoz(sayt.fayl, matn);
  ADAPTER[sayt.server].yoq(info, sayt);
  sayt.hash = hash(matn);
  sayt.yangilangan = new Date().toISOString();
  holat.saytSaqla(sayt);
}

function tilgaOlingan(chiqish, sayt) {
  const matn = yolNorm(chiqish);
  const yollar = [sayt.fayl, sayt.havola].filter(Boolean);
  for (const y of [...yollar]) {
    try {
      yollar.push(fs.realpathSync(y));
    } catch {}
  }
  return yollar.some((y) => matn.includes(yolNorm(y)));
}

function tekshirVaTuzat(info) {
  const ad = ADAPTER[info.nom];
  const meniki = Object.values(holat.oqi().saytlar).filter((s) => s.server === info.nom);
  const natija = { ok: false, chiqish: '', tuzatilgan: [] };
  const tuzatildi = new Set();

  for (const s of meniki) {
    if (!fs.existsSync(s.fayl)) {
      saytYoz(s, info);
      tuzatildi.add(s.domain);
      natija.tuzatilgan.push({ domain: s.domain, sabab: "fayl o'chirib yuborilgan edi", xato: null, zaxira: null });
    } else {
      ad.yoq(info, s);
    }
  }

  for (let i = 0; i <= meniki.length; i++) {
    const t = ad.sinov(info);
    natija.chiqish = t.chiqish;
    if (t.ok) {
      natija.ok = true;
      break;
    }
    const aybdor = meniki.find((s) => !tuzatildi.has(s.domain) && tilgaOlingan(t.chiqish, s));
    if (!aybdor) break;
    const nusxa = zaxira(aybdor.fayl);
    saytYoz(aybdor, info);
    tuzatildi.add(aybdor.domain);
    natija.tuzatilgan.push({ domain: aybdor.domain, sabab: 'faylda xato bor edi', xato: t.chiqish, zaxira: nusxa });
  }
  return natija;
}

function ozgarganmi(sayt) {
  return faylHash(sayt.fayl) !== sayt.hash;
}

function saytOchir(sayt, info) {
  ADAPTER[sayt.server].ochir(info, sayt);
  holat.saytOchir(sayt.domain);
}

function sslOrnat(sayt, info) {
  const ad = ADAPTER[sayt.server];
  let certbot = top('certbot');
  if (!certbot) {
    const m = ornat.menejer();
    if (!m) return { ok: false, sabab: 'certbot-yoq' };
    if (!ornat.ornat('certbot', m)) return { ok: false, sabab: 'certbot-ornatilmadi', buyruq: ornat.buyruq('certbot', m) };
    certbot = top('certbot');
    if (!certbot) return { ok: false, sabab: 'certbot-yoq' };
  }

  fs.mkdirSync(`${ACME_PAPKA}/.well-known/acme-challenge`, { recursive: true });

  const args = ['certonly', '--non-interactive', '--agree-tos', '--webroot', '-w', ACME_PAPKA, '--cert-name', sayt.domain, '-d', sayt.domain];
  for (const a of sayt.aliases || []) args.push('-d', a);
  args.push(sayt.email ? '--email' : '--register-unsafely-without-email');
  if (sayt.email) args.push(sayt.email);
  args.push('--deploy-hook', `${info.bin} -s reload`);

  const r = spawnSync(certbot, args, { stdio: 'inherit' });
  if (r.status !== 0 || !sertBor(sayt.domain)) return { ok: false, sabab: 'certbot-xato' };

  const eski = fs.readFileSync(sayt.fayl, 'utf8');
  sayt.ssl = true;
  saytYoz(sayt, info);
  const t = ad.sinov(info);
  if (!t.ok) {
    sayt.ssl = false;
    yoz(sayt.fayl, eski);
    sayt.hash = hash(eski);
    holat.saytSaqla(sayt);
    return { ok: false, sabab: 'sinov-xato', chiqish: t.chiqish };
  }
  return { ok: true };
}

function nginxFoydalanuvchi(info) {
  try {
    const m = fs.readFileSync(info.asosiy, 'utf8').replace(/^\s*#.*$/gm, '').match(/^\s*user\s+([^\s;]+)/m);
    if (m) return m[1];
  } catch {}
  const v = ishga(info.bin, ['-V']).chiqish.match(/--user=(\S+)/);
  return v ? v[1] : 'nobody';
}

function oqiyOladimi(info, fayl) {
  if (WIN) return null;
  const runuser = top('runuser');
  const kim = nginxFoydalanuvchi(info);
  if (!runuser || !ishga('id', ['-u', kim]).ok) return null;
  return ishga(runuser, ['-u', kim, '--', 'test', '-r', fayl]).ok;
}

function sertNomlar(domain) {
  try {
    const { X509Certificate } = require('crypto');
    const san = new X509Certificate(fs.readFileSync(sertYollar(domain).cert)).subjectAltName || '';
    const nomlar = san.split(',').map((x) => x.trim().replace(/^DNS:/, '').toLowerCase()).filter(Boolean);
    return nomlar.length ? nomlar : null;
  } catch {
    return null;
  }
}

function sertQamramaydi(sayt) {
  const nomlar = sertNomlar(sayt.domain);
  if (!nomlar) return [];
  return [sayt.domain, ...(sayt.aliases || [])].filter((n) => !nomlar.includes(n) && !nomlar.includes(n.replace(/^[^.]+/, "*")));
}

function sertMuddat(domain) {
  try {
    const { X509Certificate } = require('crypto');
    const tugash = new Date(new X509Certificate(fs.readFileSync(sertYollar(domain).cert)).validTo);
    return Math.floor((tugash - Date.now()) / 86400000);
  } catch {
    return null;
  }
}

module.exports = {
  ADAPTER,
  ACME_PAPKA,
  matnYasa,
  saytYoz,
  tekshirVaTuzat,
  ozgarganmi,
  saytOchir,
  sslOrnat,
  sertBor,
  sertMuddat,
  sertQamramaydi,
  nginxFoydalanuvchi,
  oqiyOladimi,
};
