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
