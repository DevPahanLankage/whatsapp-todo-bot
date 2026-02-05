# 🎨 System Diagrams

Visual representations of the WhatsApp To-Do Bot architecture.

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER LAYER                               │
│                                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │  User 1  │  │  User 2  │  │  User 3  │  │  User N  │       │
│  │  Phone   │  │  Phone   │  │  Phone   │  │  Phone   │       │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘       │
│       │             │             │             │               │
└───────┼─────────────┼─────────────┼─────────────┼───────────────┘
        │             │             │             │
        └─────────────┴─────────────┴─────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                    WHATSAPP LAYER                                │
│                                                                  │
│          ┌────────────────────────────────────┐                 │
│          │  Meta WhatsApp Business Cloud API  │                 │
│          │  • 1000 free conversations/month   │                 │
│          │  • Global message delivery         │                 │
│          │  • Webhook integration             │                 │
│          └────────────┬───────────────────────┘                 │
│                       │ HTTPS Webhooks                           │
└───────────────────────┼──────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                   APPLICATION LAYER                              │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    Express.js API Server                 │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐        │   │
│  │  │  Webhook   │  │  Message   │  │   Health   │        │   │
│  │  │ Controller │  │ Processor  │  │   Check    │        │   │
│  │  └────────────┘  └────────────┘  └────────────┘        │   │
│  │                                                          │   │
│  │  Middleware:                                            │   │
│  │  • Helmet (Security)                                    │   │
│  │  • Rate Limiting                                        │   │
│  │  • CORS                                                 │   │
│  │  • Request Logging                                      │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
└───────────┬──────────────────────────────────────────┬───────────┘
            │                                          │
            ▼                                          ▼
┌─────────────────────────────┐      ┌───────────────────────────┐
│      SERVICE LAYER          │      │     WORKER LAYER          │
│                             │      │                           │
│  ┌──────────────────────┐   │      │  ┌────────────────────┐  │
│  │  WhatsApp Service    │   │      │  │  Reminder Worker   │  │
│  │  • Send messages     │   │      │  │  • Process jobs    │  │
│  │  • Interactive UI    │   │      │  │  • Send reminders  │  │
│  │  • Read receipts     │   │      │  │  • Retry failed    │  │
│  └──────────────────────┘   │      │  └────────────────────┘  │
│                             │      │                           │
│  ┌──────────────────────┐   │      │  Concurrency: 5 workers  │
│  │  NLP Service         │   │      │  Max Retries: 3          │
│  │  • Date parsing      │   │      └───────────────────────────┘
│  │  • Time extraction   │   │                  │
│  │  • Task extraction   │   │                  │
│  └──────────────────────┘   │                  │
│                             │                  │
└─────────────────────────────┘                  │
            │                                    │
            ▼                                    ▼
┌──────────────────────────────────────────────────────────────┐
│                        DATA LAYER                             │
│                                                               │
│  ┌─────────────────────┐         ┌──────────────────────┐    │
│  │   PostgreSQL DB     │         │    Redis Queue       │    │
│  │   (Supabase)        │         │    (Upstash)         │    │
│  │                     │         │                      │    │
│  │  Tables:            │         │  Queues:             │    │
│  │  • users            │         │  • reminders         │    │
│  │  • reminders        │         │  • delayed jobs      │    │
│  │  • user_sessions    │         │                      │    │
│  │  • message_logs     │         │  Features:           │    │
│  │                     │         │  • Job persistence   │    │
│  │  Features:          │         │  • Retry logic       │    │
│  │  • Transactions     │         │  • Priority queues   │    │
│  │  • Indexes          │         │                      │    │
│  │  • Soft deletes     │         │                      │    │
│  │  • Views            │         │                      │    │
│  └─────────────────────┘         └──────────────────────┘    │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

---

## Message Flow Diagram

```
┌──────────┐
│   User   │
│  Phone   │
└────┬─────┘
     │
     │ "call mom tomorrow at 5pm"
     ▼
┌─────────────────────────┐
│  WhatsApp Cloud API     │
│  • Receives message     │
│  • Signs with HMAC      │
└────┬────────────────────┘
     │
     │ POST /webhook
     │ {message, from, timestamp}
     ▼
┌──────────────────────────────────┐
│  Webhook Controller              │
│  1. Verify signature             │
│  2. Extract message data         │
│  3. Quick 200 OK response        │
└────┬─────────────────────────────┘
     │
     │ Async processing
     ▼
┌──────────────────────────────────┐
│  Message Processor               │
│  1. Get/create user              │
│  2. Check session state          │
│  3. Route to handler             │
└────┬─────────────────────────────┘
     │
     ├─ [New User] ──────────────────┐
     │                               │
     ├─ [Setup Flow] ────────────────┤
     │                               │
     └─ [Active] ───┐                │
                    │                │
                    ▼                ▼
     ┌──────────────────────────────────┐
     │  NLP Service                     │
     │  1. Parse: "tomorrow at 5pm"     │
     │  2. Extract: "call mom"          │
     │  3. Convert timezone → UTC       │
     └────┬─────────────────────────────┘
          │
          │ {taskText, reminderTime, confidence}
          ▼
     ┌──────────────────────────────────┐
     │  Database                        │
     │  1. Create reminder record       │
     │  2. Status: pending              │
     └────┬─────────────────────────────┘
          │
          │ {id, user_id, reminder_time}
          ▼
     ┌──────────────────────────────────┐
     │  BullMQ Queue                    │
     │  1. Calculate delay              │
     │  2. Schedule job                 │
     │  3. Store in Redis               │
     └────┬─────────────────────────────┘
          │
          │ Confirmation
          ▼
     ┌──────────────────────────────────┐
     │  WhatsApp Service                │
     │  ✅ Got it!                       │
     │  📝 call mom                      │
     │  🕘 Tomorrow at 5:00 PM          │
     └────┬─────────────────────────────┘
          │
          ▼
     ┌──────────┐
     │   User   │
     │  Sees    │
     │  Message │
     └──────────┘

     ... wait until scheduled time ...

     ┌──────────────────────────────────┐
     │  BullMQ Queue                    │
     │  1. Time reached                 │
     │  2. Trigger job                  │
     └────┬─────────────────────────────┘
          │
          │ Job data
          ▼
     ┌──────────────────────────────────┐
     │  Reminder Worker                 │
     │  1. Fetch reminder from DB       │
     │  2. Validate user active         │
     │  3. Send via WhatsApp            │
     │  4. Update status to "sent"      │
     └────┬─────────────────────────────┘
          │
          │ 🔔 Reminder: call mom
          ▼
     ┌──────────┐
     │   User   │
     │ Receives │
     │ Reminder │
     └──────────┘
```

---

## State Machine Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                   User Conversation States                   │
└─────────────────────────────────────────────────────────────┘

                        ┌──────┐
                        │ NEW  │
                        └───┬──┘
                            │
                            │ Send "start"
                            ▼
                    ┌───────────────┐
                    │  SETUP_NAME   │
                    │               │
                    │  "What's your │
                    │   name?"      │
                    └───────┬───────┘
                            │
                            │ User enters name
                            ▼
                  ┌─────────────────────┐
                  │  SETUP_TIMEZONE     │
                  │                     │
                  │  "What's your       │
                  │   timezone?"        │
                  └──────────┬──────────┘
                             │
                             │ User enters timezone
                             ▼
      ┌───────────────────────────────────────────────┐
      │                 ACTIVE                        │
      │                                               │
      │  • Accept reminders                          │
      │  • Show list                                 │
      │  • Help commands                             │
      └───────────────┬───────────────────────────────┘
                      │
          ┌───────────┼───────────┐
          │           │           │
          ▼           ▼           ▼
    ┌─────────┐ ┌─────────┐ ┌─────────────┐
    │ CREATE  │ │  LIST   │ │    EDIT     │
    │REMINDER │ │REMINDERS│ │  REMINDER   │
    └─────────┘ └─────────┘ └──────┬──────┘
          │           │            │
          │           │            │ Select field
          │           │            ▼
          │           │     ┌──────────────────┐
          │           │     │ EDIT_REMINDER    │
          │           │     │    _FIELD        │
          │           │     │                  │
          │           │     │ • Change time    │
          │           │     │ • Change task    │
          │           │     └─────────┬────────┘
          │           │               │
          └───────────┴───────────────┘
                      │
                      │ Complete action
                      ▼
      ┌───────────────────────────────────────────────┐
      │              ACTIVE (return)                  │
      └───────────────────────────────────────────────┘

Global Commands (work in any state):
• "start" → Reset to SETUP_NAME
• "help" → Show help (stay in current state)
• "list" → Show reminders (stay in current state)
```

---

## Database Schema Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                        USERS TABLE                           │
├─────────────────────────────────────────────────────────────┤
│  id               UUID (PK)                                  │
│  phone_number     VARCHAR(20) UNIQUE                         │
│  name             VARCHAR(100)                               │
│  timezone         VARCHAR(50)                                │
│  language         VARCHAR(10)                                │
│  created_at       TIMESTAMP                                  │
│  last_active      TIMESTAMP                                  │
│  preferences      JSONB                                      │
│  is_active        BOOLEAN                                    │
│  setup_completed  BOOLEAN                                    │
│  updated_at       TIMESTAMP                                  │
│  deleted_at       TIMESTAMP (nullable)                       │
└────────┬────────────────────────────────────────────────────┘
         │
         │ 1:N
         │
         ▼
┌─────────────────────────────────────────────────────────────┐
│                     REMINDERS TABLE                          │
├─────────────────────────────────────────────────────────────┤
│  id               UUID (PK)                                  │
│  user_id          UUID (FK → users.id)                       │
│  task_text        TEXT                                       │
│  original_message TEXT                                       │
│  parsed_data      JSONB                                      │
│  reminder_time    TIMESTAMP WITH TIMEZONE                    │
│  timezone         VARCHAR(50)                                │
│  status           VARCHAR(20)                                │
│                   (pending/sent/failed/cancelled/snoozed)    │
│  retry_count      INT                                        │
│  max_retries      INT                                        │
│  created_at       TIMESTAMP                                  │
│  updated_at       TIMESTAMP                                  │
│  sent_at          TIMESTAMP (nullable)                       │
│  metadata         JSONB                                      │
│  deleted_at       TIMESTAMP (nullable)                       │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   USER_SESSIONS TABLE                        │
├─────────────────────────────────────────────────────────────┤
│  id               UUID (PK)                                  │
│  user_id          UUID (FK → users.id) UNIQUE                │
│  state            VARCHAR(50)                                │
│  previous_state   VARCHAR(50)                                │
│  context          JSONB                                      │
│  created_at       TIMESTAMP                                  │
│  updated_at       TIMESTAMP                                  │
│  expires_at       TIMESTAMP                                  │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   MESSAGE_LOGS TABLE                         │
│                     (Optional - Debug)                       │
├─────────────────────────────────────────────────────────────┤
│  id               UUID (PK)                                  │
│  user_id          UUID (FK → users.id, nullable)             │
│  direction        VARCHAR(10) (incoming/outgoing)            │
│  message_type     VARCHAR(20)                                │
│  content          TEXT                                       │
│  whatsapp_msg_id  VARCHAR(100)                               │
│  status           VARCHAR(20)                                │
│  error_message    TEXT                                       │
│  created_at       TIMESTAMP                                  │
│  metadata         JSONB                                      │
└─────────────────────────────────────────────────────────────┘

Indexes:
• users(phone_number) WHERE deleted_at IS NULL
• reminders(user_id, status) WHERE deleted_at IS NULL
• reminders(reminder_time) WHERE status = 'pending'
• user_sessions(user_id)
• user_sessions(expires_at)
```

---

## Deployment Architecture (Railway)

```
┌──────────────────────────────────────────────────────────────┐
│                      RAILWAY PROJECT                          │
│                                                               │
│  ┌────────────────────────┐    ┌──────────────────────────┐  │
│  │   Service 1: API       │    │  Service 2: Worker       │  │
│  │                        │    │                          │  │
│  │  • Express server      │    │  • BullMQ worker         │  │
│  │  • Webhook endpoints   │    │  • Process jobs          │  │
│  │  • Health checks       │    │  • Send reminders        │  │
│  │                        │    │                          │  │
│  │  Start: npm start      │    │  Start: npm run worker   │  │
│  │  Port: 3000            │    │                          │  │
│  └────────┬───────────────┘    └────────┬─────────────────┘  │
│           │                             │                    │
│           │ ┌───────────────────────────┤                    │
│           │ │                           │                    │
│           │ │  Environment Variables    │                    │
│           │ │  (Shared across services) │                    │
│           │ │                           │                    │
│           │ │  • DATABASE_URL           │                    │
│           │ │  • REDIS_URL              │                    │
│           │ │  • WHATSAPP_*             │                    │
│           │ │  • JWT_SECRET             │                    │
│           │ │  • NODE_ENV=production    │                    │
│           │ └───────────────────────────┘                    │
│           │                             │                    │
└───────────┼─────────────────────────────┼────────────────────┘
            │                             │
            ▼                             ▼
  ┌──────────────────┐          ┌──────────────────┐
  │   Supabase DB    │          │  Upstash Redis   │
  │   (PostgreSQL)   │          │                  │
  │                  │          │  • Job queue     │
  │  • Free tier     │          │  • Session cache │
  │  • 500MB         │          │  • Free tier     │
  │  • Auto backups  │          │  • 10k cmd/day   │
  └──────────────────┘          └──────────────────┘

            │
            ▼
  ┌──────────────────┐
  │  Railway Domain  │
  │  (HTTPS enabled) │
  │                  │
  │  https://your-   │
  │  app.railway.app │
  └──────────────────┘
            │
            │ Webhook
            ▼
  ┌──────────────────┐
  │  Meta WhatsApp   │
  │   Cloud API      │
  └──────────────────┘
```

---

## Cost Scaling Diagram

```
Monthly Cost vs User Count

$2000 │                                              ╱─────
      │                                          ╱───
$1500 │                                      ╱───
      │                                  ╱───
$1000 │                              ╱───
      │                          ╱───
 $500 │                      ╱───
      │                  ╱───
 $100 │              ╱───
      │          ╱───
  $50 │      ╱───
      │  ╱───
   $0 │──────────────────────────────────────────────────
      0   100   500  1K   5K   10K  20K  50K  100K  Users

Breakdown by scale:
• 0-100:     $0      (100% free tier)
• 100-500:   $15     (Railway Hobby + WhatsApp)
• 500-1K:    $50     (Supabase Pro begins)
• 1K-5K:     $150    (More infrastructure)
• 5K-10K:    $350    (Optimization needed)
• 10K-50K:   $1500   (AWS migration recommended)
• 50K+:      $5000+  (Enterprise scale)
```

---

## Security Layers

```
┌─────────────────────────────────────────────────────────┐
│                    SECURITY LAYERS                       │
└─────────────────────────────────────────────────────────┘

Layer 7: Application
├─ Input Validation (sanitize all user input)
├─ Rate Limiting (10 req/min per user)
├─ Session Expiration (30 min timeout)
└─ Error Handling (no info leaks)

Layer 6: API
├─ Webhook Signature Verification (HMAC-SHA256)
├─ Bearer Token Authentication (WhatsApp)
└─ CORS Policy (whitelist Meta domains)

Layer 5: Data Access
├─ User Isolation (WHERE user_id = $1)
├─ Parameterized Queries (SQL injection prevention)
├─ Soft Deletes (data recovery)
└─ Row-Level Security (PostgreSQL RLS)

Layer 4: Network
├─ HTTPS/TLS (Railway auto-SSL)
├─ Helmet.js (security headers)
└─ Redis TLS (Upstash default)

Layer 3: Infrastructure
├─ Environment Variables (no hardcoded secrets)
├─ Secrets Rotation (60-day policy)
└─ Database Encryption at Rest (Supabase)

Layer 2: Monitoring
├─ Winston Logging (errors only, no PII)
├─ Health Checks (/health endpoint)
└─ Audit Trail (message_logs table)

Layer 1: Compliance
├─ GDPR (data export/deletion)
├─ Privacy Policy (transparent data use)
└─ User Consent (clear onboarding)
```

---

These diagrams provide visual representations of:
- System architecture
- Message flow
- State management
- Database relationships
- Deployment structure
- Cost scaling
- Security layers

Use them as reference when developing, debugging, or explaining the system!
