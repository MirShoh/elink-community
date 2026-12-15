// Tashqi saytni xavfsiz tekshirish: ichki tarmoq manzillari yopiq (SSRF himoyasi), ko'pi bilan 4 ta yo'naltirish,
// 7 s, 120 KB HTML. Sarlavha va tavsif olinadi. Admin takliflari va Community post yuborishda ishlatiladi.
//
// DNS rebinding himoyasi: manzil ulanish paytining o'zida (http/https `lookup` ichida) tekshiriladi va ulanish
// aynan shu tekshirilgan IP'ga bo'ladi. Avval "tekshirib", keyin fetch qayta so'rasa, yomon DNS ikkinchi
// javobda ichki IP berib yuborishi mumkin edi — endi tekshiruv va ulanish bitta DNS javobidan foydalanadi.
import 'server-only';
import { lookup } from 'dns';
import { lookup as lookupP } from 'dns/promises';
import { BlockList, isIP, type LookupFunction } from 'net';
import http from 'http';
import https from 'https';

// Ochiq internet bo'lmagan manzillar (shaxsiy tarmoq, localhost, link-local, CGNAT, multicast, hujjat/test diapazonlari)
const BLOCK = new BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) BLOCK.addSubnet(a, p, 'ipv4');
for (const [a, p] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96], ['2001:db8::', 32]] as const)
  BLOCK.addSubnet(a, p, 'ipv6');

/** Ichki/maxsus manzil bo'lsa true (IPv4, IPv6 va ::ffff:1.2.3.4 ko'rinishlari) */
export function privateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return BLOCK.check(ip, 'ipv4');
  if (v === 6) {
    const m = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (m) return BLOCK.check(m[1], 'ipv4');
    return BLOCK.check(ip, 'ipv6') || /^::ffff:/i.test(ip);
  }
  return true;   // IP emas — xavfsiz tomonga
}

/** Havola ochiq internetdagi http(s) sayt ekanini oldindan tekshiradi (shakl + DNS) */
export async function publicUrl(u: string): Promise<URL | null> {
  let x: URL;
  try { x = new URL(u); } catch { return null; }
  if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.') || x.username || x.password) return null;
  const host = x.hostname.replace(/^\[|\]$/g, '');
  try {
    const addrs = isIP(host) ? [{ address: host }] : await lookupP(host, { all: true });
    if (!addrs.length || addrs.some(a => privateIp(a.address))) return null;
  } catch { return null; }
  return x;
}

class Blocked extends Error { code = 'EBLOCKED'; }
/** Ulanish uchun DNS: ichki manzil chiqsa ulanish to'xtatiladi */
const safeLookup: LookupFunction = (host, opts, cb) => {
  lookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, '', 4);
    const arr = Array.isArray(list) ? list : [];
    if (!arr.length || arr.some(a => privateIp(a.address))) return cb(new Blocked('ichki manzil'), '', 4);
    if ((opts as { all?: boolean }).all) return (cb as unknown as (e: null, l: typeof arr) => void)(null, arr);
    cb(null, arr[0].address, arr[0].family);
  });
};

type Got = { status: number; location: string; type: string; html: string };
function getOnce(x: URL): Promise<Got | null> {
  return new Promise(resolve => {
    const lib = x.protocol === 'https:' ? https : http;
    const req = lib.request(x, {
      method: 'GET', lookup: safeLookup, timeout: 7000, agent: false,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; eLinkBot/1.0; +https://elink.uz)', accept: 'text/html,*/*', 'accept-encoding': 'identity' },
    }, res => {
      const type = String(res.headers['content-type'] || '');
      const out: Got = { status: res.statusCode || 0, location: String(res.headers.location || ''), type, html: '' };
      if (!type.includes('html') || (out.status >= 300 && out.status < 400)) { res.destroy(); return resolve(out); }
      res.setEncoding('utf8');
      res.on('data', (c: string) => { out.html += c; if (out.html.length >= 120_000) { res.destroy(); resolve(out); } });
      res.on('end', () => resolve(out));
      res.on('error', () => resolve(out));
      res.on('close', () => resolve(out));
    });
    const kill = setTimeout(() => req.destroy(), 9000);   // umumiy chegara (sekin javob beruvchi sayt uchun)
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(null));
    req.on('close', () => clearTimeout(kill));
    req.end();
  });
}

const unent = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

/** Sahifaning HTML'i (yo'naltirishlar bilan, xavfsiz yo'l bilan; 120 KB gacha). Ochilmasa null */
export async function pageHtml(url: string): Promise<{ html: string; final: string } | null> {
  let cur = url;
  for (let hop = 0; hop < 4; hop++) {
    const x = await publicUrl(cur);
    if (!x) return null;
    const r = await getOnce(x);
    if (!r) return null;
    if (r.status >= 300 && r.status < 400 && r.location) { try { cur = new URL(r.location, x).toString(); } catch { return null; } continue; }
    return r.status > 0 && r.status < 400 ? { html: r.html, final: x.toString() } : null;
  }
  return null;
}

export type SiteCheck = { ok: boolean; status: number; title: string; desc: string; final: string };
export async function checkOne(url: string): Promise<SiteCheck> {
  const bad = { ok: false, status: 0, title: '', desc: '', final: '' };
  let cur = url;
  for (let hop = 0; hop < 4; hop++) {
    const x = await publicUrl(cur);
    if (!x) return bad;
    const r = await getOnce(x);
    if (!r) return bad;
    if (r.status >= 300 && r.status < 400 && r.location) {
      try { cur = new URL(r.location, x).toString(); } catch { return bad; }
      continue;
    }
    const html = r.html;
    const title = unent((html.match(/<title[^>]*>([^<]{1,200})/i) || [])[1] || '');
    const desc = unent((html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,400})/i) || html.match(/<meta[^>]+content=["']([^"']{1,400})["'][^>]+name=["']description["']/i) || [])[1] || '');
    return { ok: r.status > 0 && r.status < 400, status: r.status, title, desc, final: x.toString() };
  }
  return bad;
}
