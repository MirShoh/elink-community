// Login route'lari uchun umumiy: redirect, xato bilan kirish sahifasiga qaytish, so'rov ma'lumotlari.
import 'server-only';
import { NextResponse } from 'next/server';
import { authCfg } from './auth';
import { ipFromHeaders } from './http';
import { originAllowed, safeReturn } from '@/lib/auth/core';

/** Qaytish manzili to'liq URL ko'rinishida (nisbiy bo'lsa — AUTH_BASE_URL ga nisbatan) */
export function returnUrl(raw: unknown): string {
  const c = authCfg();
  const r = safeReturn(raw, c.hosts, '/');
  return r.startsWith('/') ? c.base + r : r;
}
export const go = (url: string) => NextResponse.redirect(url, { status: 303, headers: { 'Cache-Control': 'no-store' } });
/** Xato kodi bilan kirish sahifasiga: /login/?error=<kod>&next=... */
export function fail(code: string, back: string) {
  const c = authCfg();
  return go(`${c.base}/login/?error=${encodeURIComponent(code)}&next=${encodeURIComponent(back)}`);
}
/** elink.uz sahifasidagi kirish oynasi javobni o'qiy olishi uchun: faqat AUTH_RETURN_HOSTS dagi saytlarga (boshqalarga sarlavha berilmaydi).
 *  So'rov "oddiy" (content-type'siz) yuboriladi, shuning uchun OPTIONS kerak emas */
export function cors(req: Request): Record<string, string> {
  const o = req.headers.get('origin');
  return o && originAllowed(o, authCfg().hosts) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin' } : { Vary: 'Origin' };
}
export const reqMeta = (req: Request) => ({ ua: String(req.headers.get('user-agent') || '').slice(0, 300), ip: ipFromHeaders(req.headers) });
