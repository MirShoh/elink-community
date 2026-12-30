/** Community faqat a'zolar uchun (2026-12-30). Kirmagan odamga kirish, shartlar va maxfiylik sahifalari ochiq (oxirgi ikkitasi kirish oynalarida havola va Google talabi). */
export const guestPage = (path: string) => /^(?:\/(?:ru|en))?\/(?:login|terms|privacy)\/$/.test(path);
/** Kirish sahifasi, kirgach shu manzilga qaytadi */
export const loginFor = (pathAndQuery: string) => `${/^\/(ru|en)(?=\/)/.exec(pathAndQuery)?.[0] || ''}/login/?next=${encodeURIComponent(pathAndQuery)}`;
