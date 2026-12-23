// Kim kirgan: sahifalar keshlanadi (Cloudflare 2 daqiqa), shaxsiy holat esa shu yerdan olinadi — hech qachon keshlanmaydi.
import { authCfg, currentUser, moveOldCookie, providersOn } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser();
  if (user) await moveOldCookie();
  const c = authCfg();
  return Response.json({ user, providers: providersOn(), tgBot: c.tgBot }, { headers: { 'Cache-Control': 'private, no-store' } });
}
