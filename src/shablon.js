'use strict';

const { CLOUDFLARE_V4, CLOUDFLARE_V6 } = require('./tekshiruv');

const CHIZIQ = '# ' + '-'.repeat(66);
const KENGAYTMALAR = 'css|js|mjs|map|jpg|jpeg|png|gif|ico|svg|webp|avif|woff|woff2|ttf|eot|mp4|webm|mp3|pdf';
const XESHLI_PAPKALAR = 'assets|static|_next/static';
const SONIYASIGA = 30;
const NAVBAT = 100;

const turi = (sayt) => sayt.tur || 'proxy';
const proxyBor = (sayt) => turi(sayt) !== 'statik';
const zona = (sayt) => `nginxuz_${sayt.domain.replace(/-/g, '__').replace(/\./g, '_')}`;

function manzil(sayt) {
  const host = sayt.upstream && sayt.upstream.includes(':') ? `[${sayt.upstream}]` : sayt.upstream || '127.0.0.1';
  return `${host}:${sayt.port}`;
}

function nomlar(sayt) {
  const aliases = sayt.aliases || [];
  const www = aliases.find((a) => a === `www.${sayt.domain}`);
  const rejim = sayt.www || 'yoq';
  if (!www || rejim === 'yoq') return { asosiy: [sayt.domain, ...aliases], yonaltir: [], kanon: null };
  const boshqa = aliases.filter((a) => a !== www);
  if (rejim === 'wwwga') return { asosiy: [www, ...boshqa], yonaltir: [sayt.domain], kanon: www };
  return { asosiy: [sayt.domain, ...boshqa], yonaltir: [www], kanon: sayt.domain };
}

function sarlavha(sayt) {
  return [
    CHIZIQ,
    `#  ${sayt.domain}  -  nginx sozlamasi (nginxuz yaratgan)`,
    '#',
    "#  Bu faylni qo'lda tahrirlashingiz mumkin.",
    '#  Tahrirdan keyin albatta tekshiring:   nginxuz tekshir',
    "#  Xato bo'lsa, nginxuz bu faylni qaytadan to'liq yozib beradi.",
    CHIZIQ,
    '',
  ];
}

function tinglash(muhit, ssl) {
  const q = [ssl ? '    listen 443 ssl;' : '    listen 80;'];
  if (muhit.ipv6) q.push(ssl ? '    listen [::]:443 ssl;' : '    listen [::]:80;');
  return q;
}

function sertifikat(muhit) {
  return [
    "    # SSL sertifikat (Let's Encrypt)",
    `    ssl_certificate ${muhit.ssl.cert};`,
    `    ssl_certificate_key ${muhit.ssl.key};`,
    '    ssl_protocols TLSv1.2 TLSv1.3;',
    '',
  ];
}

function acme(muhit) {
  if (!muhit.acmeDir) return [];
  return [
    "    # SSL sertifikat olish va yangilash uchun (o'chirmang)",
    '    location ^~ /.well-known/acme-challenge/ {',
    `        root ${muhit.acmeDir};`,
    '        default_type text/plain;',
    '    }',
    '',
  ];
}

function umumiy(sayt) {
  const q = ["    # Nginx versiyasi tashqariga ko'rsatilmaydi", '    server_tokens off;', ''];
  if (proxyBor(sayt)) {
    q.push('    # Yuklanadigan faylning eng katta hajmi (megabayt)', `    client_max_body_size ${sayt.uploadMb}m;`, '');
  }
  q.push(
    '    # Javoblarni siqish: sayt tezroq ochiladi',
    '    gzip on;',
    '    gzip_comp_level 5;',
    '    gzip_min_length 1024;',
    '    gzip_proxied any;',
    '    gzip_vary on;',
    '    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml application/rss+xml image/svg+xml;',
    '',
    '    # Xavfsizlik sarlavhalari',
    '    add_header X-Content-Type-Options "nosniff" always;',
    '    add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    '',
  );
  if (sayt.cloudflare) {
    q.push('    # Sayt Cloudflare ortida: mijozning haqiqiy IP manzili tiklanadi');
    for (const c of [...CLOUDFLARE_V4, ...CLOUDFLARE_V6]) q.push(`    set_real_ip_from ${c};`);
    q.push('    real_ip_header CF-Connecting-IP;', '');
  }
  return q;
}

function proxyBlok(sayt, joy, kes, izoh) {
  return [
    ...(izoh ? [`    # ${izoh}`] : []),
    `    location ${joy} {`,
    `        # Bitta IP manzildan soniyasiga ${SONIYASIGA} tadan ko'p so'rov kelsa, ortiqchasi rad etiladi (429)`,
    `        limit_req zone=${zona(sayt)} burst=${NAVBAT} nodelay;`,
    '        limit_req_status 429;',
    '',
    `        proxy_pass http://${manzil(sayt)}${kes ? '/' : ''};`,
    '        proxy_http_version 1.1;',
    '',
    '        # Loyihangiz mijozning haqiqiy manzilini bilishi uchun',
    '        proxy_set_header Host $host;',
    '        proxy_set_header X-Real-IP $remote_addr;',
    '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '        proxy_set_header X-Forwarded-Proto $scheme;',
    '',
    '        # WebSocket',
    '        proxy_set_header Upgrade $http_upgrade;',
    '        proxy_set_header Connection $connection_upgrade;',
    '',
    '        # Loyiha javobini kutish vaqti',
    '        proxy_connect_timeout 60s;',
    '        proxy_send_timeout 300s;',
    '        proxy_read_timeout 300s;',
    '    }',
    '',
  ];
}

function statikBlok(sayt) {
  const spa = sayt.spa !== false;
  return [
    '    # Sayt fayllari turgan papka',
    `    root "${sayt.papka}";`,
    '    index index.html;',
    '',
    "    # HTML keshlanmaydi: yangi versiya chiqarganingizda darhol ko'rinadi",
    '    location ~* \\.html$ {',
    '        expires -1;',
    '    }',
    '',
    '    # Build papkalaridagi fayllar (nomida xesh bor) uzoq keshlanadi',
    `    location ~* ^/(?:${XESHLI_PAPKALAR})/.+\\.(?:${KENGAYTMALAR})$ {`,
    '        try_files $uri =404;',
    '        expires 30d;',
    '    }',
    '',
    '    # Qolgan rasm, shrift va uslub fayllari',
    `    location ~* \\.(?:${KENGAYTMALAR})$ {`,
    '        try_files $uri =404;',
    '        expires 1h;',
    '    }',
    '',
    spa ? '    # Fayl topilmasa index.html beriladi (React/Vue router ishlashi uchun)' : '    # Fayl topilmasa 404 qaytadi',
    '    location / {',
    `        try_files $uri $uri/ ${spa ? '/index.html' : '=404'};`,
    '    }',
    '',
  ];
}

function qoidalar(sayt) {
  const t = turi(sayt);
  if (t === 'proxy') return proxyBlok(sayt, '/', false, `Barcha so'rovlar ${sayt.port}-portdagi loyihangizga uzatiladi`);
  if (t === 'statik') return statikBlok(sayt);
  const q = [];
  for (const yol of sayt.apiYollar || ['/api']) {
    const kes = Boolean(sayt.apiKes);
    q.push(...proxyBlok(sayt, `^~ ${yol}/`, kes, `${yol} bilan boshlanadigan so'rovlar ${sayt.port}-portdagi backend'ga uzatiladi`));
    q.push(...proxyBlok(sayt, `= ${yol}`, kes, null));
  }
  q.push(...statikBlok(sayt));
  return q;
}

function yop(q) {
  while (q[q.length - 1] === '') q.pop();
  q.push('}', '');
}

function nginxConf(sayt, muhit) {
  const n = nomlar(sayt);
  const q = sarlavha(sayt);

  if (proxyBor(sayt)) {
    q.push(
      "# WebSocket ulanishlari uchun (socket.io va shunga o'xshashlar)",
      'map $http_upgrade $connection_upgrade {',
      '    default upgrade;',
      "    ''      close;",
      '}',
      '',
      "# So'rovlar sonini cheklash: har bir IP manzil alohida sanaladi.",
      '# Rasm, uslub va skript fayllari hisobga kirmaydi.',
      'map $uri $nginxuz_mijoz {',
      '    default $binary_remote_addr;',
      `    "~*\\.(?:${KENGAYTMALAR})$" "";`,
      '}',
      `limit_req_zone $nginxuz_mijoz zone=${zona(sayt)}:10m rate=${SONIYASIGA}r/s;`,
      '',
    );
  }

  if (!muhit.ssl) {
    if (n.yonaltir.length) {
      q.push(`# ${n.yonaltir.join(', ')} -> ${n.kanon}`, 'server {', ...tinglash(muhit, false));
      q.push(`    server_name ${n.yonaltir.join(' ')};`, '', ...acme(muhit));
      q.push('    location / {', `        return 301 $scheme://${n.kanon}$request_uri;`, '    }');
      yop(q);
    }
    q.push('server {', ...tinglash(muhit, false), `    server_name ${n.asosiy.join(' ')};`, '');
    q.push(...umumiy(sayt), ...acme(muhit), ...qoidalar(sayt));
    yop(q);
    return q.join('\n');
  }

  q.push("# HTTP orqali kelganlarni HTTPS ga yo'naltirish", 'server {', ...tinglash(muhit, false));
  q.push(`    server_name ${[...n.asosiy, ...n.yonaltir].join(' ')};`, '', ...acme(muhit));
  q.push('    location / {', `        return 301 https://${n.kanon || '$host'}$request_uri;`, '    }');
  yop(q);

  if (n.yonaltir.length) {
    q.push(`# ${n.yonaltir.join(', ')} -> ${n.kanon}`, 'server {', ...tinglash(muhit, true));
    q.push(`    server_name ${n.yonaltir.join(' ')};`, '', ...sertifikat(muhit));
    q.push('    location / {', `        return 301 https://${n.kanon}$request_uri;`, '    }');
    yop(q);
  }

  q.push('server {', ...tinglash(muhit, true), `    server_name ${n.asosiy.join(' ')};`, '');
  q.push(...sertifikat(muhit), ...umumiy(sayt), ...qoidalar(sayt));
  yop(q);
  return q.join('\n');
}

module.exports = { nginxConf, nomlar, turi };
