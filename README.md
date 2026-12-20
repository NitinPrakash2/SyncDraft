# SyncDraft — Collaborative Document Editor (MERN)

SyncDraft is a lightweight collaborative document editor built with **React, Node.js, Express, and Neon Postgres** for the Ajaia LLC AI-Native Full Stack Developer Assignment.

It focuses on delivering a crisp, end-to-end product slice: rich-text editing, file import & attachments, role-based document sharing, secure persistence, and automated API authorization tests.

---

## Features

### 1. Document Creation & Rich-Text Editing
- Create, rename (inline in the editor), save, reopen, and delete documents.
- Powered by **TipTap (ProseMirror)** with:
  - Headings (`H1`, `H2`, `H3`) and normal paragraph text
  - **Bold**, *Italic*, <u>Underline</u>, ~~Strikethrough~~
  - Bulleted and numbered lists
  - Blockquotes, code blocks, horizontal rules
  - Undo / Redo
- Debounced **autosave** (~1s) with live status (`Saved`, `Saving...`, `Unsaved changes`, `Error saving`) + manual save button and `Ctrl+S` / `Cmd+S`.
- **Bonus**: Export any document to Markdown (`.md`) or print/save as PDF via browser print styles.

### 2. File Handling
- **Import as a new editable document** (from the Dashboard):
  - Supported formats: `.txt`, `.md`, `.docx` (max **5 MB**)
  - `.txt` is converted into escaped paragraphs; `.md` is parsed with `marked`; `.docx` is converted with `mammoth`.
  - All imported HTML is sanitized server-side with `sanitize-html` before saving.
- **Document Attachments** (inside the Editor side drawer):
  - Supported formats: `.pdf`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.txt`, `.md`, `.docx` (max **5 MB**)
  - Upload, download, and remove attachments per document.

### 3. Sharing & Role-Based Permissions
- Clear distinction between **All documents**, **Owned by me**, and **Shared with me** tabs.
- Color-coded permission badges: `Owner`, `Editor`, `Viewer`.
- Owners can share by email (or click quick-select teammate chips), change a collaborator's role (`editor` ↔ `viewer`), or revoke access.
- Server-enforced authorization on every endpoint:
  - **Owner**: Full read/write, rename, delete, share/manage collaborators, manage attachments.
  - **Editor**: Read, edit content, rename, upload/remove attachments.
  - **Viewer**: Read-only editor mode + download attachments (edit/delete/share return `403`).

### 4. Authentication & Seeded Demo Accounts
- JWT + `bcryptjs` authentication with sign-up and sign-in.
- Automatically seeds 3 demo accounts and 4 sample documents on first startup (`AUTO_SEED=true`):

| Name | Email | Password | Role Title |
| --- | --- | --- | --- |
| Aarav Sharma | `aarav@syncdraft.dev` | `Password123!` | Product Lead |
| Rohan Verma | `rohan@syncdraft.dev` | `Password123!` | Staff Engineer |
| Priya Nair | `priya@syncdraft.dev` | `Password123!` | Design Lead |

The login screen also includes **one-click demo login buttons** so reviewers can immediately switch between Aarav, Rohan, and Priya to test sharing workflows.

---

## Project Structure

```text
SyncDraft/
├── client/                  # React 18 + Vite + Tailwind CSS + TipTap
│   ├── src/
│   │   ├── components/      # Avatar, RoleBadge, Toast, EditorToolbar, ShareModal, AttachmentsDrawer
│   │   ├── context/         # AuthContext (JWT session handling)
│   │   ├── pages/           # AuthPage, DashboardPage, EditorPage
│   │   ├── api.js           # Fetch wrapper for all API routes
│   │   └── index.css        # Tailwind + TipTap ProseMirror typography styles
│   ├── .env.example
│   ├── vercel.json          # SPA rewrite config for Vercel
│   └── vite.config.js       # Dev proxy /api -> http://localhost:5000
├── server/                  # Node.js + Express + Neon Postgres (pg)
│   ├── server.js            # Entrypoint (`node server.js`)
│   ├── src/
│   │   ├── db.js            # Neon Postgres pool & auto-schema initialization
│   │   ├── db/queries.js    # SQL hydration helpers
│   │   ├── middleware/      # JWT auth & centralized error handler
│   │   ├── routes/          # /api/auth & /api/documents
│   │   ├── utils/           # HTML sanitizer & file parser
│   │   ├── app.js           # Express app factory
│   │   ├── config.js        # Env configuration
│   │   └── seed.js          # Idempotent demo data seeder
│   ├── tests/
│   │   └── api.test.js      # Integration tests (node:test + supertest + pg-mem)
│   └── .env.example
├── ARCHITECTURE.md
├── AI_WORKFLOW.md
├── SUBMISSION.md
└── package.json             # Root convenience scripts
```

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js** 18+ (tested with v24.14.0)
- **npm** 9+
- **Neon Postgres** (or any PostgreSQL database) — schema tables auto-create on server startup!

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy the example env files:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
In `server/.env`:
- Set `DATABASE_URL` to your **Neon Postgres** connection string (from the Neon dashboard). Tables (`users`, `documents`, `document_collaborators`, `document_attachments`) are created automatically on first startup.
- Set a strong `JWT_SECRET` for production.

### 3. Run the Backend & Frontend
Open two terminals from the project root:

**Terminal 1 — API server (`http://localhost:5000`):**
```bash
cd server
node server.js
```
(Or use `npm run dev:server` from the root for auto-reload.)

**Terminal 2 — React client (`http://localhost:5173`):**
```bash
npm run dev:client
```

Vite proxies `/api` requests to `http://localhost:5000`, so everything works out of the box.

### 4. Run Automated Tests
Runs with `pg-mem` (in-memory Postgres) — no external database required:
```bash
npm test
```

### 5. Build Frontend for Production
```bash
npm run build
```

---

## API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/auth/demo-users` | Public | List seeded demo accounts |
| `POST` | `/api/auth/register` | Public | Register a new user |
| `POST` | `/api/auth/login` | Public | Sign in and receive JWT |
| `GET` | `/api/auth/me` | Auth | Get current authenticated user |
| `GET` | `/api/auth/users` | Auth | List other users for sharing suggestions |
| `GET` | `/api/documents?filter=all\|owned\|shared&q=` | Auth | List accessible documents |
| `POST` | `/api/documents` | Auth | Create a blank document |
| `POST` | `/api/documents/import` | Auth | Import `.txt`, `.md`, or `.docx` as a new doc |
| `GET` | `/api/documents/:id` | Owner/Editor/Viewer | Fetch document |
| `PUT` | `/api/documents/:id` | Owner/Editor | Update title and/or sanitized HTML content |
| `DELETE` | `/api/documents/:id` | Owner | Delete document and its attachments |
| `POST` | `/api/documents/:id/share` | Owner | Add collaborator (`editor` or `viewer`) |
| `PATCH` | `/api/documents/:id/share/:userId` | Owner | Update collaborator role |
| `DELETE` | `/api/documents/:id/share/:userId` | Owner | Revoke collaborator access |
| `POST` | `/api/documents/:id/attachments` | Owner/Editor | Upload attachment (max 5 MB) |
| `GET` | `/api/documents/:id/attachments/:attId` | Owner/Editor/Viewer | Download attachment |
| `DELETE` | `/api/documents/:id/attachments/:attId` | Owner/Editor | Delete attachment |

---

## Deployment Guide

A clean free-tier deployment uses **Neon Postgres** + **Render** (API) + **Vercel** (Frontend):

1. **Neon Postgres**: Create a free project on [neon.tech](https://neon.tech) and copy the `DATABASE_URL` connection string.
2. **Backend (Render)**:
   - New Web Service pointing to this repo, Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `node server.js`
   - Env vars: `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL=<your-vercel-url>`, `AUTO_SEED=true`
3. **Frontend (Vercel)**:
   - Import repo, Root Directory: `client`, Framework Preset: `Vite`
   - Env var: `VITE_API_URL=https://<your-render-service>.onrender.com/api`
   - `client/vercel.json` is already included for SPA client-side routing.

---

## Status: What's Working, What's Incomplete, What's Next

### Working End-to-End
- JWT auth (register, login, logout) + seeded demo accounts with one-click switching
- Full document CRUD with TipTap rich-text formatting, debounced autosave, and manual save
- `.txt`, `.md`, `.docx` file import into editable documents + XSS sanitization
- Per-document file attachments (upload, download, delete)
- Owner / Editor / Viewer sharing model with server-side RBAC enforcement
- Search + All / Owned / Shared filtering
- Markdown export & print-to-PDF styling
- Automated API integration tests covering auth, CRUD, XSS sanitization, RBAC, and file import

### Intentionally Deprioritized (Out of Scope for Timebox)
- Real-time simultaneous cursor/CRDT editing (Socket.IO / Yjs) — avoided adding distributed sync complexity within a 4–6 hour build.
- Inline comments / suggestion mode.
- Object storage (S3/Cloudinary) for attachments — local disk storage in `server/uploads/` is used for simplicity (note: ephemeral filesystems on free Render tiers reset uploads on redeploy).

### What I Would Build Next (With Another 2–4 Hours)
1. **Document Version History**: Store periodic snapshots on save so users can preview and restore earlier revisions.
2. **Real-Time Presence & Collaboration**: Add Socket.IO presence indicators ("Bob is viewing/editing") and optimistic locking using document version numbers to prevent silent overwrites.
3. **Cloud Attachment Storage**: Swap local Multer disk storage for S3-compatible storage (e.g., Cloudflare R2 / Supabase Storage) so attachments persist across stateless server restarts.
4. **Frontend E2E Test**: Add a Playwright smoke test covering demo login, editing, autosave, and sharing.
