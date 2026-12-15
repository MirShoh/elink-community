// Kim kirgan: sahifalar keshlanadi (Cloudflare 2 daqiqa), shaxsiy holat esa shu yerdan olinadi — hech qachon keshlanmaydi.
import { authCfg, currentUser, providersOn } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser();
  const c = authCfg();
  // tgBotId — bot raqami (ochiq ma'lumot, tokenning ":" gacha qismi; tokenning maxfiy qismi chiqmaydi). O'z tugmamiz uchun kerak.
  const tgBotId = /^\d{5,15}:/.test(c.tgToken) ? c.tgToken.split(':')[0] : '';
  return Response.json({ user, providers: providersOn(), tgBot: c.tgBot, tgBotId }, { headers: { 'Cache-Control': 'private, no-store' } });
}
