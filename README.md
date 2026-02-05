# 🤖 WhatsApp To-Do & Reminder Bot (100% Free)

A privacy-first, intelligent WhatsApp bot that helps users manage tasks and reminders using natural language - **completely free** for both users and developers.

## 📋 Features

- ✅ **Natural Language Processing**: Send reminders like "call Sarah tomorrow at 9pm"
- 🔐 **Privacy-First**: End-to-end user isolation, no data sharing
- 📱 **No App Required**: Works directly in WhatsApp
- ⏰ **Reliable Reminders**: Timezone-aware, retry logic
- 📝 **Full CRUD**: View, edit, and delete reminders
- 🌍 **Multi-User**: Handles thousands of concurrent users
- 💰 **100% Free**: No costs for users or developers

## 🏗️ System Architecture

```
┌─────────────────┐
│  WhatsApp User  │
└────────┬────────┘
         │ Messages via WhatsApp
         ▼
┌─────────────────────────────────────────┐
│   Meta WhatsApp Business Cloud API      │
│   (Free Tier - 1000 msgs/month)         │
└────────┬────────────────────────────────┘
         │ Webhook POST
         ▼
┌──────────────────────────────────────────┐
│   Node.js/Express Backend                │
│   ┌──────────────────────────────────┐   │
│   │  Webhook Handler                 │   │
│   │  - Verify signatures             │   │
│   │  - Parse incoming messages       │   │
│   └──────────┬───────────────────────┘   │
│              ▼                            │
│   ┌──────────────────────────────────┐   │
│   │  Message Processor               │   │
│   │  - User state management         │   │
│   │  - Command routing               │   │
│   └──────────┬───────────────────────┘   │
│              ▼                            │
│   ┌──────────────────────────────────┐   │
│   │  NLP Parser (chrono-node)        │   │
│   │  - Extract dates/times           │   │
│   │  - Parse task content            │   │
│   └──────────┬───────────────────────┘   │
│              ▼                            │
│   ┌──────────────────────────────────┐   │
│   │  Database Layer (PostgreSQL)     │   │
│   │  - Users, Reminders, Sessions    │   │
│   └──────────┬───────────────────────┘   │
│              ▼                            │
│   ┌──────────────────────────────────┐   │
│   │  Job Scheduler (BullMQ + Redis)  │   │
│   │  - Schedule reminder jobs        │   │
│   │  - Handle retries                │   │
│   └──────────────────────────────────┘   │
└──────────────────────────────────────────┘
         │ Scheduled Jobs
         ▼
┌──────────────────────────────────────────┐
│   Reminder Worker                        │
│   - Fetch due reminders                  │
│   - Send WhatsApp messages               │
│   - Update reminder status               │
└──────────────────────────────────────────┘
```

## 🛠️ Tech Stack (Free Tier Optimized)

### Backend
- **Framework**: Node.js + Express + TypeScript
  - *Why*: Excellent async support, large ecosystem, free hosting options
  
### Database
- **Primary**: PostgreSQL (Supabase/Neon/Railway free tier)
  - *Why*: ACID compliance, JSON support, 1GB free on Supabase
  - *Alternatives*: MongoDB Atlas (512MB free)

### Queue & Scheduling
- **Queue**: BullMQ
  - *Why*: Redis-based, reliable, persistent, delayed jobs
- **Redis**: Upstash Redis (10k commands/day free)
  - *Why*: Serverless Redis, perfect for free tier

### WhatsApp Integration
- **Meta WhatsApp Business Cloud API**
  - *Why*: 1000 free conversations/month (enough for testing/personal use)
  - *Alternative*: WhatsApp Web.js (unofficial, higher risk)

### Natural Language Processing
- **chrono-node**: Date/time parsing
  - *Why*: Lightweight, handles "tomorrow", "next week", etc.
- **compromise**: Lightweight NLP for text extraction
  - *Why*: No API calls, runs locally, free

### Hosting
- **Option 1**: Railway (512MB RAM, 5GB storage free)
- **Option 2**: Render (512MB RAM free)
- **Option 3**: Fly.io (3 VMs free)

### Security
- **Encryption**: crypto-js for data encryption
- **Auth**: HMAC signature verification (WhatsApp)
- **Rate Limiting**: express-rate-limit

## 📊 Database Schema

```sql
-- Users Table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(100),
  timezone VARCHAR(50) DEFAULT 'UTC',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  preferences JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true
);

-- Reminders Table
CREATE TABLE reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_text TEXT NOT NULL,
  original_message TEXT NOT NULL,
  reminder_time TIMESTAMP NOT NULL,
  timezone VARCHAR(50) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending', -- pending, sent, failed, cancelled
  retry_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  sent_at TIMESTAMP,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- User Sessions (for conversation state)
CREATE TABLE user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state VARCHAR(50) NOT NULL, -- setup_name, setup_timezone, active, etc.
  context JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP
);

-- Indexes
CREATE INDEX idx_reminders_user_id ON reminders(user_id);
CREATE INDEX idx_reminders_status ON reminders(status);
CREATE INDEX idx_reminders_time ON reminders(reminder_time) WHERE status = 'pending';
CREATE INDEX idx_users_phone ON users(phone_number);
CREATE INDEX idx_sessions_user ON user_sessions(user_id);
```

## 🔐 Security & Privacy

### User Isolation
- Each user identified by phone number (hashed)
- Row-level security policies
- No cross-user data access

### Data Encryption
- Sensitive data encrypted at rest
- Environment variables for secrets
- HMAC verification for webhooks

### GDPR Compliance
- Data deletion on request
- Clear privacy policy
- No third-party analytics
- Audit logs

### Rate Limiting
```typescript
// Per user: 10 requests/minute
// Global: 100 requests/minute
```

## 💰 Cost Breakdown (Free Tier)

| Service | Free Tier | Usage Estimate | Cost |
|---------|-----------|----------------|------|
| WhatsApp Business API | 1000 conversations/month | 100-500 users | $0 |
| Supabase PostgreSQL | 500MB DB, 2GB transfer | Small dataset | $0 |
| Upstash Redis | 10k commands/day | Queue operations | $0 |
| Railway Hosting | 512MB RAM, 5GB disk | Single app | $0 |
| Domain (optional) | N/A | Your own domain | $0-12/year |
| **TOTAL** | | | **$0-12/year** |

### Scaling Costs (When You Grow)
- 1000+ users: ~$25-50/month (hosting + database)
- 10k+ users: ~$100-200/month
- WhatsApp: $0.005-0.015 per conversation beyond free tier

## 🚀 Quick Start

### Prerequisites
```bash
node >= 18.x
npm or yarn
PostgreSQL (local or Supabase)
Redis (local or Upstash)
Meta Developer Account
```

### Installation
```bash
# Clone and install
git clone <repo>
cd WhatsappToDoBot
npm install

# Set up environment
cp .env.example .env
# Edit .env with your credentials

# Run database migrations
npm run db:migrate

# Start development server
npm run dev

# Start worker (separate terminal)
npm run worker
```

## 📱 User Flow Examples

### First-Time Setup
```
User: start
Bot: Welcome! 👋 What's your name?
User: John
Bot: Nice to meet you, John! What's your timezone? (e.g., America/New_York)
User: America/New_York
Bot: All set! Send me reminders like:
     • "call mom tomorrow at 5pm"
     • "meeting in 2 hours"
     • "dentist appointment next Friday at 10am"
```

### Creating Reminders
```
User: call Sarah around 9pm on Tuesday
Bot: ✅ Got it! I'll remind you:
     📝 call Sarah
     🕘 Tuesday, Feb 10, 2026 at 9:00 PM
     
     Reply with:
     • "list" to see all reminders
     • "cancel" to remove this reminder
```

### Viewing & Editing
```
User: list
Bot: 📋 Your reminders:
     
     1. Call Sarah
        🕘 Tue, Feb 10 at 9:00 PM
     
     2. Team meeting
        🕘 Wed, Feb 11 at 2:00 PM
     
     Reply "edit 1" to modify or "delete 1" to remove

User: edit 1
Bot: What would you like to change?
     • "time" - Change the time
     • "date" - Change the date
     • "task" - Change the task
     
User: time
Bot: When should I remind you instead?

User: 8pm
Bot: ✅ Updated! New time: Tuesday at 8:00 PM
```

## 🧪 Testing

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e

# Test WhatsApp webhook locally
npm run ngrok
```

## 🌐 Deployment

### Railway (Recommended for Free Tier)
```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Initialize
railway init

# Add PostgreSQL
railway add -d postgres

# Add Redis
railway add -d redis

# Deploy
railway up
```

### Environment Variables
```env
# WhatsApp
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_BUSINESS_ACCOUNT_ID=your_business_account_id
WHATSAPP_ACCESS_TOKEN=your_access_token
WHATSAPP_WEBHOOK_VERIFY_TOKEN=your_random_token
WHATSAPP_WEBHOOK_SECRET=your_webhook_secret

# Database
DATABASE_URL=postgresql://user:pass@host:5432/db

# Redis
REDIS_URL=redis://default:pass@host:6379

# Security
JWT_SECRET=your_random_secret
ENCRYPTION_KEY=your_32_char_key

# App
NODE_ENV=production
PORT=3000
BASE_URL=https://your-app.railway.app
```

## 📈 Monitoring & Observability

### Free Tools
- **Logging**: Winston + Papertrail (free tier)
- **Monitoring**: UptimeRobot (50 monitors free)
- **Errors**: Sentry (5k events/month free)
- **Metrics**: Built-in dashboard

## 🤝 Contributing

Privacy and security first! Please read CONTRIBUTING.md

## 📄 License

MIT License - See LICENSE file

## 🆘 Support

- GitHub Issues
- Documentation: docs/
- FAQ: docs/FAQ.md

---

Built with ❤️ for privacy-conscious users
