'use strict';

const fs = require('fs');
const path = require('path');
const ui = require('./ui');
const { spawnSync } = require('child_process');
const { WIN, rootmi, yoz, top, ishga, zaxira } = require('./tizim');
const ornat = require('./ornat');
const holat = require('./holat');
const t = require('./tekshiruv');
const { ADAPTER, saytYoz, tekshirVaTuzat, sslOrnat, sertBor, sertQamramaydi, ozgarganmi, oqiyOladimi, nginxFoydalanuvchi } = require('./saytlar');

const sudo = WIN ? '' : 'sudo ';

class Toxta extends Error {
  constructor(kod) {
    super('toxta');
    this.kod = kod;
  }
}

function rootTekshir() {
  if (rootmi()) return true;
  const sudoBin = top('sudo');
  if (!sudoBin || process.env.NGINXUZ_SUDO) {
    ui.xato("nginxuz server sozlamalarini o'zgartiradi, buning uchun root huquqi kerak.");
    ui.malumot(`Shunday ishga tushiring:  ${ui.rang.qalin('sudo nginxuz')}`);
    return false;
  }
  ui.malumot("Server sozlamalarini o'zgartirish uchun root huquqi kerak — sudo parolingiz so'raladi.");
  ui.yop();
  const r = spawnSync(sudoBin, [process.execPath, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NGINXUZ_SUDO: '1' },
  });
  process.exit(r.status === null ? 1 : r.status);
}

function tuzatishHisobot(natija) {
  for (const x of natija.tuzatilgan) {
    ui.xato(`${x.domain}: ${x.sabab}`);
    if (x.xato) ui.blok(x.xato);
    ui.ok(`${x.domain} sozlamasi qaytadan to'liq yozildi`);
    if (x.zaxira) ui.malumot(ui.rang.xira(`Buzilgan nusxa saqlab qo'yildi: ${x.zaxira}`));
  }
}

function qoldaOrnatish() {
  if (WIN) {
    ui.malumot('1. https://nginx.org/en/download.html sahifasidan "nginx/Windows" zip faylini yuklang');
    ui.malumot('2. Uni C:\\nginx papkasiga oching (ichida nginx.exe turishi kerak)');
  } else {
    ui.malumot("Paket menejeri topilmadi. Nginx'ni o'zingiz o'rnating.");
  }
  ui.malumot("O'rnatgach, nginxuz'ni qaytadan ishga tushiring.");
}

async function yangilashTaklif(info, opt, majburiy = false) {
  if (WIN) return info;
  const bor = ornat.versiya(info.bin);
  const songgi = await ornat.songgiVersiya();
  if (!bor || !songgi) {
    if (majburiy) ui.ogoh("Eng so'nggi versiyani aniqlab bo'lmadi (internetga chiqish yo'qmi?).");
    return info;
  }
  if (!ornat.kichik(bor, songgi)) {
    if (majburiy) ui.ok(`Nginx eng so'nggi versiyada: ${bor}`);
    return info;
  }
  const h = holat.oqi();
  if (!majburiy && h.nginxSoralgan === songgi) return info;

  ui.ogoh(`Nginx eskirgan: sizda ${bor}, eng so'nggi barqaror versiya — ${songgi}.`);
  const m = ornat.menejer();
  if (!m) return info;
  ui.malumot("Yangilash paytida saytlar bir necha soniya to'xtab turishi mumkin. Mavjud sozlamalar saqlanadi.");
  const rozi = opt.yes ? Boolean(opt.yangila) : await ui.haYoq('Hozir yangilansinmi?', true);
  h.nginxSoralgan = songgi;
  holat.saqla(h);
  if (!rozi) {
    ui.malumot(`Mayli. Keyinroq yangilash:  ${ui.rang.qalin('sudo nginxuz yangila')}`);
    return info;
  }

  ui.jarayon('Nginx yangilanmoqda, bir-ikki daqiqa kuting...');
  const r = await ornat.yangila(info, m);
  if (!r.ok) {
    ui.xato(r.qaytarildi ? "Yangilab bo'lmadi — Nginx avvalgi versiyasiga qaytarildi, saytlar ishlayapti." : "Yangilab bo'lmadi:");
    if (r.chiqish) ui.blok(r.chiqish);
  } else if (r.yangi === r.eski) {
    ui.malumot(`Tizimingiz omborida ${r.eski} dan yangisi yo'q.`);
  } else {
    ui.ok(`Nginx yangilandi: ${r.eski} → ${r.yangi}`);
    if (!r.ishgaTushdi) ui.ogoh("Nginx'ni qayta ishga tushirib bo'lmadi — qo'lda tekshiring: sudo systemctl restart nginx");
    if (r.modullar) ui.malumot("Serverda qo'shimcha Nginx modullari borligi uchun faqat tizim omboridagi versiyagacha yangilandi.");
  }
  return ADAPTER.nginx.topish() || info;
}

async function nginxTayyorla(opt) {
  const bor = ADAPTER.nginx.topish();
  if (bor) {
    const v = ornat.versiya(bor.bin);
    ui.ok(`Nginx o'rnatilgan${v ? ` (${v})` : ''}: ${bor.bin}`);
    return yangilashTaklif(bor, opt);
  }
  ui.ogoh("Nginx bu serverda o'rnatilmagan.");
  const m = ornat.menejer();
  if (!m) {
    qoldaOrnatish();
    throw new Toxta(1);
  }
  ui.malumot(`O'rnatish buyrug'i:  ${ui.rang.qalin(ornat.buyruq('nginx', m))}`);
  if (!opt.yes && !(await ui.haYoq("Hozir o'zim eng so'nggi versiyasini o'rnatib beraymi?", true))) {
    ui.malumot("Mayli. Yuqoridagi buyruq bilan o'rnatib, nginxuz'ni qaytadan ishga tushiring.");
    throw new Toxta(0);
  }
  ui.yop();
  ui.jarayon("Nginx o'rnatilmoqda, bir-ikki daqiqa kuting...");
  if (!(await ornat.nginxOrnat(m))) {
    ui.xato("O'rnatib bo'lmadi — yuqoridagi xabarni o'qing.");
    throw new Toxta(1);
  }
  const info = ADAPTER.nginx.topish();
  if (!info) {
    ui.xato("Nginx o'rnatildi, lekin uni topib bo'lmadi.");
    throw new Toxta(1);
  }
  ui.ok(`Nginx o'rnatildi (${ornat.versiya(info.bin) || '?'})`);
  return info;
}

async function portSora(opt, savol = 'Loyihangiz qaysi portda ishlayapti? (masalan: 3000)') {
  let kiritilgan = opt.port;
  for (;;) {
    if (kiritilgan === undefined) kiritilgan = await ui.sora(savol);
    const port = t.portTogri(kiritilgan);
    kiritilgan = undefined;

    if (!port) {
      ui.xato("Port 1 dan 65535 gacha bo'lgan son bo'lishi kerak. Masalan: 3000, 8000, 8080");
      if (opt.yes) throw new Toxta(1);
      continue;
    }
    if (port === 80 || port === 443) {
      ui.xato(`${port}-port Nginx'ning o'ziga kerak. Loyihangizni boshqa portda ishga tushiring (masalan 3000).`);
      if (opt.yes) throw new Toxta(1);
      continue;
    }

    for (;;) {
      ui.jarayon(`${port}-port tekshirilmoqda...`);
      const host = await t.portTekshir(port);
      if (host) {
        const kod = await t.httpSinov(port, host);
        ui.ok(`${port}-portda loyiha ishlab turibdi${kod ? ` (HTTP javob: ${kod})` : ''}`);
        return { port, upstream: host };
      }
      ui.xato(`${port}-portda hech narsa ishlamayapti.`);
      ui.malumot('Avval loyihangizni ishga tushiring. Masalan:');
      ui.malumot(ui.rang.xira('    npm start   |   pm2 start app.js   |   python manage.py runserver 127.0.0.1:8000'));
      if (opt.yes) {
        ui.ogoh("Baribir davom etilmoqda — loyiha ishga tushmaguncha sayt «502 Bad Gateway» ko'rsatadi.");
        return { port, upstream: '127.0.0.1' };
      }
      const j = await ui.tanla('Nima qilamiz?', [
        { nom: 'Loyihani ishga tushirdim — qayta tekshir', qiymat: 'qayta' },
        { nom: 'Boshqa port kiritaman', qiymat: 'boshqa' },
        { nom: 'Baribir davom et (loyihani keyin ishga tushiraman)', qiymat: 'davom' },
        { nom: 'Chiqish', qiymat: 'chiq' },
      ]);
      if (j === 'qayta') continue;
      if (j === 'davom') return { port, upstream: '127.0.0.1' };
      if (j === 'chiq') throw new Toxta(0);
      break;
    }
  }
}

function dnsYoriqnoma(domain, ip, a) {
  const { nom, asosiy } = t.dnsNom(domain);
  ui.xato(`${domain} hali bu serverga yo'naltirilmagan.`);
  ui.malumot(a.length ? `Hozir u boshqa manzilga qarab turibdi: ${a.join(', ')}` : 'Hozir bu domen uchun A yozuvi umuman topilmadi.');
  ui.bosh();
  if (!ip) {
    ui.ogoh("Serverning IP manzilini aniqlab bo'lmadi (internetga chiqish yo'qmi?).");
    ui.malumot("IP manzilni hosting panelingizdan toping va domenning A yozuviga shuni yozing.");
    return;
  }
  ui.malumot(`Bu serverning IP manzili:  ${ui.rang.qalin(ui.rang.yashil(ip))}`);
  ui.bosh();
  ui.malumot(`Domenni sotib olgan joyingizda (yoki Cloudflare'da) ${ui.rang.qalin(asosiy)} ning`);
  ui.malumot("DNS bo'limiga kiring va shu yozuvni qo'shing:");
  ui.bosh();
  ui.malumot(`    Tur (Type):       ${ui.rang.qalin('A')}`);
  ui.malumot(`    Nom (Name/Host):  ${ui.rang.qalin(nom)}${nom === '@' ? ui.rang.xira("   (asosiy domen degani)") : ''}`);
  ui.malumot(`    Qiymat (Value):   ${ui.rang.qalin(ip)}`);
  ui.malumot(`    TTL:              ${ui.rang.qalin('Auto')} ${ui.rang.xira('(yoki 300)')}`);
  ui.bosh();
  ui.malumot(ui.rang.xira("DNS o'zgarishi kuchga kirishi 5 daqiqadan bir necha soatgacha cho'zilishi mumkin."));
}

async function domainSora(opt) {
  const ipKutish = t.tashqiIp();
  let kiritilgan = opt.domain;
  for (;;) {
    if (kiritilgan === undefined) kiritilgan = await ui.sora('Domen nomini kiriting (masalan: example.uz)');
    const domain = t.domainTozala(kiritilgan);
    kiritilgan = undefined;

    if (!domain) {
      ui.xato("Bu domen nomiga o'xshamadi. To'g'ri misollar: example.uz, api.example.uz");
      if (opt.yes) throw new Toxta(1);
      continue;
    }
    const mavjud = holat.oqi().saytlar[domain] || null;
    if (mavjud && !opt.yes) {
      if (ozgarganmi(mavjud)) ui.ogoh(`${domain} sozlamasini qo'lda o'zgartirgansiz — qayta yozilsa o'sha o'zgarishlar yo'qoladi (nusxasi saqlab qo'yiladi).`);
      const qayta = await ui.haYoq(`${domain} avval sozlangan. Sozlamasi qaytadan yozilsinmi?`, true);
      if (!qayta) continue;
    }

    for (;;) {
      ui.jarayon(`${domain} uchun DNS tekshirilmoqda...`);
      const [ip, a] = await Promise.all([ipKutish, t.dnsA(domain)]);
      const meniki = new Set([ip, ...t.lokalIplar()].filter(Boolean));

      if (a.length && a.every(t.cloudflaremi)) {
        ui.ok(`${domain} Cloudflare orqali ulangan`);
        ui.malumot(ui.rang.xira(`Cloudflare'dagi A yozuvi shu serverga (${ip || 'server IP manzili'}) qaraganiga ishonch hosil qiling.`));
        const aliases = [];
        if (!domain.startsWith('www.')) {
          const w = await t.dnsA(`www.${domain}`);
          if (w.length && w.every(t.cloudflaremi)) aliases.push(`www.${domain}`);
        }
        return { domain, aliases, dnsOk: true, cloudflare: true, mavjud };
      }

      if (a.some((x) => meniki.has(x))) {
        ui.ok(`${domain} shu serverga yo'naltirilgan (${a.join(', ')})`);
        const aliases = [];
        if (!domain.startsWith('www.')) {
          const w = await t.dnsA(`www.${domain}`);
          if (w.some((x) => meniki.has(x))) {
            aliases.push(`www.${domain}`);
            ui.ok(`www.${domain} ham shu serverga qaragan — u ham qo'shiladi`);
          }
        }
        return { domain, aliases, dnsOk: true, cloudflare: false, mavjud };
      }

      dnsYoriqnoma(domain, ip, a);
      ui.bosh();
      if (opt.yes) {
        ui.ogoh("Baribir davom etilmoqda — DNS sozlanmaguncha sayt domen orqali ochilmaydi.");
        return { domain, aliases: [], dnsOk: false, cloudflare: false, mavjud };
      }
      const j = await ui.tanla('Nima qilamiz?', [
        { nom: "DNS'ni sozladim — qayta tekshir", qiymat: 'qayta' },
        { nom: "Baribir davom et (DNS'ni keyin sozlayman)", qiymat: 'davom' },
        { nom: 'Boshqa domen kiritaman', qiymat: 'boshqa' },
        { nom: 'Chiqish', qiymat: 'chiq' },
      ]);
      if (j === 'qayta') continue;
      if (j === 'davom') return { domain, aliases: [], dnsOk: false, cloudflare: false, mavjud };
      if (j === 'chiq') throw new Toxta(0);
      break;
    }
  }
}

async function uploadSora(opt) {
  let kiritilgan = opt.upload;
  for (;;) {
    if (kiritilgan === undefined) {
      kiritilgan = opt.yes ? '10' : await ui.sora("Saytga yuklanadigan fayl eng ko'pi bilan necha MB bo'lsin?", 10);
    }
    const mb = Number(String(kiritilgan).trim().replace(/\s*(mb|m)$/i, ''));
    kiritilgan = undefined;
    if (Number.isInteger(mb) && mb >= 1 && mb <= 102400) return mb;
    ui.xato('1 dan 102400 gacha butun son kiriting (megabaytda). Masalan: 50');
    if (opt.yes) throw new Toxta(1);
  }
}

async function turSora(opt) {
  if (opt.tur) return opt.tur;
  if (opt.yes) {
    if (opt.papka !== undefined) return opt.port !== undefined ? 'aralash' : 'statik';
    return 'proxy';
  }
  return ui.tanla('Loyihangiz qanday?', [
    { nom: `Portda ishlaydigan ilova ${ui.rang.xira('(Node.js, Django, Laravel, Go, Next.js ...)')}`, qiymat: 'proxy' },
    { nom: `Tayyor fayllardan iborat sayt ${ui.rang.xira('(React/Vue build papkasi yoki oddiy HTML)')}`, qiymat: 'statik' },
    { nom: `Ikkalasi bitta domenda ${ui.rang.xira('(frontend fayllari + /api backend)')}`, qiymat: 'aralash' },
  ]);
}

async function papkaSora(opt) {
  let kiritilgan = opt.papka;
  const misol = WIN ? 'C:\\sayt\\dist' : '/var/www/sayt/dist';
  for (;;) {
    if (kiritilgan === undefined) kiritilgan = await ui.sora(`Sayt fayllari qaysi papkada? (masalan: ${misol})`);
    let papka = t.papkaTozala(kiritilgan);
    kiritilgan = undefined;

    let xato = null;
    if (!papka) xato = `Papkaning to'liq yo'lini yozing. Masalan: ${misol}`;
    else if (!fs.existsSync(papka) || !fs.statSync(papka).isDirectory()) xato = `${papka} degan papka topilmadi.`;
    if (xato) {
      ui.xato(xato);
      if (opt.yes) throw new Toxta(1);
      continue;
    }

    if (!fs.existsSync(path.join(papka, 'index.html'))) {
      const ichki = ['dist', 'build', 'out', 'public'].find((d) => fs.existsSync(path.join(papka, d, 'index.html')));
      if (ichki && (opt.yes || (await ui.haYoq(`Bu papkada index.html yo'q, lekin ${ichki}/ ichida bor. Shuni ishlataymi?`, true)))) {
        papka = `${papka}/${ichki}`;
      } else {
        ui.ogoh(`${papka} ichida index.html yo'q.`);
        ui.malumot("React/Vue loyihada avval «npm run build» qiling, keyin dist yoki build papkasini ko'rsating.");
        if (opt.yes) ui.ogoh("Baribir davom etilmoqda — index.html paydo bo'lmaguncha sayt ochilmaydi.");
        else if (!(await ui.haYoq('Baribir shu papka bilan davom etaymi?', false))) continue;
      }
    }
    ui.ok(`Sayt fayllari: ${papka}`);

    let spa = opt.spa;
    if (spa === undefined) {
      spa = opt.yes ? true : await ui.haYoq("Bu React, Vue kabi bir sahifali (SPA) saytmi? Oddiy HTML sayt bo'lsa «yo'q» deng", true);
    }
    return { papka, spa };
  }
}

async function apiSora(opt) {
  let kiritilgan = opt.api;
  let apiYollar;
  for (;;) {
    if (kiritilgan === undefined) {
      kiritilgan = opt.yes ? '/api' : await ui.sora("Qaysi manzillar backend'ga borsin? (bir nechta bo'lsa vergul bilan: /api, /socket.io)", '/api');
    }
    apiYollar = t.yollarAjrat(kiritilgan);
    kiritilgan = undefined;
    if (apiYollar) break;
    ui.xato("Manzillarni shunday yozing: /api   yoki   /api, /socket.io   (faqat harf, raqam, - va _)");
    if (opt.yes) throw new Toxta(1);
  }

  let apiKes = Boolean(opt.kes);
  if (apiYollar.length === 1 && opt.kes === undefined && !opt.yes) {
    const yol = apiYollar[0];
    const boshlanadi = await ui.haYoq(`Backend kodingizda manzillar ${yol} bilan boshlanadimi? (masalan: ${yol}/users)`, true);
    apiKes = !boshlanadi;
    if (apiKes) ui.malumot(ui.rang.xira(`Tushunarli: ${yol}/users so'rovi backend'ga /users bo'lib boradi.`));
  }
  return { apiYollar, apiKes };
}

async function papkaRuxsat(papka, info, domain, opt) {
  const index = path.join(papka, 'index.html');
  if (WIN || oqiyOladimi(info, fs.existsSync(index) ? index : papka) !== false) return papka;

  const nishon = `/var/www/${domain}`;
  ui.ogoh(`Nginx (${nginxFoydalanuvchi(info)} foydalanuvchisi) bu papkani o'qiy olmaydi: ${papka}`);
  ui.malumot("Shu holicha qolsa, sayt «403 Forbidden» ko'rsatadi. /root yoki /home ichidagi papkalarda shunday bo'ladi.");
  if (path.resolve(nishon) === path.resolve(papka)) return papka;
  if (opt.yes) {
    ui.malumot(`Tuzatish: fayllarni ${nishon} papkasiga ko'chiring.`);
    return papka;
  }
  const j = await ui.tanla('Nima qilamiz?', [
    { nom: `Fayllarni ${nishon} papkasiga nusxala ${ui.rang.xira('(tavsiya etiladi)')}`, qiymat: 'nusxa' },
    { nom: "Shu papkada qolsin, ruxsatni o'zim to'g'rilayman", qiymat: 'qol' },
  ]);
  if (j === 'qol') return papka;

  fs.mkdirSync(nishon, { recursive: true });
  const r = ishga('cp', ['-a', `${papka}/.`, nishon]);
  if (!r.ok) {
    ui.xato("Nusxalab bo'lmadi:");
    ui.blok(r.chiqish);
    return papka;
  }
  ishga('chmod', ['-R', 'a+rX', nishon]);
  ui.ok(`Fayllar nusxalandi: ${nishon}`);
  ui.malumot(ui.rang.xira('Eslab qoling: yangi build chiqarganingizda fayllarni shu papkaga qayta nusxalang.'));
  return nishon;
}

async function wwwSora(opt, domain, aliases) {
  const www = `www.${domain}`;
  if (!aliases.includes(www)) return 'yoq';
  if (opt.www) return opt.www;
  if (opt.yes) return 'yoq';
  return ui.tanla(`${www} bilan nima qilamiz?`, [
    { nom: `${www} ochilganda ${domain} ga o'tsin ${ui.rang.xira('(tavsiya etiladi)')}`, qiymat: 'asosiyga' },
    { nom: `${domain} ochilganda ${www} ga o'tsin`, qiymat: 'wwwga' },
    { nom: 'Ikkalasi ham alohida ochilaversin', qiymat: 'yoq' },
  ]);
}

function tavsif(sayt) {
  const tur = sayt.tur || 'proxy';
  const q = [`Domen:         ${[sayt.domain, ...(sayt.aliases || [])].join(', ')}`];
  if (tur === 'proxy') q.push(`Loyiha:        ${sayt.port}-portdagi ilova`);
  if (tur === 'statik') q.push(`Loyiha:        tayyor fayllar${sayt.spa === false ? '' : ' (SPA)'}`, `Papka:         ${sayt.papka}`);
  if (tur === 'aralash') {
    q.push(`Frontend:      ${sayt.papka}${sayt.spa === false ? '' : ' (SPA)'}`);
    q.push(`Backend:       ${sayt.port}-port  ←  ${(sayt.apiYollar || []).join(', ')}${sayt.apiKes ? ' (prefiks kesiladi)' : ''}`);
  }
  const www = `www.${sayt.domain}`;
  if ((sayt.aliases || []).includes(www) && sayt.www && sayt.www !== 'yoq') {
    q.push(`Yo'naltirish:  ${sayt.www === 'wwwga' ? `${sayt.domain} → ${www}` : `${www} → ${sayt.domain}`}`);
  }
  if (tur !== 'statik') q.push(`Fayl hajmi:    ${sayt.uploadMb} MB gacha`);
  if (sayt.cloudflare) q.push('Cloudflare:    ha');
  return q;
}

function qollash(sayt, info, mavjud) {
  const ad = ADAPTER[info.nom];
  for (const ish of ad.tayyorla(info)) ui.malumot(ui.rang.xira(ish));

  const eskiMatn = fs.existsSync(sayt.fayl) ? fs.readFileSync(sayt.fayl, 'utf8') : null;
  if (mavjud && eskiMatn !== null && ozgarganmi(mavjud)) {
    const nusxa = zaxira(sayt.fayl);
    if (nusxa) ui.malumot(ui.rang.xira(`Qo'lda o'zgartirilgan avvalgi fayl saqlab qo'yildi: ${nusxa}`));
  }
  saytYoz(sayt, info);

  let sinov = ad.sinov(info);
  if (!sinov.ok && /server_names_hash_bucket_size/.test(sinov.chiqish)) {
    const asl = fs.readFileSync(info.asosiy, 'utf8');
    if (ad.hashKengaytir(info)) {
      const qayta = ad.sinov(info);
      if (qayta.ok) {
        sinov = qayta;
        ui.malumot(ui.rang.xira(`Domen nomi uzun bo'lgani uchun ${info.asosiy} fayliga server_names_hash_bucket_size 128 qo'shildi`));
      } else {
        fs.writeFileSync(info.asosiy, asl, 'utf8');
      }
    }
  }
  if (!sinov.ok) {
    if (eskiMatn !== null && mavjud) {
      yoz(sayt.fayl, eskiMatn);
      holat.saytSaqla(mavjud);
    } else {
      ad.ochir(info, sayt);
      holat.saytOchir(sayt.domain);
    }
    ui.xato(`Yangi sozlama ${info.korinish} sinovidan o'tmadi, shuning uchun bekor qilindi:`);
    ui.blok(sinov.chiqish);
    return false;
  }
  ui.ok("Sozlama yozildi va sinovdan o'tdi");

  const yuk = ad.qaytaYukla(info);
  if (yuk.ok) ui.ok(yuk.xabar);
  else {
    ui.ogoh(`${info.korinish}'ni qayta yuklab bo'lmadi:`);
    ui.blok(yuk.xabar);
  }
  return true;
}

function sslBajar(sayt, info) {
  ui.yop();
  if (!top('certbot')) ui.jarayon("HTTPS uchun certbot kerak — o'rnatilmoqda...");
  ui.jarayon("Let's Encrypt'dan sertifikat olinmoqda...");
  const r = sslOrnat(sayt, info);
  if (r.ok) {
    const y = ADAPTER[sayt.server].qaytaYukla(info);
    if (!y.ok) ui.ogoh(y.xabar);
    ui.ok(`HTTPS yoqildi: https://${sayt.domain}`);
    return true;
  }
  if (r.sabab === 'certbot-yoq') {
    ui.ogoh("HTTPS uchun certbot dasturi kerak, u o'rnatilmagan.");
    ui.malumot("Uni o'zingiz o'rnating (masalan: sudo apt install certbot).");
    ui.malumot(`Keyin:      ${ui.rang.qalin(`sudo nginxuz ssl ${sayt.domain}`)}`);
  } else if (r.sabab === 'certbot-ornatilmadi') {
    ui.xato("certbot'ni o'rnatib bo'lmadi — yuqoridagi xabarni o'qing.");
    ui.malumot(`Qo'lda o'rnatish:  ${ui.rang.qalin(r.buyruq)}`);
    ui.malumot(`Keyin:             ${ui.rang.qalin(`sudo nginxuz ssl ${sayt.domain}`)}`);
  } else if (r.sabab === 'certbot-xato') {
    ui.xato("Sertifikat olib bo'lmadi — yuqoridagi certbot xabarini o'qing.");
    ui.malumot("Ko'p uchraydigan sabab: DNS hali kuchga kirmagan yoki 80-port tashqaridan yopiq.");
    if (sayt.cloudflare) ui.malumot("Cloudflare ishlatyapsiz: u yerda SSL rejimini vaqtincha «Flexible» qiling yoki bulutchani kulrang (DNS only) qilib, qayta urining.");
    ui.malumot(`Qayta urinish:  ${ui.rang.qalin(`sudo nginxuz ssl ${sayt.domain}`)}`);
  } else {
    ui.xato("HTTPS sozlamasi sinovdan o'tmadi, sayt avvalgi (HTTP) holatida qoldirildi:");
    ui.blok(r.chiqish || '');
  }
  return false;
}

async function bajar(opt) {
  if (opt.yes) {
    const tur = await turSora(opt);
    const yetishmaydi = [];
    if (opt.domain === undefined) yetishmaydi.push('--domain');
    if (tur !== 'statik' && opt.port === undefined) yetishmaydi.push('--port');
    if (tur !== 'proxy' && opt.papka === undefined) yetishmaydi.push('--papka');
    if (yetishmaydi.length) {
      ui.xato(`--yes bilan birga ${yetishmaydi.join(', ')} ham berilishi kerak.`);
      return 1;
    }
  }

  ui.qadam(1, 'Nginx');
  const info = await nginxTayyorla(opt);
  const ad = ADAPTER[info.nom];

  const oldin = tekshirVaTuzat(info);
  tuzatishHisobot(oldin);
  if (!oldin.ok) {
    ui.xato(`${info.korinish} sozlamalarida allaqachon xato bor. Avval shuni tuzatish kerak:`);
    ui.blok(oldin.chiqish);
    ui.malumot("Bu xato nginxuz yaratmagan faylda, shuning uchun nginxuz unga tegmaydi.");
    return 1;
  }

  ui.qadam(2, 'Loyiha');
  const tur = await turSora(opt);
  const loyiha = { tur };
  if (tur !== 'proxy') Object.assign(loyiha, await papkaSora(opt));
  if (tur !== 'statik') {
    const savol = tur === 'aralash' ? 'Backend qaysi portda ishlayapti? (masalan: 3000)' : undefined;
    Object.assign(loyiha, await portSora(opt, savol));
  }
  if (tur === 'aralash') Object.assign(loyiha, await apiSora(opt));

  ui.qadam(3, 'Domen');
  const { domain, aliases, dnsOk, cloudflare, mavjud } = await domainSora(opt);
  const www = await wwwSora(opt, domain, aliases);
  if (tur !== 'proxy') loyiha.papka = await papkaRuxsat(loyiha.papka, info, domain, opt);

  if (tur !== 'statik') {
    ui.qadam(4, 'Fayl yuklash hajmi');
    loyiha.uploadMb = await uploadSora(opt);
  }

  const y = ad.yollar(info, domain);
  const sayt = {
    domain,
    aliases,
    www,
    cloudflare,
    ...loyiha,
    server: info.nom,
    fayl: y.fayl,
    havola: y.havola,
    ssl: Boolean(mavjud && mavjud.ssl && sertBor(domain)),
    yaratilgan: (mavjud && mavjud.yaratilgan) || new Date().toISOString(),
  };

  ui.bosh();
  ui.malumot(ui.rang.qalin('Tekshirib oling:'));
  for (const q of tavsif(sayt)) ui.malumot(`    ${q}`);
  ui.malumot(`    Sozlama fayli: ${y.fayl}`);
  ui.bosh();
  if (!opt.yes && !(await ui.haYoq('Sozlama yozilsinmi?', true))) {
    ui.malumot("Hech narsa o'zgartirilmadi.");
    return 0;
  }

  if (!qollash(sayt, info, mavjud)) return 1;

  let https = sayt.ssl;
  if (https) {
    const yetmaydi = sertQamramaydi(sayt);
    if (yetmaydi.length) {
      ui.ogoh(`Mavjud SSL sertifikat ${yetmaydi.join(', ')} ni qamramaydi.`);
      ui.malumot(`Sertifikatni yangilash:  ${ui.rang.qalin(`sudo nginxuz ssl ${domain}`)}`);
    }
  }
  if (!WIN && !https && !opt.noSsl) {
    if (!dnsOk) {
      ui.bosh();
      ui.malumot(`DNS sozlangach bepul HTTPS o'rnatish:  ${ui.rang.qalin(`sudo nginxuz ssl ${domain}`)}`);
    } else if (opt.yes ? opt.ssl : (ui.bosh(), await ui.haYoq("Bepul HTTPS (SSL sertifikat) ham o'rnatilsinmi?", true))) {
      https = sslBajar(sayt, info);
    }
  }

  const kanon = www === 'wwwga' && aliases.includes(`www.${domain}`) ? `www.${domain}` : domain;
  ui.bosh();
  ui.ok(ui.rang.qalin('Tayyor!'));
  ui.malumot(`Saytingiz:      ${ui.rang.kok(`${https ? 'https' : 'http'}://${kanon}`)}`);
  ui.malumot(`Sozlama fayli:  ${ui.rang.kok(sayt.fayl)}`);
  ui.bosh();
  ui.malumot("Bu faylni qo'lda tahrirlashingiz mumkin. Tahrirdan keyin:");
  ui.malumot(`    ${ui.rang.qalin(`${sudo}nginxuz tekshir`)}`);
  ui.malumot("Agar xato qilib qo'ygan bo'lsangiz, nginxuz faylni qaytadan to'liq yozib beradi.");
  ui.bosh();
  ui.malumot(`Port, papka yoki hajmni o'zgartirish:  ${ui.rang.qalin(`${sudo}nginxuz ozgartir ${domain}`)}`);
  ui.malumot(`Sayt ochilmasa, sababini topish:       ${ui.rang.qalin(`${sudo}nginxuz holat ${domain}`)}`);
  if (!dnsOk) {
    ui.bosh();
    ui.ogoh("Esingizda bo'lsin: DNS sozlanmaguncha sayt domen orqali ochilmaydi.");
  }
  return 0;
}

async function usta(opt) {
  try {
    return await bajar(opt);
  } catch (e) {
    if (e instanceof Toxta) return e.kod;
    throw e;
  }
}

module.exports = {
  Toxta,
  usta,
  rootTekshir,
  tuzatishHisobot,
  sslBajar,
  yangilashTaklif,
  portSora,
  papkaSora,
  apiSora,
  uploadSora,
  papkaRuxsat,
  qollash,
  tavsif,
};
