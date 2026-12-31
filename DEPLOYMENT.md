# Deployment Guide — Hostinger (Phase 8 preparation)

## Target architecture

Single-domain deployment: Express serves the built React app (`client/dist`) and
the `/api/*` routes from one Node.js process. MySQL is hosted separately
(Hostinger MySQL or external).

```
Internet → Hostinger (HTTPS) → Node.js app (Express)
                                 ├── /api/*        → REST API + Prisma → MySQL
                                 └── /*            → client/dist (React SPA)
```

## Hostinger plan requirements

**Important:** not every Hostinger plan supports Node.js applications.

- **Shared/Premium/Business web hosting** — PHP/static only. **Cannot** run this app.
- **Hostinger VPS** (KVM plans) — required. You get full Ubuntu + root access and
  install Node.js yourself (via nvm or NodeSource).
- Alternative: keep the app on **Render/Railway/Fly.io** (temporary testing) and
  point a Hostinger domain's DNS to it — but long-term, a VPS is the clean target.

Minimum VPS: 1 vCPU / 2 GB RAM / 20 GB disk is sufficient for launch.

## VPS setup outline

```bash
# 1. Node.js 20+ via nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
nvm install 20 && nvm use 20

# 2. MySQL 8
sudo apt install mysql-server
sudo mysql_secure_installation
sudo mysql -e "CREATE DATABASE rajesh_fabrics; CREATE USER 'rf'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD'; GRANT ALL ON rajesh_fabrics.* TO 'rf'@'localhost';"

# 3. Upload code & install
cd /var/www/rajesh-fabrics
npm ci --prefix server && npm ci --prefix client
npm --prefix client run build
cd server && npx prisma migrate deploy && npm run build && cd ..

# 4. Environment
cp server/.env.example server/.env   # fill in production values
```

Required production env values:

- `NODE_ENV=production`
- `DATABASE_URL` — production MySQL (use `127.0.0.1`, not `localhost`, over TCP;
  or the Hostinger MySQL remote host with SSL)
- `JWT_SECRET` — `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `CLIENT_URL` — your real domain, e.g. `https://rajeshfabrics.in`
- `SMTP_*` — real SMTP credentials (Hostinger mailbox or transactional provider)
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`
- `OTP_CONSOLE_FALLBACK=false` — dev OTP echo must be OFF in production

## Process management & HTTPS

```bash
# PM2 keeps the app alive
npm i -g pm2
pm2 start server/dist/index.js --name rajesh-fabrics
pm2 save && pm2 startup

# Nginx reverse proxy + Certbot for HTTPS
sudo apt install nginx certbot python3-certbot-nginx
# proxy_pass http://127.0.0.1:4000; for the domain, then:
sudo certbot --nginx -d rajeshfabrics.in
```

The app sets `Secure` cookies only when `NODE_ENV=production`, so HTTPS is
mandatory in production — Certbot handles this.

## Database migrations

```bash
cd server
npx prisma migrate deploy     # apply committed migrations (production-safe)
npx prisma migrate dev        # create new migrations during development
```

## Backups

Cron-compatible daily backup (add to `crontab -e` on the VPS):

```bash
0 3 * * * mysqldump -u rf -p'STRONG_PASSWORD' rajesh_fabrics | gzip > /backups/rajesh_$(date +\%F).sql.gz
# keep last 14 days:
find /backups -name 'rajesh_*.sql.gz' -mtime +14 -delete
```

## Admin account

Create the owner **on the server** after deploy:

```bash
cd server && npm run admin:create -- --email=owner@yourdomain.com --name="Owner" --role=OWNER
```

Admin panel URL: `https://yourdomain.com/control-panel-secure` — unlinked from the
storefront, `noindex`, password + email OTP required.

## Going live with Razorpay

1. Complete KYC in the Razorpay dashboard.
2. Switch from test keys to live keys in `server/.env`.
3. Register the webhook URL `https://yourdomain.com/api/payments/razorpay/webhook`
   with `RAZORPAY_WEBHOOK_SECRET`.
4. Test a small real order, then refund it via the admin workflow.

## Temporary testing hosts (optional)

Render/Railway can run `server` + MySQL for early testing. Note: free tiers sleep;
do not use them for production traffic or real payments.
