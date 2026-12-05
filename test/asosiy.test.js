'use strict';

const test = require('node:test');
const assert = require('node:assert');
const t = require('../src/tekshiruv');
const { nginxConf } = require('../src/shablon');
const { ajrat } = require('../src/cli');

const sayt = { domain: 'example.uz', aliases: ['www.example.uz'], port: 3000, upstream: '127.0.0.1', uploadMb: 50 };
const oddiy = { ipv6: true, acmeDir: '/var/www/nginxuz-acme', ssl: null };
const ssl = { ...oddiy, ssl: { cert: '/c/fullchain.pem', key: '/c/privkey.pem' } };

test('port tekshiruvi', () => {
  assert.strictEqual(t.portTogri('3000'), 3000);
  assert.strictEqual(t.portTogri(' 8080 '), 8080);
  for (const x of ['0', '65536', 'abc', '30.5', '', '-1']) assert.strictEqual(t.portTogri(x), null);
});

test('domen tozalash', () => {
  assert.strictEqual(t.domainTozala('Example.UZ'), 'example.uz');
  assert.strictEqual(t.domainTozala('https://api.example.uz/yol?a=1'), 'api.example.uz');
  assert.strictEqual(t.domainTozala('example.uz:8080'), 'example.uz');
  assert.strictEqual(t.domainTozala('example.uz.'), 'example.uz');
  for (const x of ['', 'localhost', 'exa mple.uz', '-a.uz', 'a..uz', '192.168.1.1', 'example.uz; rm -rf /', 'a.uz{']) {
    assert.strictEqual(t.domainTozala(x), null, x);
  }
});

test('DNS yozuvidagi nom', () => {
  assert.deepStrictEqual(t.dnsNom('example.uz'), { nom: '@', asosiy: 'example.uz' });
  assert.deepStrictEqual(t.dnsNom('api.example.uz'), { nom: 'api', asosiy: 'example.uz' });
  assert.deepStrictEqual(t.dnsNom('shop.co.uz'), { nom: '@', asosiy: 'shop.co.uz' });
  assert.deepStrictEqual(t.dnsNom('api.shop.co.uz'), { nom: 'api', asosiy: 'shop.co.uz' });
});

test('nginx sozlamasi', () => {
  const m = nginxConf(sayt, oddiy);
  assert.match(m, /server_name example\.uz www\.example\.uz;/);
  assert.match(m, /client_max_body_size 50m;/);
  assert.match(m, /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
  assert.match(m, /listen \[::\]:80;/);
  assert.doesNotMatch(m, /443/);
  assert.strictEqual((m.match(/\{/g) || []).length, (m.match(/\}/g) || []).length);
});

test('nginx: IPv6 manzil va IPv6siz server', () => {
  const m = nginxConf({ ...sayt, upstream: '::1' }, { ...oddiy, ipv6: false, acmeDir: null });
  assert.match(m, /proxy_pass http:\/\/\[::1\]:3000;/);
  assert.doesNotMatch(m, /listen \[::\]/);
  assert.doesNotMatch(m, /acme-challenge/);
});

test('nginx HTTPS sozlamasi', () => {
  const m = nginxConf(sayt, ssl);
  assert.match(m, /listen 443 ssl;/);
  assert.match(m, /ssl_certificate \/c\/fullchain\.pem;/);
  assert.match(m, /return 301 https:\/\/\$host\$request_uri;/);
});

test('bayroqlar', () => {
  const o = ajrat(['--port', '3000', '-d', 'a.uz', '--yes', 'tekshir']);
  assert.strictEqual(o.port, '3000');
  assert.strictEqual(o.domain, 'a.uz');
  assert.strictEqual(o.yes, true);
  assert.deepStrictEqual(o._, ['tekshir']);
  assert.throws(() => ajrat(['--port']));
  assert.throws(() => ajrat(['--nomalum']));
});

test('statik sayt', () => {
  const m = nginxConf({ domain: 'a.uz', aliases: [], tur: 'statik', papka: '/var/www/a', spa: true }, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(m, /root "\/var\/www\/a";/);
  assert.match(m, /try_files \$uri \$uri\/ \/index\.html;/);
  assert.doesNotMatch(m, /proxy_pass|limit_req|client_max_body_size|X-Frame-Options|Strict-Transport/);
  assert.match(m, /gzip on;/);
  assert.match(m, /X-Content-Type-Options "nosniff" always/);
  const oddiy = nginxConf({ domain: 'a.uz', aliases: [], tur: 'statik', papka: '/var/www/a', spa: false }, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(oddiy, /try_files \$uri \$uri\/ =404;/);
});

test('frontend + backend bitta domenda', () => {
  const sayt = { domain: 'a.uz', aliases: [], tur: 'aralash', papka: '/var/www/a', port: 3000, upstream: '127.0.0.1', uploadMb: 20, apiYollar: ['/api', '/socket.io'] };
  const m = nginxConf(sayt, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(m, /location \^~ \/api\/ \{/);
  assert.match(m, /location \^~ \/socket\.io\/ \{/);
  assert.match(m, /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
  assert.match(m, /limit_req_zone \$nginxuz_mijoz zone=nginxuz_a_uz:10m/);
  assert.equal(m.split('add_header').length - 1, 2);
  const kesilgan = nginxConf({ ...sayt, apiYollar: ['/api'], apiKes: true }, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(kesilgan, /proxy_pass http:\/\/127\.0\.0\.1:3000\/;/);
});

test('www yonaltirish', () => {
  const sayt = { domain: 'a.uz', aliases: ['www.a.uz'], www: 'asosiyga', port: 3000, upstream: '127.0.0.1', uploadMb: 10 };
  const http = nginxConf(sayt, { ipv6: false, acmeDir: '/var/www/nginxuz-acme', ssl: null });
  assert.match(http, /server_name www\.a\.uz;[\s\S]*?acme-challenge[\s\S]*?return 301 \$scheme:\/\/a\.uz\$request_uri;/);
  assert.match(http, /server_name a\.uz;/);
  const https = nginxConf({ ...sayt, www: 'wwwga' }, { ipv6: false, acmeDir: '/var/www/nginxuz-acme', ssl: { cert: '/c', key: '/k' } });
  assert.equal(https.split('return 301 https://www.a.uz$request_uri;').length - 1, 2);
  assert.equal(https.split('acme-challenge').length - 1, 1);
  const alohida = nginxConf({ ...sayt, www: 'yoq' }, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(alohida, /server_name a\.uz www\.a\.uz;/);
  assert.doesNotMatch(alohida, /return 301/);
});

test('cloudflare', () => {
  assert.equal(t.cloudflaremi('104.21.5.9'), true);
  assert.equal(t.cloudflaremi('172.67.1.1'), true);
  assert.equal(t.cloudflaremi('8.8.8.8'), false);
  const m = nginxConf({ domain: 'a.uz', aliases: [], port: 3000, upstream: '127.0.0.1', uploadMb: 10, cloudflare: true }, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(m, /set_real_ip_from 104\.16\.0\.0\/13;/);
  assert.match(m, /real_ip_header CF-Connecting-IP;/);
});

test('backend manzillari va papka', () => {
  assert.deepEqual(t.yollarAjrat('/api, socket.io/ /media'), ['/api', '/socket.io', '/media']);
  assert.equal(t.yollarAjrat('/api;x'), null);
  assert.equal(t.yollarAjrat('/'), null);
  assert.equal(t.papkaTozala('dist'), null);
  assert.equal(t.papkaTozala('/var/www/a;b'), null);
  assert.equal(t.papkaTozala('/var/www/a{b'), null);
});

test('yangi bayroqlar', () => {
  const o = ajrat(['ozgartir', 'a.uz', '--papka', '/var/www/a', '--api', '/v1', '--kes', '--no-spa', '--www', 'WWWGA', '--tur', 'aralash']);
  assert.equal(o.papka, '/var/www/a');
  assert.equal(o.api, '/v1');
  assert.equal(o.kes, true);
  assert.equal(o.spa, false);
  assert.equal(o.www, 'wwwga');
  assert.throws(() => ajrat(['--tur', 'boshqa']));
  assert.throws(() => ajrat(['--www', 'ha']));
});

test('slashsiz backend manzili va zona nomi', () => {
  const asos = { aliases: [], tur: 'aralash', papka: '/var/www/a', port: 3000, upstream: '127.0.0.1', uploadMb: 10, apiYollar: ['/graphql'] };
  const m = nginxConf({ ...asos, domain: 'a-b.uz' }, { ipv6: false, acmeDir: null, ssl: null });
  assert.match(m, /location = \/graphql \{/);
  assert.match(m, /location \^~ \/graphql\/ \{/);
  assert.match(m, /zone=nginxuz_a__b_uz:10m/);
  assert.match(nginxConf({ ...asos, domain: 'a.b.uz' }, { ipv6: false, acmeDir: null, ssl: null }), /zone=nginxuz_a_b_uz:10m/);
});

test('ufw holati', () => {
  const { ufwOchiq } = require('../src/tashxis');
  const chiqish = ['Status: active', '', 'To                         Action      From', '--                         ------      ----', '22/tcp                     ALLOW       Anywhere', 'Nginx HTTP                 ALLOW       Anywhere', '8080,443/tcp               ALLOW       Anywhere', '53/udp                     ALLOW       Anywhere'].join('\n');
  assert.equal(ufwOchiq(chiqish, 80), true);
  assert.equal(ufwOchiq(chiqish, 443), true);
  assert.equal(ufwOchiq('Status: active\n\n22/tcp                     ALLOW       Anywhere\n80/tcp                     DENY        Anywhere', 80), false);
  assert.equal(ufwOchiq('80                         ALLOW       Anywhere', 80), true);
});
