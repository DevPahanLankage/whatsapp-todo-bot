# 📁 Project Structure

Complete overview of the WhatsApp To-Do Bot codebase.

---

## Directory Tree

```
WhatsappToDoBot/
├── src/                          # Source code
│   ├── index.ts                  # Application entry point
│   ├── app.ts                    # Express app configuration
│   ├── config/                   # Configuration
│   │   └── index.ts              # Environment variables & settings
│   ├── controllers/              # Request handlers
│   │   ├── webhook.controller.ts # WhatsApp webhook endpoints
│   │   └── message.processor.ts  # Message processing logic
│   ├── models/                   # Database models
│   │   ├── User.ts               # User model & queries
│   │   ├── Reminder.ts           # Reminder model & queries
│   │   └── Session.ts            # Session model & queries
│   ├── services/                 # Business logic
│   │   ├── whatsapp.service.ts   # WhatsApp API client
│   │   └── nlp.service.ts        # Natural language processing
│   ├── database/                 # Database setup
│   │   ├── index.ts              # Database connection & queries
│   │   ├── schema.sql            # Database schema
│   │   └── migrate.ts            # Migration runner
│   ├── queue/                    # Job queue
│   │   └── reminderQueue.ts      # BullMQ queue setup
│   ├── workers/                  # Background workers
│   │   └── reminderWorker.ts     # Reminder processing worker
│   └── utils/                    # Utilities
│       └── logger.ts             # Winston logger setup
├── docs/                         # Documentation
│   ├── API.md                    # API documentation
│   ├── DEPLOYMENT.md             # Deployment guide
│   ├── DEVELOPMENT.md            # Development setup
│   ├── SECURITY.md               # Security & privacy guide
│   └── COSTS.md                  # Cost analysis & scaling
├── .env.example                  # Environment variables template
├── .gitignore                    # Git ignore rules
├── package.json                  # Dependencies & scripts
├── tsconfig.json                 # TypeScript configuration
├── jest.config.js                # Jest test configuration
├── eslint.config.mjs             # ESLint configuration
├── README.md                     # Main documentation
├── QUICKSTART.md                 # Quick start guide
├── CONTRIBUTING.md               # Contribution guidelines
└── LICENSE                       # MIT License

```

---

## File Descriptions

### Core Application

#### `src/index.ts`
- Application entry point
- Starts Express server
- Handles graceful shutdown
- Sets up error handlers

#### `src/app.ts`
- Express app configuration
- Middleware setup (helmet, cors, rate limiting)
- Route definitions
- Health check endpoint

---

### Configuration

#### `src/config/index.ts`
- Environment variable parsing
- Configuration object export
- Validation of required variables
- Default values

**Key configs:**
- WhatsApp API credentials
- Database connection
- Redis connection
- Security secrets
- Worker settings

---

### Controllers

#### `src/controllers/webhook.controller.ts`
**Responsibilities:**
- Webhook verification (GET /webhook)
- Message reception (POST /webhook)
- Signature verification
- Message routing to processor

**Methods:**
- `verify()` - Verify webhook with Meta
- `handleMessage()` - Process incoming messages
- `processMessage()` - Extract and route message

#### `src/controllers/message.processor.ts`
**Responsibilities:**
- State machine management
- Command parsing
- User interaction flows
- Business logic coordination

**Methods:**
- `process()` - Main message processing
- `handleStart()` - Onboarding flow
- `handleActiveMessage()` - Parse reminders
- `handleListReminders()` - Show reminders
- `handleReminderAction()` - Edit/delete reminders

---

### Models

#### `src/models/User.ts`
**Database:** `users` table

**Methods:**
- `findByPhone()` - Get user by phone number
- `findById()` - Get user by UUID
- `create()` - Create new user
- `update()` - Update user details
- `completeSetup()` - Finish onboarding
- `softDelete()` - Mark user as deleted

#### `src/models/Reminder.ts`
**Database:** `reminders` table

**Methods:**
- `create()` - Create reminder
- `findById()` - Get reminder by ID
- `findByUser()` - Get user's reminders
- `getPendingReminders()` - Get due reminders (worker)
- `getUpcomingReminders()` - Get future reminders (user)
- `update()` - Update reminder
- `markAsSent()` - Mark as delivered
- `markAsFailed()` - Mark as failed
- `cancel()` - Cancel reminder
- `softDelete()` - Delete reminder

#### `src/models/Session.ts`
**Database:** `user_sessions` table

**Methods:**
- `get()` - Get active session
- `create()` - Create session
- `update()` - Update session state/context
- `setState()` - Quick state update
- `setContext()` - Quick context update
- `delete()` - Remove session
- `cleanupExpired()` - Remove old sessions

---

### Services

#### `src/services/whatsapp.service.ts`
**Responsibilities:**
- WhatsApp Cloud API client
- Send messages (text, buttons, lists)
- Webhook verification
- Message delivery

**Methods:**
- `sendTextMessage()` - Send plain text
- `sendButtonMessage()` - Send interactive buttons
- `sendListMessage()` - Send interactive list
- `markAsRead()` - Mark message as read
- `verifyWebhook()` - Verify webhook signature

#### `src/services/nlp.service.ts`
**Responsibilities:**
- Natural language date/time parsing
- Task extraction
- Timezone handling
- Date formatting

**Methods:**
- `parseReminder()` - Parse NL to structured data
- `parseRelativeTime()` - Handle "in X hours"
- `formatReminderTime()` - User-friendly date format

**Supported formats:**
- Absolute: "tomorrow at 5pm"
- Relative: "in 2 hours"
- Natural: "tomorrow morning"

---

### Database

#### `src/database/index.ts`
**Responsibilities:**
- PostgreSQL connection pool
- Query execution
- Transaction support
- Health checks

**Methods:**
- `query()` - Execute SQL query
- `getClient()` - Get connection from pool
- `transaction()` - Run transaction
- `healthCheck()` - Test connection
- `close()` - Close pool

#### `src/database/schema.sql`
**Contents:**
- Table definitions (users, reminders, user_sessions, message_logs)
- Indexes for performance
- Triggers for updated_at
- Views for statistics
- Functions for cleanup

#### `src/database/migrate.ts`
**Responsibilities:**
- Run database migrations
- Execute schema.sql
- Can be run manually or on deploy

---

### Queue & Workers

#### `src/queue/reminderQueue.ts`
**Responsibilities:**
- BullMQ queue setup
- Job scheduling with delays
- Job management (cancel, reschedule)
- Queue statistics

**Methods:**
- `scheduleReminder()` - Schedule a reminder job
- `cancelReminder()` - Cancel scheduled job
- `rescheduleReminder()` - Update job time
- `getStats()` - Queue metrics

#### `src/workers/reminderWorker.ts`
**Responsibilities:**
- Process reminder jobs
- Send WhatsApp reminders
- Handle retries
- Update reminder status

**Job Flow:**
1. Job becomes ready (delay expired)
2. Worker picks up job
3. Fetch reminder & user from DB
4. Send WhatsApp message
5. Mark as sent or failed
6. Retry if failed (up to 3 times)

---

### Utilities

#### `src/utils/logger.ts`
**Responsibilities:**
- Winston logger configuration
- Log levels (debug, info, warn, error)
- File rotation (production)
- Console output (development)

**Usage:**
```typescript
import { logger } from './utils/logger';

logger.info('Message', { metadata });
logger.error('Error', { error });
```

---

## Data Flow

### Incoming Message Flow

```
User sends WhatsApp message
           ↓
WhatsApp Cloud API
           ↓
POST /webhook (webhook.controller.ts)
           ↓
Verify signature
           ↓
Extract message data
           ↓
message.processor.process()
           ↓
Check user state (Session model)
           ↓
Route to appropriate handler
           ↓
┌─────────────┬──────────────┬───────────────┐
│  Setup      │  Active      │  Edit         │
│  Flow       │  Reminder    │  Reminder     │
└─────────────┴──────────────┴───────────────┘
           ↓
Parse reminder (nlp.service)
           ↓
Save to database (Reminder model)
           ↓
Schedule job (reminderQueue)
           ↓
Send confirmation (whatsapp.service)
```

### Outgoing Reminder Flow

```
Scheduled time arrives
           ↓
BullMQ triggers job
           ↓
reminderWorker processes job
           ↓
Fetch reminder & user (models)
           ↓
Send WhatsApp message (whatsapp.service)
           ↓
Update reminder status (Reminder model)
           ↓
┌──────────┬──────────┐
│ Success  │  Failed  │
│ sent     │  retry   │
└──────────┴──────────┘
```

---

## Database Schema

### Tables

**users**
- User account information
- Phone number (unique identifier)
- Name, timezone, preferences
- Setup status

**reminders**
- Task content
- Scheduled time (with timezone)
- Status (pending, sent, failed, cancelled)
- Original message for context

**user_sessions**
- Conversation state
- Context for multi-step flows
- Auto-expires after 30 minutes

**message_logs** (optional)
- Audit trail
- Debugging
- Analytics (no PII in production)

### Relationships

```
users (1) ──────── (many) reminders
  │
  └────────── (1) user_sessions
```

---

## Environment Variables

### Required

| Variable | Description | Example |
|----------|-------------|---------|
| `WHATSAPP_PHONE_NUMBER_ID` | Meta phone number ID | `123456789` |
| `WHATSAPP_ACCESS_TOKEN` | Meta access token | `EAABCDef...` |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Custom verify token | `my_secret_123` |
| `DATABASE_URL` | PostgreSQL connection | `postgresql://...` |
| `REDIS_URL` | Redis connection | `redis://...` |

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `development` |
| `PORT` | Server port | `3000` |
| `LOG_LEVEL` | Logging level | `info` |
| `WORKER_CONCURRENCY` | Worker threads | `5` |

---

## Scripts

### Development

```bash
npm run dev         # Start dev server (hot reload)
npm run worker      # Start worker (dev mode)
npm run db:migrate  # Run database migrations
```

### Production

```bash
npm run build       # Compile TypeScript
npm start           # Start production server
npm run worker:prod # Start production worker
```

### Testing & Quality

```bash
npm test            # Run tests
npm run test:watch  # Test watch mode
npm run lint        # Check code style
npm run lint:fix    # Fix code style
npm run format      # Format with Prettier
```

---

## Key Design Patterns

### 1. Model-View-Controller (MVC)
- **Models:** Database entities (User, Reminder, Session)
- **Controllers:** Request handlers (WebhookController)
- **Services:** Business logic (WhatsAppService, NLPService)

### 2. State Machine
- User conversation state tracked in sessions
- Transitions: new → setup_name → setup_timezone → active

### 3. Job Queue Pattern
- Asynchronous reminder delivery
- Retry logic with exponential backoff
- Fault tolerance

### 4. Repository Pattern
- Models encapsulate database access
- Easy to test and mock
- Consistent API across entities

### 5. Service Layer
- Business logic separated from controllers
- Reusable across different endpoints
- Single responsibility principle

---

## Security Layers

1. **Transport:** HTTPS/TLS for all communication
2. **Authentication:** WhatsApp signature verification
3. **Authorization:** User ID validation on all queries
4. **Input Validation:** Sanitize and validate all user input
5. **Rate Limiting:** Prevent abuse and DoS
6. **Secrets Management:** Environment variables only
7. **Logging:** No PII in logs
8. **Database:** Parameterized queries (SQL injection prevention)

---

## Testing Strategy

### Unit Tests
- Models (CRUD operations)
- Services (NLP parsing, message formatting)
- Utilities (logging, validation)

### Integration Tests
- Webhook endpoint
- Database transactions
- Queue operations

### E2E Tests
- Full user flows
- Setup → Create reminder → Receive reminder
- Edit and delete reminders

---

## Monitoring & Observability

### Logs
- Application logs (Winston)
- Error logs with stack traces
- Request logs (method, path, status)
- Worker job logs

### Metrics
- Queue statistics (waiting, active, failed)
- Database query performance
- Memory usage
- API response times

### Health Checks
- `/health` endpoint
- Database connectivity
- Redis connectivity
- Queue status

---

## Scalability Considerations

### Horizontal Scaling
- Stateless design (sessions in Redis/DB)
- Multiple API instances behind load balancer
- Multiple worker instances

### Vertical Scaling
- Database connection pooling
- Redis clustering
- Larger instance sizes

### Database Optimization
- Indexes on frequently queried fields
- Partitioning by date
- Archival of old data
- Read replicas for reporting

---

## Further Reading

- [README.md](../README.md) - Main documentation
- [QUICKSTART.md](../QUICKSTART.md) - Get started in 10 minutes
- [docs/DEPLOYMENT.md](./DEPLOYMENT.md) - Deployment guide
- [docs/DEVELOPMENT.md](./DEVELOPMENT.md) - Development setup
- [docs/API.md](./API.md) - API reference
- [docs/SECURITY.md](./SECURITY.md) - Security guide
- [docs/COSTS.md](./COSTS.md) - Cost analysis

---

**Questions about the codebase?** Open an issue or check the documentation!
