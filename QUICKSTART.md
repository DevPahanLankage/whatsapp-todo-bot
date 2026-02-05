# ⚡ Quick Start Guide

Get the WhatsApp To-Do Bot running in 10 minutes!

---

## 🎯 Goal

At the end of this guide, you'll have a working WhatsApp bot that can:
- Accept natural language reminders
- Send reminders at the correct time
- Handle multiple users

---

## 📋 What You Need

- [ ] GitHub account
- [ ] 15 minutes of time
- [ ] Phone number (for WhatsApp testing)

**No credit card required!**

---

## 🚀 5-Minute Cloud Setup

### 1. Get the Code (2 min)

```bash
# Clone repository
git clone <your-repo-url>
cd WhatsappToDoBot

# Install dependencies
npm install

# Copy environment template
cp .env.example .env
```

### 2. Setup Free Database (2 min)

**Supabase (PostgreSQL):**
1. Visit [supabase.com](https://supabase.com)
2. Sign up with GitHub
3. Click "New Project"
   - Name: `whatsapp-bot`
   - Password: (create strong password)
   - Region: (closest to you)
4. Wait ~2 minutes
5. Go to Settings > Database
6. Copy "URI" connection string
7. Paste in `.env` as `DATABASE_URL`

**Upstash (Redis):**
1. Visit [upstash.com](https://upstash.com)
2. Sign up with GitHub
3. Create Database:
   - Name: `whatsapp-queue`
   - Type: Regional
   - Region: (closest to you)
4. Copy "TLS (Node)" URL
5. Paste in `.env` as `REDIS_URL`

### 3. Setup WhatsApp (3 min)

1. Visit [developers.facebook.com](https://developers.facebook.com)
2. Click "Get Started"
3. Create App > Business
4. Add "WhatsApp" product
5. In "Getting Started":
   - Copy "Phone number ID" → `.env` as `WHATSAPP_PHONE_NUMBER_ID`
   - Copy "WhatsApp Business Account ID" → `.env` as `WHATSAPP_BUSINESS_ACCOUNT_ID`
   - Copy "Temporary access token" → `.env` as `WHATSAPP_ACCESS_TOKEN`
6. Add your phone number in "To:" field
7. Click "Send message" to verify

### 4. Generate Secrets (1 min)

**Windows (PowerShell):**
```powershell
# Run these commands and copy output to .env
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
# Copy this to JWT_SECRET

[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
# Copy this to ENCRYPTION_KEY

# Create a simple verify token
$token = -join ((65..90) + (97..122) | Get-Random -Count 20 | ForEach-Object {[char]$_})
$token
# Copy to WHATSAPP_WEBHOOK_VERIFY_TOKEN
```

**Mac/Linux:**
```bash
# JWT Secret
openssl rand -base64 32

# Encryption Key (exactly 32 chars)
openssl rand -base64 32

# Verify Token
openssl rand -base64 20
```

### 5. Deploy to Railway (2 min)

**Option A: One-Click Deploy**

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new)

1. Click the button
2. Connect GitHub
3. Select repository
4. Add environment variables (paste from `.env`)
5. Deploy!

**Option B: Manual Deploy**

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Create project
railway init

# Set environment variables
railway variables set DATABASE_URL="<paste-from-supabase>"
railway variables set REDIS_URL="<paste-from-upstash>"
railway variables set WHATSAPP_PHONE_NUMBER_ID="<paste>"
railway variables set WHATSAPP_ACCESS_TOKEN="<paste>"
railway variables set JWT_SECRET="<generated>"
railway variables set ENCRYPTION_KEY="<generated>"
railway variables set WHATSAPP_WEBHOOK_VERIFY_TOKEN="<generated>"
railway variables set NODE_ENV="production"

# Deploy
railway up
```

Wait ~2 minutes for deployment.

### 6. Initialize Database (1 min)

```bash
# Run migration
railway run npm run db:migrate
```

You should see: "Database migrations completed successfully"

### 7. Configure WhatsApp Webhook (2 min)

1. Get your Railway app URL:
   ```bash
   railway status
   # Or check Railway dashboard
   ```

2. Go to Meta Dashboard > WhatsApp > Configuration
3. Click "Edit" next to Webhook
4. Enter:
   - **Callback URL**: `https://your-app.railway.app/webhook`
   - **Verify Token**: (the one you generated)
5. Click "Verify and Save"
6. Subscribe to "messages" field

### 8. Start Worker (1 min)

Create a second Railway service:

1. In Railway dashboard
2. Click "New Service"
3. Select same GitHub repo
4. In Settings:
   - Start Command: `npm run worker:prod`
   - Add same environment variables
5. Deploy

---

## ✅ Test It!

### Send Your First Reminder

1. Open WhatsApp
2. Send "start" to your test number
3. Bot responds: "Welcome! What's your name?"
4. Enter your name
5. Enter timezone (e.g., "America/New_York")
6. Send: "test in 2 minutes"
7. Bot confirms the reminder
8. Wait 2 minutes → You get the reminder! 🎉

### Check Logs

```bash
# View server logs
railway logs

# View worker logs
railway logs --service worker
```

---

## 🎉 Success!

You now have a fully functional WhatsApp reminder bot!

### What You Can Do

Try these messages:
- "call mom tomorrow at 5pm"
- "team meeting in 1 hour"
- "dentist next Friday at 10am"
- "list" - see all reminders
- "help" - see all commands

---

## 🐛 Troubleshooting

### Bot doesn't respond

**Check:**
1. Webhook is verified in Meta dashboard (green checkmark)
2. Your phone is added to "To:" field
3. Railway app is running (check dashboard)
4. Environment variables are set

**Debug:**
```bash
# Check health
curl https://your-app.railway.app/health

# Check logs
railway logs
```

### "Verification failed"

- Verify token in Meta matches `.env`
- Check Railway URL is correct
- Ensure `/webhook` is at the end

### Worker not sending reminders

1. Check worker service is running
2. View worker logs: `railway logs --service worker`
3. Ensure Redis connection is working

---

## 📚 Next Steps

- **Read Full Docs**: [README.md](../README.md)
- **API Reference**: [docs/API.md](./API.md)
- **Security Guide**: [docs/SECURITY.md](./SECURITY.md)
- **Deployment Details**: [docs/DEPLOYMENT.md](./DEPLOYMENT.md)

---

## 💰 Cost Tracking

**Free Tier Includes:**
- Railway: $5 credit/month (enough for 24/7)
- Supabase: 500MB database
- Upstash: 10k commands/day
- WhatsApp: 1000 conversations/month

**Monitor Usage:**
- Railway: Dashboard > Usage
- Supabase: Dashboard > Usage
- Upstash: Dashboard > Metrics
- WhatsApp: Meta Dashboard > Analytics

---

## 🆘 Need Help?

- **Issues**: Create a GitHub issue
- **Questions**: Check [docs/](./docs/)
- **Community**: Join discussions

---

**Happy reminding! 🔔**
