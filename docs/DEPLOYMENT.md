# 🚀 Deployment Guide

This guide will help you deploy the WhatsApp To-Do Bot using **100% free services**.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [WhatsApp Business API Setup](#whatsapp-business-api-setup)
3. [Database Setup (Supabase)](#database-setup)
4. [Redis Setup (Upstash)](#redis-setup)
5. [Deploy to Railway](#deploy-to-railway)
6. [Environment Variables](#environment-variables)
7. [Post-Deployment](#post-deployment)
8. [Troubleshooting](#troubleshooting)

---

## Prerequisites

- GitHub account
- Facebook account (for WhatsApp Business)
- Phone number for WhatsApp Business

---

## WhatsApp Business API Setup

### Step 1: Create Meta Developer Account

1. Go to [Meta for Developers](https://developers.facebook.com/)
2. Click "Get Started" and create an account
3. Verify your email

### Step 2: Create a New App

1. Click "Create App"
2. Select "Business" as app type
3. Fill in app details:
   - App Name: "My Todo Bot" (or your choice)
   - Contact Email: Your email
4. Click "Create App"

### Step 3: Add WhatsApp Product

1. In your app dashboard, find "WhatsApp" product
2. Click "Set Up"
3. Select a Business Portfolio or create a new one

### Step 4: Get Test Number (Free)

1. In WhatsApp > Getting Started
2. You'll see a test phone number (free, provided by Meta)
3. Add your personal WhatsApp number to "To" field
4. Click "Send message" to verify it works

### Step 5: Get Credentials

**You need these values:**

1. **Phone Number ID**:
   - In WhatsApp > Getting Started
   - Copy the "Phone number ID" under the test number

2. **Business Account ID**:
   - In WhatsApp > Getting Started
   - Copy "WhatsApp Business Account ID"

3. **Access Token** (Temporary - 24 hours):
   - In WhatsApp > Getting Started
   - Copy the "Temporary access token"
   
4. **Permanent Access Token** (Recommended):
   - Go to "System Users" in Business Settings
   - Create a System User
   - Generate a permanent token with `whatsapp_business_messaging` permission

5. **Verify Token** (You create this):
   - Create a random string (e.g., `my_super_secret_verify_token_123`)
   - Save it - you'll need it for webhook setup

---

## Database Setup (Supabase - Free)

### Step 1: Create Supabase Account

1. Go to [supabase.com](https://supabase.com/)
2. Sign up with GitHub
3. Create a new project:
   - Name: whatsapp-todo-bot
   - Database Password: (create a strong password)
   - Region: Choose closest to you
   - Wait for project to be created (~2 minutes)

### Step 2: Get Connection String

1. In your project, go to Settings > Database
2. Find "Connection string" section
3. Select "URI" tab
4. Copy the connection string
5. Replace `[YOUR-PASSWORD]` with your database password

Example:
```
postgresql://postgres:[YOUR-PASSWORD]@db.xxxxx.supabase.co:5432/postgres
```

### Step 3: Run Database Migration

**After deployment**, you'll run:
```bash
npm run db:migrate
```

This will create all necessary tables.

---

## Redis Setup (Upstash - Free)

### Step 1: Create Upstash Account

1. Go to [upstash.com](https://upstash.com/)
2. Sign up with GitHub
3. Create a new Redis database:
   - Name: whatsapp-bot-queue
   - Type: Regional
   - Region: Choose closest to you
   - TLS: Enabled

### Step 2: Get Connection String

1. In your database, go to "Details" tab
2. Copy the "TLS (Node)" connection string

Example:
```
rediss://default:xxxxx@xxxxx.upstash.io:6379
```

---

## Deploy to Railway (Free)

### Option 1: Deploy from GitHub (Recommended)

1. **Push code to GitHub**:
```bash
cd WhatsappToDoBot
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

2. **Deploy on Railway**:
   - Go to [railway.app](https://railway.app/)
   - Sign up with GitHub
   - Click "New Project"
   - Select "Deploy from GitHub repo"
   - Select your repo
   - Railway will auto-detect Node.js

3. **Add Environment Variables**:
   - In Railway dashboard, click on your service
   - Go to "Variables" tab
   - Add all variables from `.env.example` (see below)

4. **Add Start Command**:
   - In "Settings" tab
   - Under "Deploy"
   - Start Command: `npm run start`
   - Build Command: `npm run build`

5. **Create Worker Service**:
   - Click "New Service" in your project
   - Deploy from same GitHub repo
   - In Settings > Start Command: `npm run worker:prod`
   - Add same environment variables

### Option 2: Deploy with Railway CLI

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Initialize
railway init

# Add environment variables
railway variables set WHATSAPP_PHONE_NUMBER_ID=<value>
# ... (add all variables)

# Deploy
railway up

# Deploy worker (create new service)
railway service create worker
railway up
```

---

## Environment Variables

Add these in Railway dashboard:

```env
# WhatsApp Business API
WHATSAPP_PHONE_NUMBER_ID=<from Meta dashboard>
WHATSAPP_BUSINESS_ACCOUNT_ID=<from Meta dashboard>
WHATSAPP_ACCESS_TOKEN=<permanent token from Meta>
WHATSAPP_WEBHOOK_VERIFY_TOKEN=<your random string>
WHATSAPP_WEBHOOK_SECRET=<another random string>

# Database
DATABASE_URL=<from Supabase>

# Redis
REDIS_URL=<from Upstash>

# Security (Generate random strings)
JWT_SECRET=<random 32+ character string>
ENCRYPTION_KEY=<random 32 character string>

# Application
NODE_ENV=production
PORT=3000
BASE_URL=<your Railway app URL, e.g., https://your-app.railway.app>

# Logging
LOG_LEVEL=info

# Worker
WORKER_CONCURRENCY=5
REMINDER_CHECK_INTERVAL=60000
MAX_RETRY_ATTEMPTS=3
```

### Generate Random Secrets

```bash
# On Linux/Mac
openssl rand -base64 32

# On Windows (PowerShell)
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))

# Or use online: https://www.uuidgenerator.net/
```

---

## Post-Deployment

### 1. Run Database Migration

Using Railway CLI:
```bash
railway run npm run db:migrate
```

Or create a one-time deployment command in Railway settings.

### 2. Configure WhatsApp Webhook

1. Go to Meta Developer Dashboard
2. Navigate to WhatsApp > Configuration
3. Click "Edit" next to Webhook
4. Enter:
   - **Callback URL**: `https://your-app.railway.app/webhook`
   - **Verify Token**: (the one you created)
5. Click "Verify and Save"

6. **Subscribe to Webhook Fields**:
   - Click "Manage" 
   - Subscribe to: `messages`

### 3. Test the Bot

1. Send "start" to your test WhatsApp number
2. Bot should respond with welcome message
3. Create a test reminder: "test in 2 minutes"
4. Check logs in Railway dashboard

### 4. Upgrade to Production (Optional)

**When ready to go beyond test limits:**

1. In Meta Developer Dashboard
2. Add a phone number:
   - WhatsApp > API Setup
   - Add phone number
   - Verify with SMS code
3. Go through Business Verification:
   - Meta Business Settings
   - Submit business documents
   - Wait 1-3 days for approval

**Free tier limits:**
- Test number: 5 recipient phone numbers
- Production: 1000 free conversations/month
- Beyond that: ~$0.005-0.015 per conversation

---

## Troubleshooting

### Bot Not Responding

**Check:**
1. Railway logs: `railway logs`
2. Environment variables are set correctly
3. Webhook is configured in Meta dashboard
4. Your number is added to test recipients

**Common issues:**
- Webhook verify token mismatch
- Access token expired (use permanent token)
- Database connection failed

### Database Connection Error

```bash
# Test database connection
railway run npm run db:migrate

# Check connection string format
# Should be: postgresql://user:pass@host:5432/db
```

### Redis Connection Error

```bash
# Check Upstash dashboard - is database active?
# Ensure REDIS_URL includes password and uses rediss://
```

### Worker Not Processing Reminders

**Check:**
1. Worker service is running in Railway
2. Redis connection is working
3. Logs show "Reminder worker started"

```bash
# Check worker logs
railway logs --service worker
```

### WhatsApp Webhook Verification Failed

1. Verify token in code matches Meta dashboard
2. Check Railway app URL is correct
3. Ensure `/webhook` endpoint returns 200
4. Test: `curl https://your-app.railway.app/health`

---

## Monitoring

### Railway Dashboard

- View logs in real-time
- Monitor CPU/Memory usage
- Check deployment status

### Health Check

```bash
curl https://your-app.railway.app/health
```

Should return:
```json
{
  "status": "healthy",
  "database": "connected",
  "queue": {
    "waiting": 0,
    "active": 0,
    "delayed": 5
  }
}
```

---

## Scaling

### Free Tier Limits

**Railway:**
- 512 MB RAM
- $5 credit/month (enough for 24/7 uptime)
- No credit card required initially

**Supabase:**
- 500 MB database
- 2 GB bandwidth/month
- Unlimited API requests

**Upstash:**
- 10,000 commands/day
- 256 MB storage

**WhatsApp:**
- 1000 free conversations/month
- Then $0.005-0.015 per conversation

### When You Outgrow Free Tier

**Symptoms:**
- Railway usage warning emails
- Redis command limit reached
- WhatsApp charges appearing

**Solutions:**
1. Upgrade Railway: ~$5-10/month for more resources
2. Optimize database queries
3. Add Redis cache for frequently accessed data
4. Consider managed services for higher reliability

---

## Security Checklist

- [ ] Use permanent WhatsApp access token (not temporary)
- [ ] Set strong random values for JWT_SECRET and ENCRYPTION_KEY
- [ ] Enable Railway's automatic HTTPS
- [ ] Rotate access tokens every 60 days
- [ ] Monitor logs for suspicious activity
- [ ] Keep dependencies updated: `npm audit`
- [ ] Enable 2FA on all service accounts

---

## Next Steps

1. **Test thoroughly** with personal number
2. **Add more users** to test number recipients
3. **Monitor logs** for errors
4. **Set up alerts** (Railway notifications)
5. **Plan for production** phone number

---

## Support

**Issues?**
- Check Railway logs first
- Review Meta developer docs
- GitHub issues: [Your repo URL]

**Useful Links:**
- [Meta WhatsApp Docs](https://developers.facebook.com/docs/whatsapp)
- [Railway Docs](https://docs.railway.app/)
- [Supabase Docs](https://supabase.com/docs)
- [Upstash Docs](https://docs.upstash.com/)

---

🎉 **Congratulations!** Your WhatsApp To-Do Bot is now live!
