# 🔧 Development Setup Guide

Quick guide to get the WhatsApp To-Do Bot running locally for development.

---

## Prerequisites

Install these on your machine:

```bash
# Node.js 18+ and npm
node --version  # Should be >= 18.0.0
npm --version   # Should be >= 9.0.0

# PostgreSQL 14+
psql --version

# Redis 6+
redis-cli --version

# Git
git --version
```

---

## 1. Clone & Install

```bash
# Clone the repository
git clone <your-repo-url>
cd WhatsappToDoBot

# Install dependencies
npm install
```

---

## 2. Setup PostgreSQL

### Option A: Local PostgreSQL

```bash
# Start PostgreSQL
# Windows: Start from Services or pg_ctl
# Mac: brew services start postgresql
# Linux: sudo systemctl start postgresql

# Create database
psql -U postgres
CREATE DATABASE whatsapp_bot;
\q
```

### Option B: Supabase (Free Cloud)

1. Go to [supabase.com](https://supabase.com)
2. Create new project
3. Copy connection string from Settings > Database

---

## 3. Setup Redis

### Option A: Local Redis

```bash
# Windows: Download from https://github.com/tporadowski/redis/releases
# Mac: brew install redis
# Linux: sudo apt-get install redis-server

# Start Redis
# Windows: redis-server.exe
# Mac/Linux: redis-server
```

### Option B: Upstash (Free Cloud)

1. Go to [upstash.com](https://upstash.com)
2. Create Redis database
3. Copy connection URL

---

## 4. Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit .env with your values
# Windows: notepad .env
# Mac/Linux: nano .env
```

**Minimum required for local development:**

```env
# Database (local or Supabase)
DATABASE_URL=postgresql://postgres:password@localhost:5432/whatsapp_bot

# Redis (local or Upstash)
REDIS_URL=redis://localhost:6379

# Security (generate random strings)
JWT_SECRET=dev_secret_key_change_in_production
ENCRYPTION_KEY=dev_encryption_key_32_chars_long

# App
NODE_ENV=development
PORT=3000
BASE_URL=http://localhost:3000

# WhatsApp (optional for initial testing)
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_WEBHOOK_VERIFY_TOKEN=my_verify_token
```

---

## 5. Initialize Database

```bash
# Run migrations
npm run db:migrate
```

This creates all tables, indexes, and functions.

---

## 6. Start Development Servers

You need to run TWO processes:

### Terminal 1: Main API Server

```bash
npm run dev
```

You should see:
```
🚀 WhatsApp To-Do Bot server started
port: 3000
Database connection established
```

### Terminal 2: Worker Process

```bash
npm run worker
```

You should see:
```
Reminder worker started
Redis connected successfully
```

---

## 7. Test Locally

### Without WhatsApp (Manual Testing)

```bash
# In a new terminal, test the API
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "database": "connected",
  ...
}
```

### Test Message Processing

Create a test file `test-message.js`:

```javascript
const axios = require('axios');

async function testMessage(phoneNumber, message) {
  const payload = {
    object: 'whatsapp_business_account',
    entry: [{
      changes: [{
        value: {
          messages: [{
            from: phoneNumber,
            text: { body: message },
            type: 'text',
            id: `test_${Date.now()}`
          }]
        },
        field: 'messages'
      }]
    }]
  };

  const response = await axios.post('http://localhost:3000/webhook', payload);
  console.log('Response:', response.status);
}

// Test
testMessage('14155551234', 'start').then(() => {
  setTimeout(() => {
    testMessage('14155551234', 'Test User');
  }, 1000);
});
```

Run it:
```bash
node test-message.js
```

Check logs in the terminal running `npm run dev`.

---

## 8. Connect to WhatsApp (Optional)

To test with real WhatsApp, you need to expose your local server to the internet.

### Using ngrok (Free)

```bash
# Install ngrok
# Windows: Download from ngrok.com
# Mac: brew install ngrok
# Linux: snap install ngrok

# Start ngrok
ngrok http 3000
```

You'll see:
```
Forwarding: https://abc123.ngrok.io -> http://localhost:3000
```

**Configure WhatsApp Webhook:**

1. Go to Meta Developer Dashboard
2. WhatsApp > Configuration > Webhook
3. Edit webhook:
   - Callback URL: `https://abc123.ngrok.io/webhook`
   - Verify Token: `my_verify_token` (from your .env)
4. Click "Verify and Save"
5. Subscribe to "messages" field

**Test:**
1. Send "start" to your WhatsApp test number
2. Check terminal logs

---

## 9. Development Tools

### Database GUI

**pgAdmin (PostgreSQL):**
```bash
# Download from https://www.pgadmin.org/
# Connect using:
# Host: localhost
# Port: 5432
# Database: whatsapp_bot
# Username: postgres
```

**Redis Insight (Redis):**
```bash
# Download from https://redis.io/insight/
# Connect to: localhost:6379
```

### VS Code Extensions

Recommended:
- ESLint
- Prettier
- PostgreSQL (cweijan.vscode-postgresql-client2)
- Thunder Client (API testing)
- GitLens

---

## 10. Testing

### Run Tests

```bash
# Unit tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

### Write Tests

Create `src/services/__tests__/nlp.service.test.ts`:

```typescript
import { nlpService } from '../nlp.service';

describe('NLPService', () => {
  test('parses simple reminder', () => {
    const result = nlpService.parseReminder(
      'call mom tomorrow at 5pm',
      'America/New_York'
    );
    
    expect(result).not.toBeNull();
    expect(result?.taskText).toBe('call mom');
  });

  test('handles relative time', () => {
    const result = nlpService.parseReminder(
      'meeting in 2 hours',
      'UTC'
    );
    
    expect(result).not.toBeNull();
    expect(result?.taskText).toBe('meeting');
  });
});
```

Run:
```bash
npm test nlp.service.test
```

---

## 11. Debugging

### VS Code Debug Configuration

Create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug Server",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev"],
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "type": "node",
      "request": "launch",
      "name": "Debug Worker",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "worker"],
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

### Debug Logs

Add debug logging:

```typescript
import { logger } from './utils/logger';

logger.debug('Detailed info for debugging', { 
  data: someVariable 
});
```

Set log level in `.env`:
```env
LOG_LEVEL=debug
```

---

## 12. Database Management

### View Data

```bash
# Connect to database
psql -U postgres -d whatsapp_bot

# Useful queries:
SELECT * FROM users;
SELECT * FROM reminders WHERE status = 'pending';
SELECT * FROM user_sessions;

# Check stats
SELECT * FROM user_stats;
SELECT * FROM active_reminders;
```

### Reset Database

```bash
# Drop and recreate
psql -U postgres
DROP DATABASE whatsapp_bot;
CREATE DATABASE whatsapp_bot;
\q

# Run migrations again
npm run db:migrate
```

---

## 13. Common Issues

### Port Already in Use

```bash
# Windows: Find and kill process
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux:
lsof -ti:3000 | xargs kill -9
```

### Database Connection Failed

```bash
# Check PostgreSQL is running
# Windows: Services > postgresql
# Mac: brew services list
# Linux: sudo systemctl status postgresql

# Test connection
psql -U postgres -d whatsapp_bot -c "SELECT 1"
```

### Redis Connection Failed

```bash
# Check Redis is running
redis-cli ping
# Should return: PONG

# Windows: Check Task Manager
# Mac/Linux: ps aux | grep redis
```

### TypeScript Errors

```bash
# Rebuild
npm run build

# Clean and reinstall
rm -rf node_modules dist
npm install
```

---

## 14. Code Style

### Linting

```bash
# Check for issues
npm run lint

# Auto-fix
npm run lint:fix
```

### Formatting

```bash
# Format all files
npm run format
```

### Pre-commit Hook

Install husky (optional):

```bash
npm install --save-dev husky
npx husky install
npx husky add .husky/pre-commit "npm run lint && npm test"
```

---

## 15. Hot Reload

Using `tsx watch`, your server auto-restarts on file changes.

**To reload manually:**
- Just save any `.ts` file
- Or press `rs` + Enter in the terminal

---

## 16. Environment Variables Cheatsheet

| Variable | Development | Production | Notes |
|----------|-------------|------------|-------|
| NODE_ENV | development | production | Changes logging, error messages |
| PORT | 3000 | (auto) | Railway assigns automatically |
| DATABASE_URL | localhost | Supabase URL | Full PostgreSQL connection string |
| REDIS_URL | localhost:6379 | Upstash URL | Include password for cloud |
| LOG_LEVEL | debug | info | verbose, debug, info, warn, error |

---

## 17. Next Steps

1. ✅ Set up local environment
2. ✅ Run migrations
3. ✅ Test locally without WhatsApp
4. ✅ Set up ngrok (optional)
5. ✅ Connect to WhatsApp test number
6. 🚀 Start building features!

---

## Resources

- [Node.js Debugging](https://nodejs.org/en/docs/guides/debugging-getting-started/)
- [PostgreSQL Tutorial](https://www.postgresqltutorial.com/)
- [Redis Commands](https://redis.io/commands/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)

---

**Need help?** Check GitHub issues or create a new one!
