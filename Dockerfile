# Elink Community — Next.js (Node 22). Katalog elink.uz'dan keladi (CATALOG_URL), baza — PostgREST (DB_REST_*).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build /app ./
# Xavfsizlik: ilova root emas, oddiy "node" foydalanuvchisi nomidan ishlaydi. Kod fayllari root'niki (ilova ularni o'zgartira olmaydi),
# yozish faqat Next keshiga (.next/cache) ruxsat etiladi.
RUN mkdir -p .next/cache && chown -R node:node .next/cache
USER node
EXPOSE 3000
CMD ["npm", "start"]
