'use strict';

const fs = require('fs');
const ui = require('./ui');
const { spawnSync } = require('child_process');
const { WIN, rootmi, yoz, top } = require('./tizim');
const ornat = require('./ornat');
const holat = require('./holat');
const t = require('./tekshiruv');
const { ADAPTER, saytYoz, tekshirVaTuzat, sslOrnat, sertBor } = require('./saytlar');

const JAMI = 4;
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

async function portSora(opt) {
  let kiritilgan = opt.port;
  for (;;) {
    if (kiritilgan === undefined) kiritilgan = await ui.sora('Loyihangiz qaysi portda ishlayapti? (masalan: 3000)');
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
  ui.malumot(ui.rang.xira("Cloudflare'da «Proxied» (to'q sariq bulutcha) yoqilgan bo'lsa IP boshqacha ko'rinadi —"));
  ui.malumot(ui.rang.xira('bu holda xavotir olmang, «Baribir davom et»ni tanlang.'));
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
      const qayta = await ui.haYoq(`${domain} avval sozlangan. Sozlamasi qaytadan yozilsinmi?`, true);
      if (!qayta) continue;
    }

    for (;;) {
      ui.jarayon(`${domain} uchun DNS tekshirilmoqda...`);
      const [ip, a] = await Promise.all([ipKutish, t.dnsA(domain)]);
      const meniki = new Set([ip, ...t.lokalIplar()].filter(Boolean));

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
        return { domain, aliases, dnsOk: true, mavjud };
      }

      dnsYoriqnoma(domain, ip, a);
      ui.bosh();
      if (opt.yes) {
        ui.ogoh("Baribir davom etilmoqda — DNS sozlanmaguncha sayt domen orqali ochilmaydi.");
        return { domain, aliases: [], dnsOk: false, mavjud };
      }
      const j = await ui.tanla('Nima qilamiz?', [
        { nom: "DNS'ni sozladim — qayta tekshir", qiymat: 'qayta' },
        { nom: "Baribir davom et (DNS'ni keyin sozlayman)", qiymat: 'davom' },
        { nom: 'Boshqa domen kiritaman', qiymat: 'boshqa' },
        { nom: 'Chiqish', qiymat: 'chiq' },
      ]);
      if (j === 'qayta') continue;
      if (j === 'davom') return { domain, aliases: [], dnsOk: false, mavjud };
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

    let xato = null;
    if (!Number.isInteger(mb) || mb < 1 || mb > 102400) xato = "1 dan 102400 gacha butun son kiriting (megabaytda). Masalan: 50";
    if (!xato) return mb;
    ui.xato(xato);
    if (opt.yes) throw new Toxta(1);
  }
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
    ui.malumot(`Qayta urinish:  ${ui.rang.qalin(`sudo nginxuz ssl ${sayt.domain}`)}`);
  } else {
    ui.xato("HTTPS sozlamasi sinovdan o'tmadi, sayt avvalgi (HTTP) holatida qoldirildi:");
    ui.blok(r.chiqish || '');
  }
  return false;
}

async function bajar(opt) {
  if (opt.yes && (opt.port === undefined || opt.domain === undefined)) {
    ui.xato('--yes bilan birga --port va --domain ham berilishi kerak.');
    return 1;
  }

  ui.qadam(1, JAMI, 'Nginx');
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

  ui.qadam(2, JAMI, 'Loyiha porti');
  const { port, upstream } = await portSora(opt);

  ui.qadam(3, JAMI, 'Domen');
  const { domain, aliases, dnsOk, mavjud } = await domainSora(opt);

  ui.qadam(4, JAMI, 'Fayl yuklash hajmi');
  const uploadMb = await uploadSora(opt);

  const y = ad.yollar(info, domain);
  ui.bosh();
  ui.malumot(ui.rang.qalin('Tekshirib oling:'));
  ui.malumot(`    Domen:         ${[domain, ...aliases].join(', ')}`);
  ui.malumot(`    Loyiha porti:  ${port}`);
  ui.malumot(`    Fayl hajmi:    ${uploadMb} MB gacha`);
  ui.malumot(`    Sozlama fayli: ${y.fayl}`);
  ui.bosh();
  if (!opt.yes && !(await ui.haYoq('Sozlama yozilsinmi?', true))) {
    ui.malumot("Hech narsa o'zgartirilmadi.");
    return 0;
  }

  for (const ish of ad.tayyorla(info)) ui.malumot(ui.rang.xira(ish));

  const eskiMatn = fs.existsSync(y.fayl) ? fs.readFileSync(y.fayl, 'utf8') : null;
  const sayt = {
    domain,
    aliases,
    port,
    upstream,
    uploadMb,
    server: info.nom,
    fayl: y.fayl,
    havola: y.havola,
    ssl: Boolean(mavjud && mavjud.ssl && sertBor(domain)),
    yaratilgan: (mavjud && mavjud.yaratilgan) || new Date().toISOString(),
  };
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
      yoz(y.fayl, eskiMatn);
      holat.saytSaqla(mavjud);
    } else {
      ad.ochir(info, sayt);
      holat.saytOchir(domain);
    }
    ui.xato(`Yangi sozlama ${info.korinish} sinovidan o'tmadi, shuning uchun bekor qilindi:`);
    ui.blok(sinov.chiqish);
    return 1;
  }
  ui.ok("Sozlama yozildi va sinovdan o'tdi");

  const yuk = ad.qaytaYukla(info);
  if (yuk.ok) ui.ok(yuk.xabar);
  else {
    ui.ogoh(`${info.korinish}'ni qayta yuklab bo'lmadi:`);
    ui.blok(yuk.xabar);
  }

  let https = sayt.ssl;
  if (!WIN && !https && !opt.noSsl) {
    if (!dnsOk) {
      ui.bosh();
      ui.malumot(`DNS sozlangach bepul HTTPS o'rnatish:  ${ui.rang.qalin(`sudo nginxuz ssl ${domain}`)}`);
    } else if (opt.yes ? opt.ssl : (ui.bosh(), await ui.haYoq("Bepul HTTPS (SSL sertifikat) ham o'rnatilsinmi?", true))) {
      https = sslBajar(sayt, info);
    }
  }

  ui.bosh();
  ui.ok(ui.rang.qalin('Tayyor!'));
  ui.malumot(`Saytingiz:      ${ui.rang.kok(`${https ? 'https' : 'http'}://${domain}`)}`);
  ui.malumot(`Sozlama fayli:  ${ui.rang.kok(sayt.fayl)}`);
  ui.bosh();
  ui.malumot("Bu faylni qo'lda tahrirlashingiz mumkin. Tahrirdan keyin:");
  ui.malumot(`    ${ui.rang.qalin(`${sudo}nginxuz tekshir`)}`);
  ui.malumot("Agar xato qilib qo'ygan bo'lsangiz, nginxuz faylni qaytadan to'liq yozib beradi.");
  if (!dnsOk) {
    ui.bosh();
    ui.ogoh("Esingizda bo'lsin: DNS sozlanmaguncha sayt domen orqali ochilmaydi.");
  }
  if (!WIN) {
    ui.bosh();
    ui.malumot(ui.rang.xira('Sayt ochilmasa, serverda 80 va 443 portlar ochiqligini tekshiring:'));
    ui.malumot(ui.rang.xira('    sudo ufw allow 80,443/tcp'));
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

module.exports = { usta, rootTekshir, tuzatishHisobot, sslBajar, yangilashTaklif };
