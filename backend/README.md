# YerooMind Backend

Express + TypeScript + PostgreSQL + Knex.js + Socket.io backend for YerooMind.
Read [../BACKEND_GUIDE.md](../BACKEND_GUIDE.md) for full requirements, database design, atomic SQL queries, and API contracts.

---

## 1. First-Time Setup

```bash
cd backend

# 1. Copy environment variables
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Start PostgreSQL 15 in Docker (or use your local Postgres and update DATABASE_URL in .env)
docker compose up -d
```

---

## 2. Database Commands (Knex.js)

```bash
# Create a new migration file
npm run migrate:make create_core_tables

# Apply all pending migrations
npm run migrate:latest

# Check migration status
npm run migrate:status

# Rollback the last batch of migrations
npm run migrate:rollback

# Create a new seed file
npm run seed:make 01_initial_data

# Run all seed files
npm run seed:run
```

---

## 3. Run & Build Commands

```bash
# Start development server with hot-reload (http://localhost:5000)
npm run dev

# Type-check TypeScript
npm run typecheck

# Compile to dist/
npm run build

# Run compiled production build
npm start
```

### Verify Server & Database Connection
Once `npm run dev` is running, open or curl:
```bash
curl http://localhost:5000/api/health
```
Expected response when PostgreSQL is connected:
```json
{ "status": "ok", "database": "connected", "timestamp": "..." }
```
