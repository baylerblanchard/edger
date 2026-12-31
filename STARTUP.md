# Startup Instructions

## Prerequisites
- Node.js 20+ (Frontend)
- Ruby 3.4+ & Bundler (Backend)
- SQLite3 is used automatically in local development (PostgreSQL is used in Docker / production)

## Quick Start (One Command — Windows, macOS & Linux)

1. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
2. Prepare the local database (first time only):
   ```bash
   cd backend
   bundle install
   ruby bin/rails db:prepare
   cd ..
   ```
3. Start both Rails (port 3001) and Next.js (port 3000) together:
   ```bash
   npm run dev:all
   ```

## Manual Two-Terminal Startup

### 1. Backend (Rails — port 3001)
```bash
cd backend
ruby bin/rails s -p 3001
```

### 2. Frontend (Next.js — port 3000)
```bash
npm run dev
```

## Docker Compose (Production Stack with PostgreSQL)
```bash
docker compose up --build
```

## Default Seed Accounts (`password` for all)
- Homeowner: `homeowner@test.com`
- Provider: `provider@test.com`
- Admin: `admin@test.com`

## Access
- Application: http://localhost:3000
- API: http://localhost:3001
