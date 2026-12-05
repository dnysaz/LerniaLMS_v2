# Deploy — Subdomain Sekolah (VPS native build + Cloudflare)

> Arsitektur: `lernialms.com` (marketing + login SUPERADMIN/ADMIN + `/app` + `/sys-admin`),
> `<slug>.lernialms.com` (landing sekolah + login TEACHER/STUDENT + dashboard `/teacher`,`/student`).
> Isolasi data: `TenantGuard` (BE) + `middleware.ts` (FE). Subdomain dibuat otomatis via wildcard.

## 0. Ringkas: kenapa tidak perlu vhost per sekolah
- DNS wildcard `*.lernialms.com` + nginx `server_name *.lernialms.com` + middleware FE.
- Saat admin registrasi sekolah, `School.slug` dibuat otomatis (`auth.service.uniqueSchoolSlug`).
- Subdomain `<slug>.lernialms.com` langsung aktif tanpa langkah manual.

## 1. Build & jalankan (PM2, native)
```bash
pnpm install --frozen-lockfile
pnpm --filter @lernialms/api prisma:generate
pnpm --filter @lernialms/api build      # -> apps/api/dist
pnpm --filter @lernialms/web build      # -> apps/web/.next

pm2 start apps/api/dist/main.js --name lernia-api
pm2 start "pnpm --filter @lernialms/web start" --name lernia-web
pm2 save
```

## 2. Environment

### `apps/api/.env`
```env
NODE_ENV=production
PORT=4000
# CORS: izinkan main site + semua subdomain sekolah (credentials:true, tidak boleh "*")
CORS_ORIGINS=https://lernialms.com,https://*.lernialms.com
WEB_URL=https://lernialms.com
# Base domain subdomain sekolah (dipakai pesan "Please login to your school domain")
SCHOOL_PORTAL_DOMAIN=lernialms.com
# + DATABASE_URL, JWT_SECRET, REFRESH_TOKEN_TTL_DAYS,
#   R2_*, MIDTRANS_*, BREVO_*, CONTACT_INBOX_EMAIL, GOOGLE_* dst
```

### `apps/web/.env` (build-time)
```env
NEXT_PUBLIC_API_URL=https://api.lernialms.com/v1
NEXT_PUBLIC_BASE_DOMAIN=lernialms.com
```

## 3. nginx (satu blok wildcard)
`/etc/nginx/sites-available/lernia`
```nginx
server {
  listen 80;
  server_name lernialms.com *.lernialms.com;

  # IP asli dari Cloudflare (ambil rentang terbaru dari cloudflare.com/ips)
  set_real_ip_from 173.245.48.0/20;
  set_real_ip_from 103.21.244.0/22;
  set_real_ip_from 103.22.200.0/22;
  set_real_ip_from 103.31.4.0/22;
  set_real_ip_from 141.101.64.0/18;
  set_real_ip_from 108.162.192.0/18;
  set_real_ip_from 190.93.240.0/20;
  set_real_ip_from 188.114.96.0/20;
  set_real_ip_from 197.234.240.0/22;
  set_real_ip_from 198.41.128.0/17;
  set_real_ip_from 162.158.0.0/15;
  set_real_ip_from 104.16.0.0/13;
  set_real_ip_from 104.24.0.0/14;
  set_real_ip_from 172.64.0.0/13;
  set_real_ip_from 131.0.72.0/22;
  real_ip_header CF-Connecting-IP;

  # API (NestJS)
  location /v1/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;   # timpa (bukan append) -> IP asli
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  # Web (Next.js)
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;                     # WAJIB: teruskan Host asli (subdomain)
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```
Catatan:
- `Host $host` diteruskan apa adanya → `middleware.ts` baca subdomain.
- `X-Forwarded-For $remote_addr` (timpa) + `real_ip` → rate-limit lihat IP asli; `trust proxy = 1` di app tetap benar.

## 4. SSL Cloudflare (Full Strict)
1. Cloudflare → SSL/TLS → Overview → mode **Full (Strict)**.
2. SSL/TLS → Origin Server → **Create Certificate** (Origin CA, 15 tahun).
3. Pasang cert/key di blok `listen 443 ssl` nginx:
   ```nginx
   server {
     listen 443 ssl;
     server_name lernialms.com *.lernialms.com;
     ssl_certificate     /etc/nginx/certs/origin.pem;
     ssl_certificate_key /etc/nginx/certs/origin.key;
     # ... lokasi & real_ip seperti blok :80 ...
   }
   ```
4. Universal SSL Cloudflare otomatis cover `*.lernialms.com` (satu level, gratis).

## 5. DNS Cloudflare
```
A      @       -> VPS_IP   (Proxied/orange)
A      api     -> VPS_IP   (Proxied/orange)
CNAME  *       -> @        (Proxied/orange)   # wildcard subdomain sekolah
```

## 6. Checklist go-live
- [ ] `NODE_ENV=production` (cookie refresh `secure` aktif)
- [ ] `CORS_ORIGINS=https://lernialms.com,https://*.lernialms.com`
- [ ] `NEXT_PUBLIC_API_URL` & `NEXT_PUBLIC_BASE_DOMAIN` benar (build-time)
- [ ] nginx `server_name *.lernialms.com` + `Host` diteruskan
- [ ] `real_ip` Cloudflare + `X-Forwarded-For $remote_addr`
- [ ] Origin CA cert terpasang, SSL mode Full (Strict)
- [ ] DNS wildcard proxied
- [ ] Uji isolasi: guru login di `school.lernialms.com`, buka subdomain lain → 403
- [ ] Uji login salah sumber: teacher/student login di `lernialms.com/login` → ditolak dengan pesan domain

## 7. Alur fitur (referensi)
- Registrasi sekolah (admin) → `School.slug` otomatis → subdomain aktif.
- Landing tenant: `GET /v1/public/schools/:slug` (branding) dirender `SchoolLanding`.
- Login tenant: `/teacher/login`, `/student/login` (`LoginForm mode="tenant"`).
- Branding: admin `/app/school-site` → `SchoolSetting` (`logoUrl`,`themeColor`,`heroText`,`footerText`,`email`,`phone`,`address`).
- Isolasi: `TenantGuard` tolak bila `user.schoolId !== sekolah(subdomain)` (SUPERADMIN dikecualikan).