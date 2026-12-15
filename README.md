# Elink Community

community.elink.uz — Elink katalogi atrofidagi hamjamiyat: foydali saytlarni ulashish, yoqtirish, saqlash,
izoh, obuna, bildirishnoma, moderatsiya. Kirish: Telegram, Google yoki pochtaga kod.

2026-12-15 da `MirShoh/elink` reposining `community` branchidan ajratib olingan (community'ga oid fayllar tarixi bilan).

## Tuzilishi
- `app/(community)/cm/[lang]/` — sahifalar. `proxy.ts` `/`, `/ru/`, `/en/` manzillarini ichkarida `/cm/<til>/` ga yo'naltiradi.
- `app/api/auth/` — kirish (Telegram, Google, pochta kodi), chiqish, `/api/auth/me`.
- `lib/server/` — baza (PostgREST), sessiyalar, community so'rovlari, xat yuborish (Resend).
- `lib/server/catalog.ts` — katalog **elink.uz'dan** keladi: `GET <CATALOG_URL>/api/catalog/` (10 daqiqa xotirada).
- `styles/community.css` — dizayn. `docs/community/` — reja, login, testlar, baza migratsiyalari.

## Sozlamalar (muhit o'zgaruvchilari)
| Nomi | Nima |
|---|---|
| `CATALOG_URL` | katalog manbai: `https://elink.uz` (test: `https://test.elink.uz`) |
| `DB_REST_URL`, `DB_REST_KEY`, `DB_PATH_STRIP` | baza (PostgREST, service_role) |
| `AUTH_BASE_URL`, `AUTH_COOKIE`, `AUTH_COOKIE_DOMAIN`, `AUTH_RETURN_HOSTS` | kirish va cookie |
| `TG_LOGIN_BOT_NAME`, `TG_LOGIN_BOT_TOKEN` | Telegram orqali kirish |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google orqali kirish |
| `RESEND_API_KEY`, `MAIL_FROM` | pochtaga kod yuborish |
| `TRUST_CF_IP=1` | Cloudflare orqali haqiqiy IP |

Kalitlar repoda saqlanmaydi — serverdagi `.env` faylida.

## Ishga tushirish
```
npm install
npm run dev        # http://community.localhost:3000
npm test           # unit testlar
npm run lint       # TypeScript tekshiruvi
```
Baza migratsiyalari faqat qo'lda va avval test bazaga qo'llanadi (`docs/community/migrations/`).
