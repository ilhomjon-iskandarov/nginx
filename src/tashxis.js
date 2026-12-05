'use strict';

const fs = require('fs');
const path = require('path');
const ui = require('./ui');
const { WIN, top, ishga } = require('./tizim');
const t = require('./tekshiruv');
const { nomlar } = require('./shablon');
const { ADAPTER, ozgarganmi, sertBor, sertMuddat, sertQamramaydi, oqiyOladimi, nginxFoydalanuvchi } = require('./saytlar');

const sudo = WIN ? '' : 'sudo ';

function ufwOchiq(chiqish, port) {
  const nomlari = port === 80 ? ['Nginx Full', 'Nginx HTTP', 'WWW Full', 'WWW', 'http'] : ['Nginx Full', 'Nginx HTTPS', 'WWW Full', 'WWW Secure', 'https'];
  return chiqish.split('\n').some((q) => {
    if (!/ALLOW/.test(q) || /\(v6\)/.test(q)) return false;
    const nishon = q.split(/\s{2,}ALLOW/)[0].trim();
    if (nomlari.some((n) => nishon.toLowerCase() === n.toLowerCase())) return true;
    return nishon.split(',').some((b) => b.replace(/\/tcp$/, '') === String(port));
  });
}

function firewall(portlar, yomon, yaxshi) {
  const ufw = top('ufw');
  if (ufw) {
    const r = ishga(ufw, ['status']).chiqish;
    if (!/Status: active/i.test(r)) return;
    const yopiq = portlar.filter((p) => !ufwOchiq(r, p));
    if (yopiq.length) yomon(`Firewall (ufw) ${yopiq.join(' va ')}-portni to'sib turibdi`, `sudo ufw allow ${yopiq.join(',')}/tcp`);
    else yaxshi(`Firewall (ufw) ${portlar.join(' va ')}-portga ruxsat bergan`);
    return;
  }
  const fw = top('firewall-cmd');
  if (!fw || !ishga(fw, ['--state']).ok) return;
  const xizmatlar = ishga(fw, ['--list-services']).chiqish.split(/\s+/);
  const ochiqPortlar = ishga(fw, ['--list-ports']).chiqish.split(/\s+/);
  const yopiq = portlar.filter((p) => !xizmatlar.includes(p === 80 ? 'http' : 'https') && !ochiqPortlar.includes(`${p}/tcp`));
  if (yopiq.length) {
    const x = yopiq.map((p) => `--add-service=${p === 80 ? 'http' : 'https'}`).join(' ');
    yomon(`Firewall (firewalld) ${yopiq.join(' va ')}-portni to'sib turibdi`, `sudo firewall-cmd --permanent ${x} && sudo firewall-cmd --reload`);
  } else yaxshi(`Firewall (firewalld) ${portlar.join(' va ')}-portga ruxsat bergan`);
}

function avtoYangilanish() {
  const systemctl = top('systemctl');
  if (systemctl) {
    for (const taymer of ['certbot.timer', 'snap.certbot.renew.timer', 'certbot-renew.timer']) {
      if (ishga(systemctl, ['is-active', '--quiet', taymer]).ok) return true;
    }
  }
  return fs.existsSync('/etc/cron.d/certbot');
}

async function tashxis(sayt, info) {
  let muammo = 0;
  const yaxshi = (m) => ui.ok(m);
  const maslahat = (m) => m && ui.malumot(`  ${ui.rang.kok('→')} ${m}`);
  const yomon = (m, nima) => {
    ui.xato(m);
    maslahat(nima);
    muammo++;
  };
  const ogoh = (m, nima) => {
    ui.ogoh(m);
    maslahat(nima);
  };

  const tur = sayt.tur || 'proxy';
  const n = nomlar(sayt);
  const kanon = n.kanon || sayt.domain;

  ui.bosh();
  console.log(ui.rang.qalin(ui.rang.kok(`${sayt.domain} holati`)));
  ui.bosh();

  if (ADAPTER.nginx.sinov(info).ok) yaxshi("Nginx sozlamalarida xato yo'q");
  else yomon('Nginx sozlamalarida xato bor', `${sudo}nginxuz tekshir`);

  const nginxIshlayapti = Boolean(await t.portTekshir(80));
  if (nginxIshlayapti) yaxshi('Nginx ishlab turibdi');
  else yomon("Nginx ishlamayapti (80-portda hech narsa yo'q)", WIN ? 'nginx.exe ni ishga tushiring' : 'sudo systemctl start nginx');

  if (!fs.existsSync(sayt.fayl)) yomon(`Sozlama fayli yo'q: ${sayt.fayl}`, `${sudo}nginxuz tekshir`);
  else yaxshi(`Sozlama fayli joyida${ozgarganmi(sayt) ? " (qo'lda o'zgartirilgan)" : ''}`);

  if (tur !== 'statik') {
    if (await t.portTekshir(sayt.port)) yaxshi(`${sayt.port}-portda loyiha ishlayapti`);
    else yomon(`${sayt.port}-portda hech narsa ishlamayapti`, "Loyihangizni ishga tushiring (pm2 start ..., npm start ...). Sayt hozir «502 Bad Gateway» ko'rsatadi.");
  }

  if (tur !== 'proxy') {
    const index = path.join(sayt.papka, 'index.html');
    if (!fs.existsSync(sayt.papka)) yomon(`Sayt papkasi yo'q: ${sayt.papka}`, `${sudo}nginxuz ozgartir ${sayt.domain}`);
    else if (!fs.existsSync(index)) yomon(`${sayt.papka} ichida index.html yo'q`, "Build fayllarini shu papkaga joylang (npm run build).");
    else if (oqiyOladimi(info, index) === false) {
      yomon(`Nginx (${nginxFoydalanuvchi(info)}) sayt fayllarini o'qiy olmayapti — sayt «403 Forbidden» ko'rsatadi`, `Fayllarni /var/www/${sayt.domain} ga ko'chiring: ${sudo}nginxuz ozgartir ${sayt.domain}`);
    } else yaxshi(`Sayt fayllari joyida: ${sayt.papka}`);
  }

  if (nginxIshlayapti) {
    const r = await t.nginxSorov(kanon, sayt.ssl && sertBor(sayt.domain));
    if (r.kod && r.kod < 400) yaxshi(`Nginx bu sayt uchun javob beryapti (HTTP ${r.kod})`);
    else if (r.kod === 502 || r.kod === 504) yomon(`Nginx loyihaga ulana olmayapti (HTTP ${r.kod})`, `${sayt.port}-portdagi loyiha ishlayotganini tekshiring.`);
    else if (r.kod === 403) yomon('Nginx «403 Forbidden» qaytaryapti', "Odatda sayt papkasiga ruxsat yo'q yoki index.html yo'q.");
    else if (r.kod) ogoh(`Sayt HTTP ${r.kod} qaytaryapti`, r.kod === 404 ? "Asosiy sahifa topilmadi — loyihada «/» manzili bormi?" : null);
    else yomon(`Nginx'ga so'rov yuborib bo'lmadi (${r.xato})`);
  }

  const [ip, a] = await Promise.all([t.tashqiIp(), t.dnsA(kanon)]);
  const meniki = new Set([ip, ...t.lokalIplar()].filter(Boolean));
  let dnsOk = false;
  if (!a.length) yomon(`${kanon} uchun DNS yozuvi yo'q`, ip ? `Domen DNS'iga A yozuvi qo'shing: ${ip}` : "Domen DNS'iga server IP'si bilan A yozuvi qo'shing.");
  else if (a.every(t.cloudflaremi)) {
    dnsOk = true;
    yaxshi('DNS: Cloudflare orqali ulangan');
  } else if (a.some((x) => meniki.has(x))) {
    dnsOk = true;
    yaxshi(`DNS shu serverga qaragan (${a.join(', ')})`);
  } else yomon(`DNS boshqa serverga qaragan: ${a.join(', ')}`, ip ? `A yozuvini ${ip} ga o'zgartiring.` : null);

  if (!WIN) firewall(sayt.ssl ? [80, 443] : [80], yomon, yaxshi);

  if (dnsOk && nginxIshlayapti) {
    const r = await t.tashqiSorov(kanon);
    if (r.kod) yaxshi(`Sayt domen orqali ochilyapti (HTTP ${r.kod})`);
    else {
      ogoh(`Domen orqali ulanib bo'lmadi (${r.xato})`, "Bu tekshiruv serverning o'zidan qilindi. Telefoningizdan ochib ko'ring; ochilmasa hosting panelidagi firewall'da 80 va 443 portlarni oching.");
    }
  }

  if (sayt.ssl) {
    const kun = sertBor(sayt.domain) ? sertMuddat(sayt.domain) : null;
    if (kun === null) yomon('SSL sertifikat fayli topilmadi', `${sudo}nginxuz ssl ${sayt.domain}`);
    else if (kun < 0) yomon(`SSL sertifikat muddati ${-kun} kun oldin tugagan`, `${sudo}nginxuz ssl ${sayt.domain}`);
    else if (kun < 15) ogoh(`SSL sertifikat ${kun} kundan keyin tugaydi`, 'sudo certbot renew');
    else yaxshi(`SSL sertifikat yaroqli (yana ${kun} kun)`);
    const yetmaydi = kun === null ? [] : sertQamramaydi(sayt);
    if (yetmaydi.length) yomon(`SSL sertifikat ${yetmaydi.join(', ')} uchun yaroqsiz`, `${sudo}nginxuz ssl ${sayt.domain}`);
    if (kun !== null && kun >= 0) {
      if (avtoYangilanish()) yaxshi('Sertifikat avtomatik yangilanadi');
      else ogoh("Sertifikatni avtomatik yangilash yoqilmaganga o'xshaydi", 'Tekshirish: sudo certbot renew --dry-run');
    }
  } else if (!WIN) {
    ogoh('HTTPS yoqilmagan', `${sudo}nginxuz ssl ${sayt.domain}`);
  }

  ui.bosh();
  if (muammo) ui.xato(ui.rang.qalin(`${muammo} ta muammo topildi — yuqoridagi → belgili maslahatlarga qarang.`));
  else ui.ok(ui.rang.qalin("Muammo topilmadi."));
  return muammo;
}

module.exports = { tashxis, ufwOchiq };
