// "Bormi?" tekshiruvi skeletdan (v)/loading.tsx OLDIN — yo'q bo'lsa javob haqiqiy 404 kodi bilan qaytadi
import { notFound } from 'next/navigation';
import { isLang, type Lang } from '@/lib/i18n/core';
import { resourceGate, resourceKeyFromHeaders } from '@/lib/server/gates';

export default async function Gate({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  if (!(await resourceGate(isLang((await params).lang) ? ((await params).lang as Lang) : 'uz', await resourceKeyFromHeaders()))) notFound();
  return children;
}
