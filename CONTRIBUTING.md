# Contributing to WhatsApp To-Do Bot

Thank you for your interest in contributing! 🎉

## Code of Conduct

- Be respectful and inclusive
- Focus on constructive feedback
- Privacy and security are top priorities

## How to Contribute

### Reporting Bugs

1. Check existing issues first
2. Use the bug report template
3. Include:
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment (Node version, OS)
   - Logs (redact sensitive info!)

### Suggesting Features

1. Open an issue with `[Feature Request]` prefix
2. Explain the use case
3. Consider privacy implications
4. Be open to feedback

### Pull Requests

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Make your changes**
   - Follow existing code style
   - Add tests for new features
   - Update documentation

4. **Test thoroughly**
   ```bash
   npm test
   npm run lint
   npm run build
   ```

5. **Commit with clear messages**
   ```bash
   git commit -m "Add: Feature description"
   # or
   git commit -m "Fix: Bug description"
   ```

6. **Push and create PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## Development Guidelines

### Code Style

- Use TypeScript strictly
- Follow ESLint rules
- Use Prettier for formatting
- Write meaningful variable names

### Privacy & Security

**NEVER commit:**
- `.env` files
- API keys or tokens
- User data
- Sensitive logs

**ALWAYS:**
- Validate user input
- Use parameterized queries
- Log errors, not user data
- Consider GDPR implications

### Testing

- Write tests for new features
- Maintain >80% coverage
- Test edge cases
- Mock external APIs

### Documentation

- Update README if needed
- Add JSDoc comments
- Update API docs
- Include examples

## Project Structure

```
src/
├── app.ts              # Express app setup
├── index.ts            # Entry point
├── config/             # Configuration
├── controllers/        # Request handlers
├── models/             # Database models
├── services/           # Business logic
├── workers/            # Background jobs
├── queue/              # Job queue
├── utils/              # Helpers
└── database/           # DB setup & migrations
```

## Testing Locally

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your values

# Run database
npm run db:migrate

# Start dev server
npm run dev

# Start worker (new terminal)
npm run worker

# Run tests
npm test
```

## Pull Request Checklist

- [ ] Code follows project style
- [ ] Tests added and passing
- [ ] Documentation updated
- [ ] No sensitive data in commits
- [ ] Commit messages are clear
- [ ] PR description explains changes
- [ ] No breaking changes (or noted)
- [ ] Tested locally

## Review Process

1. Automated checks run (tests, lint)
2. Maintainer reviews code
3. Feedback or approval
4. Merge when approved

## Questions?

- Open a discussion
- Ask in issues
- Check existing documentation

## License

By contributing, you agree to license your work under the MIT License.

---

**Thank you for making WhatsApp To-Do Bot better! 🙏**
