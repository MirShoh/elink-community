// Chiqish (faqat POST va faqat *.elink.uz sahifasidan — CSRF himoyasi). Sessiya bazadan o'chadi.
import { authCfg, dropSession, sessionToken } from '@/lib/server/auth';
import { rpc } from '@/lib/server/db';
import { sha256hex } from '@/lib/auth/core';
import { go, returnUrl } from '@/lib/server/auth-route';
import { originAllowed } from '@/lib/auth/core';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!originAllowed(req.headers.get('origin'), authCfg().hosts)) return new Response('Forbidden', { status: 403 });
  const form = await req.formData().catch(() => null);
  if (form?.get('all') === '1') {   // barcha qurilmalardan: shu odamning hamma sessiyalari o'chadi
    const t = await sessionToken();
    if (t) await rpc('cm_logout_all', { p_token_hash: sha256hex(t) });
  }
  await dropSession();
  return go(returnUrl(form?.get('next') ?? form?.get('qaytish')));
}
