'use strict';

const net = require('net');
const os = require('os');
const dns = require('dns');
const http = require('http');
const https = require('https');
const url = require('url');

function portTogri(qiymat) {
  const n = Number(String(qiymat).trim());
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : null;
}

function ulanadimi(port, host, ms = 1500) {
  return new Promise((hal) => {
    const s = net.connect({ port, host });
    const tugat = (natija) => {
      s.destroy();
      hal(natija);
    };
    s.setTimeout(ms);
    s.once('connect', () => tugat(true));
    s.once('timeout', () => tugat(false));
    s.once('error', () => tugat(false));
  });
}

async function portTekshir(port) {
  if (await ulanadimi(port, '127.0.0.1')) return '127.0.0.1';
  if (await ulanadimi(port, '::1')) return '::1';
  return null;
}

function httpSinov(port, host, ms = 3000) {
  return new Promise((hal) => {
    const req = http.get({ host, port, path: '/', timeout: ms }, (res) => {
      res.resume();
      hal(res.statusCode);
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => hal(null));
  });
}

function domainTozala(qiymat) {
  let d = String(qiymat).trim().toLowerCase();
  d = d.replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
  if (!d) return null;
  d = url.domainToASCII(d);
  if (!d || d.length > 253) return null;
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$/.test(d)) return null;
  return d;
}

const IKKINCHI_DARAJA = new Set(['co', 'com', 'org', 'net', 'gov', 'edu', 'ac']);

function dnsNom(domain) {
  const b = domain.split('.');
  let asosiySoni = 2;
  if (b.length >= 3 && b[b.length - 1].length === 2 && IKKINCHI_DARAJA.has(b[b.length - 2])) asosiySoni = 3;
  const asosiy = b.slice(-asosiySoni).join('.');
  const nom = b.slice(0, -asosiySoni).join('.') || '@';
  return { nom, asosiy };
}

async function resolve4(domain, serverlar) {
  const r = new dns.promises.Resolver({ timeout: 3000, tries: 2 });
  if (serverlar) r.setServers(serverlar);
  return r.resolve4(domain);
}

async function dnsA(domain) {
  for (const s of [['1.1.1.1', '8.8.8.8'], null]) {
    try {
      const ip = await resolve4(domain, s);
      if (ip.length) return ip;
    } catch (e) {
      if (e && (e.code === 'ENOTFOUND' || e.code === 'ENODATA')) return [];
    }
  }
  return [];
}

function lokalIplar() {
  const r = [];
  for (const royxat of Object.values(os.networkInterfaces())) {
    for (const a of royxat || []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) r.push(a.address);
    }
  }
  return r;
}

function xususiyIp(ip) {
  return /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip);
}

function olib(manzil, ms = 4000) {
  return new Promise((hal) => {
    const req = https.get(manzil, { timeout: ms, family: 4 }, (res) => {
      let t = '';
      res.setEncoding('utf8');
      res.on('data', (d) => {
        if (t.length < 100) t += d;
      });
      res.on('end', () => hal(t.trim()));
    });
    req.on('timeout', () => req.destroy());
    req.on('error', () => hal(null));
  });
}

async function tashqiIp() {
  for (const m of ['https://api.ipify.org', 'https://ipv4.icanhazip.com', 'https://checkip.amazonaws.com']) {
    const ip = await olib(m);
    if (ip && net.isIPv4(ip)) return ip;
  }
  return lokalIplar().find((ip) => !xususiyIp(ip)) || null;
}

module.exports = {
  portTogri,
  portTekshir,
  httpSinov,
  domainTozala,
  dnsNom,
  dnsA,
  lokalIplar,
  tashqiIp,
};
