// Sanani so'z bilan yozish: 16-dekabr / 16 декабря / December 16
import type { Lang } from '@/lib/i18n/core';

const MONTHS: Record<Lang, string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export const dayTitle = (lang: Lang, day: string) => {
  const [, m, d] = day.split('-').map(Number);
  return lang === 'en' ? `${MONTHS.en[m - 1]} ${d}` : lang === 'ru' ? `${d} ${MONTHS.ru[m - 1]}` : `${d}-${MONTHS.uz[m - 1]}`;
};

