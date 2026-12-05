'use strict';

const readline = require('readline');

const rangli = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const boya = (kod) => (s) => (rangli ? `\x1b[${kod}m${s}\x1b[0m` : String(s));
const rang = {
  qizil: boya(31),
  yashil: boya(32),
  sariq: boya(33),
  kok: boya(36),
  qalin: boya(1),
  xira: boya(2),
};

let rl = null;
let navbat = [];
let kutuvchi = null;
let kirishTugadi = false;

function och() {
  if (rl) return;
  const men = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl = men;
  men.on('line', (qator) => {
    if (kutuvchi) {
      const k = kutuvchi;
      kutuvchi = null;
      k(qator);
    } else {
      navbat.push(qator);
    }
  });
  men.on('SIGINT', () => {
    console.log('\n' + rang.sariq('Bekor qilindi.'));
    process.exit(130);
  });
  men.on('close', () => {
    if (rl !== men) return; // o'zimiz yopganmiz
    rl = null;
    kirishTugadi = true;
    if (kutuvchi) {
      console.log('\n' + rang.sariq("Javob kiritilmadi, to'xtatildi."));
      process.exit(1);
    }
  });
}

function yop() {
  if (!rl) return;
  const eski = rl;
  rl = null;
  eski.close();
}

function sora(savol, standart) {
  och();
  const bor = standart !== undefined && standart !== null && standart !== '';
  const matn = `${rang.kok('?')} ${rang.qalin(savol)}${bor ? rang.xira(` [${standart}]`) : ''}: `;
  return new Promise((hal) => {
    const tayyor = (qator) => {
      if (!process.stdin.isTTY) process.stdout.write(qator + '\n');
      const t = qator.trim();
      hal(t === '' && bor ? String(standart) : t);
    };
    rl.setPrompt(matn);
    rl.prompt();
    if (navbat.length) tayyor(navbat.shift());
    else if (kirishTugadi) {
      console.log('\n' + rang.sariq("Javob kiritilmadi, to'xtatildi."));
      process.exit(1);
    } else kutuvchi = tayyor;
  });
}

async function haYoq(savol, standart = true) {
  for (;;) {
    const j = (await sora(`${savol} (ha/yo'q)`, standart ? 'ha' : "yo'q")).toLowerCase();
    if (['ha', 'h', 'xa', 'yes'].includes(j)) return true;
    if (["yo'q", 'yoq', 'yo`q', 'yo‘q', 'yo’q', 'n', 'no'].includes(j)) return false;
    ogoh(`Iltimos, "ha" yoki "yo'q" deb yozing.`);
  }
}

async function tanla(savol, variantlar) {
  console.log(`${rang.kok('?')} ${rang.qalin(savol)}`);
  variantlar.forEach((v, i) => console.log(`    ${rang.kok(i + 1 + ')')} ${v.nom}`));
  for (;;) {
    const j = await sora('Raqamini kiriting', 1);
    const n = Number(j);
    if (Number.isInteger(n) && n >= 1 && n <= variantlar.length) return variantlar[n - 1].qiymat;
    ogoh(`1 dan ${variantlar.length} gacha raqam kiriting.`);
  }
}

const ok = (m) => console.log(`${rang.yashil('✓')} ${m}`);
const xato = (m) => console.log(`${rang.qizil('✗')} ${m}`);
const ogoh = (m) => console.log(`${rang.sariq('!')} ${m}`);
const malumot = (m) => console.log(`  ${m}`);
const jarayon = (m) => console.log(rang.xira(`… ${m}`));
const bosh = () => console.log('');

function qadam(n, jami, nom) {
  console.log('');
  console.log(rang.qalin(rang.kok(`[${n}/${jami}] ${nom}`)));
}

function banner(versiya) {
  console.log('');
  console.log(rang.qalin(rang.kok('  nginxuz')) + rang.xira(`  v${versiya}`));
  console.log(rang.xira('  Nginx sozlamasini siz uchun yozib beradi'));
}

function blok(matn) {
  for (const q of String(matn).split(/\r?\n/)) console.log(rang.xira('  │ ') + q);
}

module.exports = {
  rang,
  sora,
  haYoq,
  tanla,
  yop,
  ok,
  xato,
  ogoh,
  malumot,
  jarayon,
  bosh,
  qadam,
  banner,
  blok,
};
