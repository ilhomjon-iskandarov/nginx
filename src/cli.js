'use strict';

const ui = require('./ui');
const { WIN } = require('./tizim');
const holat = require('./holat');
const t = require('./tekshiruv');
const { ADAPTER, tekshirVaTuzat, ozgarganmi, saytOchir } = require('./saytlar');
const { usta, rootTekshir, tuzatishHisobot, sslBajar, yangilashTaklif, tavsif } = require('./usta');
const { ozgartir } = require('./ozgartir');
const { tashxis } = require('./tashxis');
const yangilanish = require('./yangilanish');
const { version } = require('../package.json');

const sudo = WIN ? '' : 'sudo ';

function ajrat(argv) {
  const opt = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const qiymat = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} dan keyin qiymat yozilishi kerak.`);
      return v;
    };
    if (a === '--port' || a === '-p') opt.port = qiymat();
    else if (a === '--domain' || a === '--domen' || a === '-d') opt.domain = qiymat();
    else if (a === '--upload' || a === '-u') opt.upload = qiymat();
    else if (a === '--tur') opt.tur = qiymat().toLowerCase();
    else if (a === '--papka') opt.papka = qiymat();
    else if (a === '--api') opt.api = qiymat();
    else if (a === '--kes') opt.kes = true;
    else if (a === '--spa') opt.spa = true;
    else if (a === '--no-spa') opt.spa = false;
    else if (a === '--www') opt.www = qiymat().toLowerCase();
    else if (a === '--yes' || a === '--ha' || a === '-y') opt.yes = true;
    else if (a === '--yangila') opt.yangila = true;
    else if (a === '--ssl') opt.ssl = true;
    else if (a === '--no-ssl') opt.noSsl = true;
    else if (a === '--help' || a === '-h') opt._.unshift('yordam');
    else if (a === '--version' || a === '-v') opt._.unshift('versiya');
    else if (a.startsWith('-')) throw new Error(`Noma'lum bayroq: ${a}   (yordam: nginxuz yordam)`);
    else opt._.push(a);
  }
  if (opt.tur && !['proxy', 'statik', 'aralash'].includes(opt.tur)) throw new Error('--tur faqat proxy, statik yoki aralash bo\'lishi mumkin.');
  if (opt.www && !['asosiyga', 'wwwga', 'yoq'].includes(opt.www)) throw new Error('--www faqat asosiyga, wwwga yoki yoq bo\'lishi mumkin.');
  return opt;
}

function yordam() {
  const q = ui.rang.qalin;
  console.log(`
${q('nginxuz')} v${version} — Nginx sozlamasini siz uchun yozib beradi

${q('Buyruqlar:')}
  nginxuz                    Yangi saytni sozlash (savol-javob orqali)
  nginxuz holat <domen>      Sayt nega ochilmayotganini tekshirish
  nginxuz ozgartir <domen>   Port, papka, fayl hajmi yoki www'ni o'zgartirish
  nginxuz tekshir            Sozlamalarni tekshirish; qo'lda tahrirda xato
                             qilingan bo'lsa, faylni qaytadan to'liq yozadi
  nginxuz royxat             Sozlangan saytlar va fayl yo'llari
  nginxuz ochir <domen>      Sayt sozlamasini o'chirish
  nginxuz ssl <domen>        Bepul HTTPS o'rnatish (faqat Linux)
  nginxuz yangila            Nginx'ni eng so'nggi versiyaga yangilash (faqat Linux)
  nginxuz yordam             Shu yordam

${q('Savolsiz ishlatish (skriptlar uchun):')}
  nginxuz --port 3000 --domain example.uz --upload 50 --yes
  nginxuz --papka /var/www/sayt/dist --domain example.uz --yes
  nginxuz --papka /var/www/sayt/dist --port 3000 --api /api --domain example.uz --yes
  nginxuz ozgartir example.uz --port 4000 --yes

  --domain, -d <domen>    Domen nomi
  --port, -p <son>        Ilova (backend) ishlayotgan port
  --papka <yo'l>          Tayyor sayt fayllari turgan papka
  --api <manzillar>       Backend'ga boradigan manzillar (standart: /api)
  --kes                   Backend'ga uzatishda /api prefiksini olib tashlash
  --no-spa                Oddiy HTML sayt (topilmagan sahifa uchun 404)
  --www <rejim>           asosiyga | wwwga | yoq
  --upload, -u <MB>       Yuklanadigan faylning eng katta hajmi (standart: 10)
  --yes, -y               Hech narsa so'ramasdan bajarish
  --ssl / --no-ssl        HTTPS o'rnatish / o'rnatmaslik
  --yangila               Nginx eskirgan bo'lsa, savolsiz yangilash
${WIN ? '' : "\nRoot huquqi kerak bo'lsa, nginxuz sudo parolini o'zi so'raydi.\n"}`);
  return 0;
}

function tekshir() {
  if (!rootTekshir()) return 1;
  const saytlar = Object.values(holat.oqi().saytlar);
  if (!saytlar.length) {
    ui.malumot(`Hali birorta sayt sozlanmagan. Boshlash uchun:  ${ui.rang.qalin(`${sudo}nginxuz`)}`);
    return 0;
  }

  let kod = 0;
  for (const nom of ['nginx']) {
    const meniki = saytlar.filter((s) => s.server === nom);
    if (!meniki.length) continue;
    const info = ADAPTER[nom].topish();
    if (!info) {
      ui.xato(`${nom} topilmadi, holbuki unga ${meniki.length} ta sayt sozlangan.`);
      kod = 1;
      continue;
    }

    ui.jarayon(`${info.korinish} sozlamalari tekshirilmoqda...`);
    const natija = tekshirVaTuzat(info);
    tuzatishHisobot(natija);
    const tuzatilgan = new Set(natija.tuzatilgan.map((x) => x.domain));

    if (!natija.ok) {
      ui.xato(`${info.korinish} sozlamalarida xato qoldi:`);
      ui.blok(natija.chiqish);
      ui.malumot("Bu xato nginxuz yaratmagan faylda, shuning uchun nginxuz unga tegmadi. Uni o'zingiz tuzating.");
      kod = 1;
      continue;
    }
    for (const s of meniki) {
      if (tuzatilgan.has(s.domain)) continue;
      ui.ok(ozgarganmi(s) ? `${s.domain} — qo'lda o'zgartirilgan, xato yo'q` : `${s.domain} — joyida`);
    }
    const yuk = ADAPTER[nom].qaytaYukla(info);
    if (yuk.ok) ui.ok(`${yuk.xabar} — o'zgarishlar kuchga kirdi`);
    else {
      ui.ogoh(`${info.korinish}'ni qayta yuklab bo'lmadi:`);
      ui.blok(yuk.xabar);
      kod = 1;
    }
  }
  return kod;
}

function royxat() {
  const saytlar = Object.values(holat.oqi().saytlar);
  if (!saytlar.length) {
    ui.malumot(`Hali birorta sayt sozlanmagan. Boshlash uchun:  ${ui.rang.qalin(`${sudo}nginxuz`)}`);
    return 0;
  }
  for (const s of saytlar) {
    console.log('');
    console.log(`${ui.rang.qalin(ui.rang.kok(s.domain))}${s.aliases && s.aliases.length ? ui.rang.xira(`  (+ ${s.aliases.join(', ')})`) : ''}`);
    for (const q of tavsif(s).slice(1)) ui.malumot(q);
    ui.malumot(`HTTPS:         ${s.ssl ? 'bor' : "yo'q"}`);
    ui.malumot(`Sozlama fayli: ${s.fayl}`);
  }
  console.log('');
  return 0;
}

function saytTop(kiritilgan, buyruq) {
  if (!kiritilgan) {
    ui.xato(`Domenni ham yozing. Masalan:  ${sudo}nginxuz ${buyruq} example.uz`);
    return null;
  }
  const domain = t.domainTozala(kiritilgan);
  const sayt = domain && holat.oqi().saytlar[domain];
  if (!sayt) {
    ui.xato(`${kiritilgan} nginxuz orqali sozlanmagan. Ro'yxatni ko'rish:  nginxuz royxat`);
    return null;
  }
  const info = ADAPTER[sayt.server].topish();
  if (!info) {
    ui.xato(`${sayt.server} bu serverda topilmadi.`);
    return null;
  }
  return { sayt, info };
}

async function ochir(opt) {
  if (!rootTekshir()) return 1;
  const x = saytTop(opt._[1], 'ochir');
  if (!x) return 1;
  if (!opt.yes && !(await ui.haYoq(`${x.sayt.domain} sozlamasi o'chirilsinmi?`, false))) {
    ui.malumot("Hech narsa o'zgartirilmadi.");
    return 0;
  }
  saytOchir(x.sayt, x.info);
  ui.ok(`${x.sayt.domain} sozlamasi o'chirildi`);
  const ad = ADAPTER[x.sayt.server];
  if (ad.sinov(x.info).ok) {
    const yuk = ad.qaytaYukla(x.info);
    if (yuk.ok) ui.ok(yuk.xabar);
  }
  return 0;
}

function ssl(opt) {
  if (WIN) {
    ui.xato("HTTPS o'rnatish hozircha faqat Linux serverlarda ishlaydi.");
    return 1;
  }
  if (!rootTekshir()) return 1;
  const x = saytTop(opt._[1], 'ssl');
  if (!x) return 1;
  return sslBajar(x.sayt, x.info) ? 0 : 1;
}

async function ozgartirBuyruq(opt) {
  if (!rootTekshir()) return 1;
  const x = saytTop(opt._[1], 'ozgartir');
  if (!x) return 1;
  return ozgartir(x.sayt, x.info, opt);
}

async function holatBuyruq(opt) {
  if (!rootTekshir()) return 1;
  const x = saytTop(opt._[1], 'holat');
  if (!x) return 1;
  return (await tashxis(x.sayt, x.info)) ? 1 : 0;
}

async function yangila(opt) {
  if (WIN) {
    ui.xato("Nginx'ni avtomatik yangilash hozircha faqat Linux serverlarda ishlaydi.");
    return 1;
  }
  if (!rootTekshir()) return 1;
  const info = ADAPTER.nginx.topish();
  if (!info) {
    ui.xato(`Nginx o'rnatilmagan. Boshlash uchun:  ${sudo}nginxuz`);
    return 1;
  }
  await yangilashTaklif(info, opt, true);
  return 0;
}

async function buyruq(opt) {
  const b = (opt._[0] || '').toLowerCase().replace(/['`‘’]/g, '');
  if (['', 'yangi', 'tekshir', 'royxat', 'ochir', 'ssl', 'yangila', 'ozgartir', 'holat'].includes(b)) await yangilanish.tekshir(opt);
  switch (b) {
    case '':
    case 'yangi':
      if (!rootTekshir()) return 1;
      ui.banner(version);
      return usta(opt);
    case 'tekshir':
      return tekshir();
    case 'royxat':
      return royxat();
    case 'ochir':
      return ochir(opt);
    case 'ssl':
      return ssl(opt);
    case 'yangila':
      return yangila(opt);
    case 'ozgartir':
      return ozgartirBuyruq(opt);
    case 'holat':
      return holatBuyruq(opt);
    case 'yordam':
      return yordam();
    case 'versiya':
      console.log(version);
      return 0;
    default:
      ui.xato(`Noma'lum buyruq: ${opt._[0]}`);
      ui.malumot('Buyruqlar ro\'yxati:  nginxuz yordam');
      return 1;
  }
}

async function ishga(argv) {
  let kod = 1;
  try {
    kod = await buyruq(ajrat(argv));
  } catch (e) {
    if (e && (e.code === 'EACCES' || e.code === 'EPERM')) {
      ui.xato(`Ruxsat yetmadi: ${e.path || e.message}`);
      ui.malumot(WIN ? 'Terminalni «Administrator sifatida» ochib, qaytadan urinib ko\'ring.' : 'sudo bilan ishga tushiring:  sudo nginxuz');
    } else {
      ui.xato(e && e.message ? e.message : String(e));
      if (process.env.NGINXUZ_DEBUG && e && e.stack) console.error(e.stack);
    }
  }
  ui.yop();
  process.exitCode = kod;
}

module.exports = { ishga, ajrat };
