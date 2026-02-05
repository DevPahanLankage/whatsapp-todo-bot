# 🔐 Security & Privacy Documentation

## Overview

This WhatsApp To-Do Bot is built with **privacy-first** principles. User data is sacred and protected at every layer.

---

## Core Security Principles

### 1. User Isolation
- **One user cannot access another user's data**
- Database queries always filter by `user_id`
- Row-level security in PostgreSQL (recommended)
- No shared resources between users

### 2. Data Minimization
- Only collect what's absolutely necessary
- Phone numbers are the only PII stored
- No message content stored beyond reminders
- Automatic deletion of old data

### 3. Encryption
- HTTPS/TLS for all communications
- Sensitive data encrypted at rest
- Webhook signatures verified (HMAC)
- Access tokens stored as environment variables

### 4. Privacy by Design
- No third-party analytics
- No data selling or sharing
- No cross-user profiling
- Transparent data handling

---

## Data Flow Security

### Incoming Messages

```
WhatsApp → Meta Cloud API → Webhook (HTTPS)
                ↓ (Signature Verification)
            Message Processor
                ↓ (User Validation)
            Database (Encrypted)
```

**Security Measures:**
1. Webhook signature verification (HMAC-SHA256)
2. Rate limiting (10 requests/minute per IP)
3. Input sanitization
4. User authentication by phone number

### Outgoing Reminders

```
Database → Job Queue (Redis) → Worker
              ↓ (Delayed Jobs)
        WhatsApp Cloud API (HTTPS)
              ↓
           User Phone
```

**Security Measures:**
1. Redis authentication (password-protected)
2. Job payload contains only necessary data
3. User validation before sending
4. Retry logic with exponential backoff
5. Failed message logging (no sensitive data)

---

## Data Storage

### PostgreSQL Database

**What We Store:**

1. **Users Table**
   - `id` (UUID) - Anonymous identifier
   - `phone_number` - Hashed in logs
   - `name` - User-provided (optional)
   - `timezone` - For correct reminder times
   - `preferences` - User settings (JSONB)
   - `last_active` - Session management

2. **Reminders Table**
   - `user_id` - Foreign key (CASCADE delete)
   - `task_text` - Reminder content
   - `reminder_time` - When to send
   - `status` - Processing state
   - Soft delete support (`deleted_at`)

3. **User Sessions**
   - Temporary conversation state
   - Auto-expires after 30 minutes
   - Cleaned up regularly

4. **Message Logs** (Optional - Debug only)
   - Direction (in/out)
   - Timestamp
   - Status
   - **No message content in production**

**Security Configurations:**

```sql
-- Row-Level Security (RLS)
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_reminders_policy ON reminders
  FOR ALL
  USING (user_id = current_setting('app.current_user_id')::uuid);

-- Indexes for security
CREATE INDEX idx_users_phone ON users(phone_number) 
  WHERE deleted_at IS NULL;

-- Automatic cleanup
CREATE OR REPLACE FUNCTION delete_old_data()
RETURNS void AS $$
BEGIN
  -- Delete reminders older than 90 days
  UPDATE reminders SET deleted_at = CURRENT_TIMESTAMP
  WHERE status IN ('sent', 'cancelled')
    AND created_at < CURRENT_TIMESTAMP - INTERVAL '90 days'
    AND deleted_at IS NULL;
    
  -- Delete expired sessions
  DELETE FROM user_sessions 
  WHERE expires_at < CURRENT_TIMESTAMP;
END;
$$ LANGUAGE plpgsql;
```

### Redis Queue

**What We Store:**
- Job metadata (reminder ID, user ID)
- Schedule timestamps
- Retry counts

**NOT Stored:**
- Message content (loaded from DB when needed)
- User personal info

**Security:**
- Password authentication
- TLS encryption (Upstash default)
- Short-lived job data
- No persistent logs

---

## Authentication & Authorization

### WhatsApp Cloud API

**Access Control:**
1. Phone Number ID verification
2. Business Account ID verification
3. Bearer token authentication
4. Webhook signature verification

**Token Management:**
```typescript
// Verify webhook signature (Meta Cloud API)
const crypto = require('crypto');

function verifyWebhookSignature(payload: string, signature: string): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', process.env.WHATSAPP_WEBHOOK_SECRET!)
    .update(payload)
    .digest('hex');
    
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(`sha256=${expectedSignature}`)
  );
}
```

**Best Practices:**
- Use permanent tokens (not temporary)
- Rotate tokens every 60 days
- Store in environment variables
- Never log tokens
- Use separate tokens for dev/prod

### User Authentication

**How users are identified:**
1. WhatsApp sends `from` phone number
2. Look up user in database by phone
3. Create if doesn't exist
4. All operations scoped to that user

**Session Management:**
- Conversation state stored temporarily
- Auto-expires after 30 minutes of inactivity
- No cookies or JWT (WhatsApp handles auth)

---

## Input Validation

### Message Processing

```typescript
// Sanitize user input
function sanitizeInput(text: string): string {
  return text
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML
    .substring(0, 1000); // Limit length
}

// Validate timezone
function validateTimezone(tz: string): boolean {
  const validPrefixes = [
    'UTC', 'America/', 'Europe/', 
    'Asia/', 'Pacific/', 'Africa/', 'Australia/'
  ];
  return validPrefixes.some(prefix => tz.startsWith(prefix));
}

// Validate reminder time
function validateReminderTime(date: Date): boolean {
  const now = new Date();
  const maxFuture = new Date();
  maxFuture.setFullYear(maxFuture.getFullYear() + 1);
  
  return date > now && date < maxFuture;
}
```

---

## Rate Limiting

### API Level

```typescript
import rateLimit from 'express-rate-limit';

// Global rate limit
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many requests',
  standardHeaders: true,
  legacyHeaders: false,
});

// Webhook specific (stricter)
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  keyGenerator: (req) => {
    // Rate limit by WhatsApp phone number if available
    return req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.from 
      || req.ip;
  },
});
```

### User Level

```sql
-- Track user activity
CREATE TABLE user_rate_limits (
  user_id UUID REFERENCES users(id),
  action VARCHAR(50),
  count INT DEFAULT 1,
  window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, action, window_start)
);

-- Function to check rate limit
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_user_id UUID,
  p_action VARCHAR,
  p_max_count INT,
  p_window_minutes INT
) RETURNS BOOLEAN AS $$
DECLARE
  v_count INT;
BEGIN
  SELECT COALESCE(SUM(count), 0) INTO v_count
  FROM user_rate_limits
  WHERE user_id = p_user_id
    AND action = p_action
    AND window_start > CURRENT_TIMESTAMP - (p_window_minutes || ' minutes')::INTERVAL;
    
  RETURN v_count < p_max_count;
END;
$$ LANGUAGE plpgsql;
```

---

## Data Privacy Compliance

### GDPR Compliance

**User Rights:**

1. **Right to Access**
```typescript
async function getUserData(userId: string) {
  const user = await UserModel.findById(userId);
  const reminders = await ReminderModel.findByUser(userId);
  
  return {
    user: {
      name: user.name,
      timezone: user.timezone,
      created_at: user.created_at,
    },
    reminders: reminders.map(r => ({
      task: r.task_text,
      time: r.reminder_time,
      status: r.status,
    })),
  };
}
```

2. **Right to Deletion**
```typescript
async function deleteUserData(userId: string) {
  // Soft delete (can restore within 30 days)
  await UserModel.softDelete(userId);
  
  // Cancel all pending reminders
  const reminders = await ReminderModel.findByUser(userId, 'pending');
  for (const reminder of reminders) {
    await reminderQueue.cancelReminder(reminder.id);
    await ReminderModel.softDelete(reminder.id);
  }
  
  // Schedule permanent deletion after 30 days
  // (Give users time to change their mind)
}
```

3. **Right to Portability**
```typescript
async function exportUserData(userId: string) {
  const data = await getUserData(userId);
  return JSON.stringify(data, null, 2);
}
```

### Privacy Policy

**Key Points to Include:**

1. **Data Collection**
   - What: Phone number, name, reminders
   - Why: To provide reminder service
   - How: Through WhatsApp messages

2. **Data Usage**
   - Send reminders at scheduled times
   - No marketing
   - No third-party sharing

3. **Data Storage**
   - Where: Cloud providers (Railway, Supabase)
   - How long: Active reminders + 90 days
   - Security: Encrypted, access-controlled

4. **User Rights**
   - Access your data: Send "export"
   - Delete your data: Send "delete my account"
   - Stop service: Send "stop"

5. **Contact**
   - Email for privacy questions
   - Response time: 48 hours

---

## Logging & Monitoring

### What to Log

**✅ DO Log:**
- API request counts
- Error messages (sanitized)
- System performance metrics
- Failed authentication attempts
- Reminder delivery status

**❌ DON'T Log:**
- User phone numbers (use hashed IDs)
- Message content
- Access tokens
- Passwords/secrets
- PII in plain text

### Example Logging

```typescript
// GOOD
logger.info('Reminder created', {
  userId: hashUserId(user.id),
  reminderTime: reminder.reminder_time,
  timezone: user.timezone,
});

// BAD
logger.info('Reminder created', {
  phoneNumber: user.phone_number, // PII
  task: reminder.task_text, // User content
  name: user.name, // PII
});
```

### Log Retention

- **Application logs**: 14 days
- **Error logs**: 30 days
- **Audit logs**: 90 days
- **No logs** contain message content in production

---

## Incident Response

### Data Breach Procedure

1. **Immediate Actions:**
   - Isolate affected systems
   - Revoke compromised credentials
   - Enable emergency read-only mode

2. **Assessment:**
   - Identify scope of breach
   - Which users affected?
   - What data exposed?

3. **Notification:**
   - Notify affected users within 72 hours
   - Report to authorities if required
   - Publish incident report

4. **Remediation:**
   - Patch vulnerabilities
   - Force password/token rotation
   - Review and update security policies

### Security Contacts

```
Security Email: security@yourdomain.com
Response Time: 24 hours
PGP Key: [Optional]
```

---

## Security Checklist

### Development

- [ ] Use environment variables for secrets
- [ ] Never commit `.env` file
- [ ] Input validation on all user data
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (sanitize output)
- [ ] Rate limiting on all endpoints
- [ ] Error messages don't leak info

### Deployment

- [ ] HTTPS/TLS enabled
- [ ] Webhook signature verification
- [ ] Database encryption at rest
- [ ] Redis password authentication
- [ ] Secrets rotation policy
- [ ] Regular dependency updates
- [ ] Security headers (Helmet.js)

### Operations

- [ ] Monitor logs for anomalies
- [ ] Regular security audits
- [ ] Backup database daily
- [ ] Test restore procedures
- [ ] Document incident response plan
- [ ] User privacy policy published
- [ ] GDPR compliance verified

---

## Regular Maintenance

### Weekly

- Review error logs
- Check failed reminder count
- Monitor API usage

### Monthly

- Update dependencies: `npm audit fix`
- Review user growth trends
- Check database size
- Test backup restore

### Quarterly

- Rotate access tokens
- Security audit
- Review privacy policy
- Load testing

---

## Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [GDPR Guidelines](https://gdpr.eu/)
- [Meta Security Best Practices](https://developers.facebook.com/docs/whatsapp/security/)
- [Node.js Security Checklist](https://blog.risingstack.com/node-js-security-checklist/)

---

**Remember:** Security is not a feature, it's a requirement. Privacy is not optional, it's fundamental.
