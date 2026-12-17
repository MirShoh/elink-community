'use client';
// Bildirishnomalar sahifasi ochilgach (oldindan yuklashda emas) — hammasi o'qilgan deb belgilanadi; ko'k nuqtalar shu ko'rishda qoladi.
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cmMarkRead } from '@/lib/actions/community';

export default function MarkRead() {
  const router = useRouter();
  useEffect(() => {
    // Belgilangach tepadagi qizil raqamlar (menyu, qo'ng'iroqcha, yon menyu) yangilanadi
    const t = setTimeout(() => { cmMarkRead().then(() => router.refresh(), () => {}); }, 1200);
    return () => clearTimeout(t);
  }, [router]);
  return null;
}
