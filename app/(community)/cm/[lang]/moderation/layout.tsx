// "Bormi?" tekshiruvi skeletdan (v)/loading.tsx OLDIN — yo'q bo'lsa javob haqiqiy 404 kodi bilan qaytadi
import { notFound } from 'next/navigation';
import { modGate } from '@/lib/server/gates';

export default async function Gate({ children }: { children: React.ReactNode }) {
  if (!(await modGate())) notFound();
  return children;
}
