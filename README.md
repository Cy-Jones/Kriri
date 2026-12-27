<p align="center">
    <img src="https://kriri.app/apple-touch-icon.png" alt="Kriri logo" width="120" height="120">
</p>

# Kriri

<div align="center">
  <h3>A premium, intelligent workspace for managing projects, tasks, and teams.</h3>
  <p>Engineered for speed, precision, and collaboration.</p>
</div>

---

## Overview

Kriri is a high-performance project management platform built to streamline team workflows. Combining a powerful relational database with real-time updates and an intuitive frontend, Kriri brings clarity to complex operations. From Kanban boards to dynamic list views, your data is always exactly where you need it.

## Technology Stack

Kriri is built using modern, reliable technologies carefully chosen to deliver a seamless user experience.

- **Frontend:** React.js, Tailwind CSS, HTML5, CSS3
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL (Relational schema with strong foreign keys)
- **Authentication:** Clerk (with Webhook-based JIT Provisioning)
- **State Management:** React hooks and context
- **Routing:** React Router DOM

## Architecture & Logic

Kriri's architecture is designed around **Workspaces**, **Projects**, and **Tasks**. 

1. **Authentication & Identity**: User authentication is handled securely via Clerk. Clerk webhooks seamlessly sync user data and organization memberships into the local PostgreSQL database using Just-In-Time (JIT) provisioning.
2. **Workspaces (Organizations)**: Every project and task belongs to a Workspace. Workspaces mirror Clerk Organizations. Users have specific roles (Owner, Admin, Member, etc.) that enforce strict Access Control Logic across the application.
3. **Projects**: Projects are scoped to a Workspace and contain specific Tasks. Project metadata (status, priority, target dates) is updated in real-time.
4. **Tasks (Issues)**: The core operational unit. Tasks are strongly linked to both a Project and a Workspace, ensuring data integrity.
5. **Real-time Synchronization**: (Planned) The platform will leverage WebSockets to guarantee instantaneous state synchronization across all connected clients.

## Features

- **Multi-tenant Workspaces:** Create organizations, invite team members, and assign roles effortlessly.
- **Multiple Views:** Visualize your projects via Kanban boards, dynamic Lists, or Timelines.
- **Rich Task Management:** Assign priorities, due dates, statuses, and assignees.
- **Dark Mode First:** Designed with a sleek, premium dark-mode aesthetic.
- **Drag-and-Drop:** Intuitive interfaces for re-ordering and updating task/project statuses.

## Local Development

### Prerequisites
- Node.js (v18+)
- PostgreSQL (v14+)
- Clerk Account

### Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Cy-Jones/Kriri.git
   cd Kriri
   ```

2. **Database Setup:**
   Ensure PostgreSQL is running, then run the seed-free schema first, followed by all migrations in order:
   ```bash
   psql "$DATABASE_URL" -f backend/database/schema.sql
   psql "$DATABASE_URL" -f backend/migrations/001_align_projects_and_tasks.sql
   node backend/migrations/002_add_project_identifier.js
   psql "$DATABASE_URL" -f backend/migrations/003_ai_intelligence_engine.sql
   psql "$DATABASE_URL" -f backend/migrations/004_add_user_username.sql
   psql "$DATABASE_URL" -f backend/migrations/005_add_custom_api_key_to_ai_model_configs.sql
   psql "$DATABASE_URL" -f backend/migrations/006_workspace_general_settings.sql
   psql "$DATABASE_URL" -f backend/migrations/007_task_dependencies_and_subtasks.sql
   psql "$DATABASE_URL" -f backend/migrations/008_performance_indexes.sql
   psql "$DATABASE_URL" -f backend/migrations/009_add_user_last_seen_at.sql
   psql "$DATABASE_URL" -f backend/migrations/010_processed_webhooks.sql
   psql "$DATABASE_URL" -f backend/migrations/011_add_project_icon_color.sql
   psql "$DATABASE_URL" -f backend/migrations/012_widen_ai_custom_api_key.sql
   psql "$DATABASE_URL" -f backend/migrations/013_add_project_resources.sql
   psql "$DATABASE_URL" -f backend/migrations/014_add_project_updates.sql
   ```
   > **Note on seed data:** `backend/database/seed.local.sql` and the seed scripts referenced by `db:seed*` / `db:cleanup` / `db:clear` in `package.json` are **local-only** (gitignored, not in the repository) and must **never** be run against production.

3. **Backend Configuration:**
   Navigate to the `backend` directory, install dependencies, and configure environment variables.
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Update .env with your PostgreSQL credentials and Clerk keys
   npm run dev
   ```

4. **Frontend Configuration:**
   Navigate to the `frontend` directory, install dependencies, and configure environment variables.
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   # Update .env with your Clerk Publishable Key and backend URL
   npm run dev
   ```

5. **Running Both Backend & Frontend at Once:**
   You can run both services simultaneously from the root directory with a single command:
   ```bash
   npm run dev
   ```
   *Uses `concurrently` to stream backend (cyan) and frontend (magenta) logs together with auto-termination if either fails.*

   Alternatively, you can run them individually:
   - Backend only: `npm run dev:backend` (or `cd backend && npm run dev`)
   - Frontend only: `npm run dev:frontend` (or `cd frontend && npm run dev`)

6. **Clerk Webhooks:**
   To enable JIT provisioning, configure Clerk Webhooks to point to `http://<your-domain>/api/webhooks/clerk` and subscribe to:
   - `user.created`, `user.updated`, `user.deleted`
   - `organizationMembership.updated`

## Production Deployment

Kriri deploys with a subdomain split:

- **Frontend (`https://app.kriri.app` & `https://kriri.app`)** — Cloudflare Pages
- **Backend API & Socket.io (`https://api.kriri.app`)** — Render (persistent Node process)
- **Database** — Neon Postgres (`DATABASE_URL` with `?sslmode=require`)
- **File Storage (`https://assets.kriri.app`)** — Cloudflare R2 (S3-compatible, used for workspace logos)
- **Auth** — Clerk production instance

### Environment Variable Placement

- **Cloudflare Pages (build-time `VITE_*` vars):**
  - `VITE_API_URL=https://api.kriri.app/api`
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`
- **Render (backend runtime vars):**
  - `NODE_ENV=production`, `PORT`
  - `FRONTEND_URLS=https://app.kriri.app,https://kriri.app`
  - `DATABASE_URL` (with `?sslmode=require`), `DB_POOL_MAX`, optional `PGSSL=true`
  - `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
  - `AI_KEY_ENCRYPTION_KEY` (32-byte base64 or 64-char hex — **required** for BYOK encryption; do **not** set `OPENROUTER_API_KEY` in production)
  - `OPENROUTER_BASE_URL`, `OPENROUTER_DAILY_LIMIT`, `AI_USER_MAX_PER_MINUTE`, `AI_MAX_CONCURRENCY`, `AI_EXEMPT_EMAILS`
  - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL=https://assets.kriri.app`

## Documentation

- [Academic Project Progress Report & Weekly Logbook](PROJECT_PROGRESS_REPORT.md)
- [PostHog AI Observability Setup Report](docs/reports/POSTHOG_AI_OBSERVABILITY.md)
- [Docs Index](docs/README.md)

---

<div align="center">
  <p>Built with ❤️ by Cy-Jones</p>
</div>
