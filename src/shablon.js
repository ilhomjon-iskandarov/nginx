'use strict';

const CHIZIQ = '# ' + '-'.repeat(66);

function sarlavha(sayt, server) {
  return [
    CHIZIQ,
    `#  ${sayt.domain}  -  ${server} sozlamasi (nginxuz yaratgan)`,
    '#',
    "#  Bu faylni qo'lda tahrirlashingiz mumkin.",
    '#  Tahrirdan keyin albatta tekshiring:   nginxuz tekshir',
    "#  Xato bo'lsa, nginxuz bu faylni qaytadan to'liq yozib beradi.",
    CHIZIQ,
    '',
  ];
}

function manzil(sayt) {
  const host = sayt.upstream && sayt.upstream.includes(':') ? `[${sayt.upstream}]` : sayt.upstream || '127.0.0.1';
  return `${host}:${sayt.port}`;
}

function nginxProxy(sayt) {
  return [
    `    # Barcha so'rovlar ${sayt.port}-portdagi loyihangizga uzatiladi`,
    '    location / {',
    `        proxy_pass http://${manzil(sayt)};`,
    '        proxy_http_version 1.1;',
    '',
    "        # Loyihangiz mijozning haqiqiy manzilini bilishi uchun",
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
  ];
}

function nginxAcme(muhit) {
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

function nginxConf(sayt, muhit) {
  const nomlar = [sayt.domain, ...(sayt.aliases || [])].join(' ');
  const hajm = [
    '    # Yuklanadigan faylning eng katta hajmi (megabayt)',
    `    client_max_body_size ${sayt.uploadMb}m;`,
    '',
  ];
  const q = sarlavha(sayt, 'nginx');

  q.push(
    '# WebSocket ulanishlari uchun (socket.io va shunga o\'xshashlar)',
    'map $http_upgrade $connection_upgrade {',
    '    default upgrade;',
    "    ''      close;",
    '}',
    '',
  );

  if (!muhit.ssl) {
    q.push('server {', '    listen 80;');
    if (muhit.ipv6) q.push('    listen [::]:80;');
    q.push(`    server_name ${nomlar};`, '', ...hajm, ...nginxAcme(muhit), ...nginxProxy(sayt), '}', '');
    return q.join('\n');
  }

  q.push('# HTTP orqali kelganlarni HTTPS ga yo\'naltirish', 'server {', '    listen 80;');
  if (muhit.ipv6) q.push('    listen [::]:80;');
  q.push(
    `    server_name ${nomlar};`,
    '',
    ...nginxAcme(muhit),
    '    location / {',
    '        return 301 https://$host$request_uri;',
    '    }',
    '}',
    '',
    'server {',
    '    listen 443 ssl;',
  );
  if (muhit.ipv6) q.push('    listen [::]:443 ssl;');
  q.push(
    `    server_name ${nomlar};`,
    '',
    '    # SSL sertifikat (Let\'s Encrypt)',
    `    ssl_certificate ${muhit.ssl.cert};`,
    `    ssl_certificate_key ${muhit.ssl.key};`,
    '    ssl_protocols TLSv1.2 TLSv1.3;',
    '',
    ...hajm,
    ...nginxProxy(sayt),
    '}',
    '',
  );
  return q.join('\n');
}

module.exports = { nginxConf };
