import type { Metadata } from 'next';
import { isLang, type Lang } from '@/lib/i18n/core';
import { legalDoc } from '@/lib/community/legal';
import { ct } from '@/lib/community/texts';
import LegalPage from '@/components/community/LegalPage';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'uz';
  const d = legalDoc('privacy', l);
  return { title: `${d.title} — ${ct(l, 'brand')}`, description: d.lead };
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  return <LegalPage kind="privacy" lang={isLang(lang) ? lang : 'uz'} />;
}
