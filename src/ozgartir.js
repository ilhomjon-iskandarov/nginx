'use strict';

const ui = require('./ui');
const { ozgarganmi } = require('./saytlar');
const { Toxta, portSora, papkaSora, apiSora, uploadSora, papkaRuxsat, qollash, tavsif } = require('./usta');

const WWW = { asosiyga: 'asosiyga', wwwga: 'wwwga', yoq: 'yoq' };

async function wwwTanla(sayt) {
  const www = `www.${sayt.domain}`;
  return ui.tanla(`${www} bilan nima qilamiz?`, [
    { nom: `${www} ochilganda ${sayt.domain} ga o'tsin`, qiymat: 'asosiyga' },
    { nom: `${sayt.domain} ochilganda ${www} ga o'tsin`, qiymat: 'wwwga' },
    { nom: 'Ikkalasi ham alohida ochilaversin', qiymat: 'yoq' },
  ]);
}

async function bayroqlar(yangi, info, opt) {
  const tur = yangi.tur || 'proxy';
  let bor = false;
  if (opt.port !== undefined && tur !== 'statik') {
    Object.assign(yangi, await portSora({ port: opt.port, yes: true }));
    bor = true;
  }
  if (opt.upload !== undefined && tur !== 'statik') {
    yangi.uploadMb = await uploadSora({ upload: opt.upload, yes: true });
    bor = true;
  }
  if (opt.papka !== undefined && tur !== 'proxy') {
    const p = await papkaSora({ papka: opt.papka, spa: opt.spa === undefined ? yangi.spa : opt.spa, yes: true });
    yangi.papka = await papkaRuxsat(p.papka, info, yangi.domain, { yes: true });
    yangi.spa = p.spa;
    bor = true;
  }
  if (opt.api !== undefined && tur === 'aralash') {
    Object.assign(yangi, await apiSora({ api: opt.api, kes: opt.kes === undefined ? yangi.apiKes : opt.kes, yes: true }));
    bor = true;
  }
  if (opt.www !== undefined && WWW[opt.www]) {
    yangi.www = opt.www;
    bor = true;
  }
  return bor;
}

async function saqla(sayt, yangi, info, opt) {
  if (JSON.stringify(sayt) === JSON.stringify(yangi)) {
    ui.malumot("Hech narsa o'zgarmadi.");
    return 0;
  }
  if (ozgarganmi(sayt)) {
    ui.ogoh("Bu sayt sozlamasini qo'lda o'zgartirgansiz. Saqlansa, fayl qaytadan yoziladi va o'sha o'zgarishlar yo'qoladi (nusxasi saqlab qo'yiladi).");
    if (!opt.yes && !(await ui.haYoq('Davom etaymi?', false))) {
      ui.malumot("Hech narsa o'zgartirilmadi.");
      return 0;
    }
  }
  return qollash(yangi, info, sayt) ? 0 : 1;
}

async function bajar(sayt, info, opt) {
  const yangi = JSON.parse(JSON.stringify(sayt));
  const tur = yangi.tur || 'proxy';
  const wwwBor = (yangi.aliases || []).includes(`www.${yangi.domain}`);

  if (await bayroqlar(yangi, info, opt)) return saqla(sayt, yangi, info, opt);
  if (opt.yes) {
    ui.xato("--yes bilan nimani o'zgartirishni ham yozing. Masalan: --port 4000 yoki --upload 50");
    return 1;
  }

  for (;;) {
    ui.bosh();
    for (const q of tavsif(yangi)) ui.malumot(q);
    ui.bosh();
    const v = [];
    if (tur !== 'statik') v.push({ nom: `Port ${ui.rang.xira(`(hozir: ${yangi.port})`)}`, qiymat: 'port' });
    if (tur !== 'proxy') v.push({ nom: `Sayt papkasi ${ui.rang.xira(`(hozir: ${yangi.papka})`)}`, qiymat: 'papka' });
    if (tur === 'aralash') v.push({ nom: `Backend manzillari ${ui.rang.xira(`(hozir: ${yangi.apiYollar.join(', ')})`)}`, qiymat: 'api' });
    if (tur !== 'statik') v.push({ nom: `Fayl hajmi ${ui.rang.xira(`(hozir: ${yangi.uploadMb} MB)`)}`, qiymat: 'upload' });
    if (wwwBor) v.push({ nom: "www yo'naltirish", qiymat: 'www' });
    v.push({ nom: ui.rang.yashil('Saqlash'), qiymat: 'saqla' }, { nom: 'Bekor qilish', qiymat: 'bekor' });

    const j = await ui.tanla("Nimani o'zgartiramiz?", v);
    if (j === 'port') Object.assign(yangi, await portSora({}, 'Yangi port?'));
    else if (j === 'papka') {
      const p = await papkaSora({});
      yangi.papka = await papkaRuxsat(p.papka, info, yangi.domain, {});
      yangi.spa = p.spa;
    } else if (j === 'api') Object.assign(yangi, await apiSora({}));
    else if (j === 'upload') yangi.uploadMb = await uploadSora({});
    else if (j === 'www') yangi.www = await wwwTanla(yangi);
    else if (j === 'saqla') return saqla(sayt, yangi, info, opt);
    else {
      ui.malumot("Hech narsa o'zgartirilmadi.");
      return 0;
    }
  }
}

async function ozgartir(sayt, info, opt) {
  try {
    return await bajar(sayt, info, opt);
  } catch (e) {
    if (e instanceof Toxta) return e.kod;
    throw e;
  }
}

module.exports = { ozgartir };
