// "Bormi?" tekshiruvi skeletdan (v)/loading.tsx OLDIN — yo'q bo'lsa javob haqiqiy 404 kodi bilan qaytadi
import { notFound } from 'next/navigation';
import { userGate } from '@/lib/server/gates';

export default async function Gate({ children, params }: { children: React.ReactNode; params: Promise<{ username: string }> }) {
  if (!(await userGate((await params).username))) notFound();
  return children;
}
