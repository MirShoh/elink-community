// "Bormi?" tekshiruvi skeletdan (v)/loading.tsx OLDIN — yo'q bo'lsa javob haqiqiy 404 kodi bilan qaytadi
import { notFound } from 'next/navigation';
import { postGate } from '@/lib/server/gates';

export default async function Gate({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  if (!(await postGate((await params).id))) notFound();
  return children;
}
