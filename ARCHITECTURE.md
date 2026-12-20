# SyncDraft — Architecture Note

## Goal & Prioritization

Given a 4–6 hour timebox, I prioritized **depth and correctness on the core product loop** over shallow breadth:

1. **Coherent rich-text editing experience** (TipTap / ProseMirror instead of brittle `contentEditable` or `document.execCommand`).
2. **Clear, enforced sharing model** (`owner`, `editor`, `viewer`) verified both in UI state and on every Express endpoint.
3. **Practical, safe file handling** (both importing `.txt`/`.md`/`.docx` into editable documents and attaching supporting files to a document).
4. **Security & data integrity basics** (`bcryptjs`, JWT, `zod` validation, `sanitize-html`, Helmet, centralized error handling).
5. **Fast reviewer evaluation** (auto-seeded demo users, one-click login switcher, zero-DB test suite via `mongodb-memory-server`).

---

## System Architecture

```text
React 18 + Vite Client (TipTap Editor, AuthContext, Fetch API Wrapper)
        │
        │  REST / JSON + Multipart FormData (Bearer JWT)
        ▼
Express API Server (Helmet, CORS, Zod Validation, Multer, JWT Auth Middleware)
        │
        ├── Neon Postgres via `pg` (users, documents, document_collaborators, document_attachments)
        └── Local Disk Storage (server/uploads/) for Attachment Binaries
```

### Why React + Express + Neon Postgres?
- **Separation of concerns**: Clean `client/` and `server/` packages mirror real full-stack team repositories and deploy independently (Vercel + Render + Neon).
- **Relational integrity**: `document_collaborators` and `document_attachments` use foreign keys with `ON DELETE CASCADE`, guaranteeing clean permissions and attachment cleanup.
- **Fast iteration**: `pg` with auto-initialized SQL schema (`initSchema()`) and `node server.js` keep startup zero-friction against a fresh Neon database.

---

## Key Technical Decisions

### 1. TipTap (ProseMirror) + Sanitized HTML Persistence
- Raw `contentEditable` behaves inconsistently across browsers, especially for lists, headings, and undo/redo. TipTap provides a rock-solid ProseMirror schema with minimal boilerplate.
- Documents store **sanitized HTML** (`sanitize-html`) rather than raw untrusted HTML. Because `marked` (Markdown) and `mammoth` (`.docx`) also output HTML, a single persistence format serves creating, editing, importing, and rendering uniformly.
- Tradeoff: Storing HTML is less ideal for CRDT collaborative editing than ProseMirror JSON, but it is far simpler to inspect, sanitize, import into, and export from for a single-writer / turn-based MVP.

### 2. Centralized Authorization Helper (`server/src/utils/permissions.js`)
- Every document route flows through `loadAuthorizedDocument(docId, userId, allowedRoles)`.
- This guarantees that `viewer` cannot edit/delete/share, `editor` cannot delete or manage collaborators, and non-collaborators receive `403`.
- API responses compute `accessRole` and `isOwner` server-side so the frontend never guesses permissions.

### 3. Dual File Workflows
- **Import to Editable Document** uses `multer.memoryStorage()` so uploaded `.txt`, `.md`, and `.docx` files are parsed directly in memory and never clutter the filesystem.
- **Attachments** use `multer.diskStorage()` with UUID filenames (`Date.now()-<uuid><ext>`) and `path.basename()` checks on download/delete to prevent path traversal.
- Both enforce a 5 MB limit and strict extension allow-lists.

### 4. Testability & Zero-Friction Startup
- Express app creation (`src/app.js`) is decoupled from schema initialization and `app.listen` (`server.js`).
- `server/tests/api.test.js` runs directly with Node's native test runner (`node --test`), `supertest`, and `pg-mem`, verifying auth, CRUD, XSS sanitization, RBAC, and file imports without requiring a live Neon connection.

---

## Known Tradeoffs & Limitations
- **Concurrent edits**: Last-write-wins via debounced autosave; adding a `version` field for optimistic concurrency or Yjs/Socket.IO would be the next step for simultaneous editing.
- **Attachment storage**: Local disk works cleanly for local dev and single-instance demos, but production deployments on ephemeral containers should move attachments to S3-compatible object storage.
