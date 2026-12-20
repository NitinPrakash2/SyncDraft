# AI-Native Workflow Note

This note summarizes how I used AI tooling during the SyncDraft assignment, where it accelerated delivery, where I intervened or changed generated output, and how I verified correctness.

## AI Tools Used
- **Antigravity (Gemini)**: Used inside the IDE workspace for rapid scaffolding, implementing boilerplate CRUD routes and React UI components, writing the initial integration test suite, and drafting structured documentation.

## Where AI Materially Sped Up the Work
1. **Boilerplate & Project Scaffolding**: Setting up matching `client/` (Vite, Tailwind, TipTap, React Router) and `server/` (Express, Neon Postgres `pg`, ESM modules, Multer, Zod) structures quickly without wasting time on config wiring.
2. **File Conversion Pipeline**: Wiring `mammoth` (`.docx`), `marked` (`.md`), and plain-text escaping into a single `parseImportedFile()` helper with consistent HTML output.
3. **UI Polish**: Building consistent Tailwind layouts for the dashboard cards, TipTap toolbar buttons, share modal, and attachments drawer so the app feels coherent rather than bare-bones.
4. **Test Harness Setup**: Generating comprehensive `supertest` + `pg-mem` test cases covering every RBAC edge case (owner, editor, viewer, outsider, revoked collaborator).

## What I Reviewed, Changed, or Rejected
- **Kept Scope Deliberately Tight**: Avoided over-engineering real-time WebSocket/CRDT sync (e.g., Yjs) or complex multi-tenant workspaces, which would introduce fragile edge cases in a 4–6 hour window.
- **Enforced Security Boundaries Explicitly**: Made sure all HTML—whether typed in TipTap or converted from `.md`/`.docx`—passes through `sanitize-html` server-side before saving, and added `path.basename()` protection when serving/deleting attachment files from disk.
- **Decoupled `app.js` from `server.js`**: Kept Express app construction separate from DB initialization and `app.listen()` so automated tests run cleanly without port conflicts.
- **Prevented Accidental Silent Errors**: Added clear user-facing validation errors for unsupported file types, oversized files (>5 MB), missing collaborator emails, and read-only viewer states.

## How I Verified Correctness, UX Quality, and Reliability
1. **Automated API Integration Tests** (`npm test`): Verified health check, auth & invalid credentials, document CRUD, XSS `<script>` stripping, owner/editor/viewer/outsider authorization boundaries, role upgrades/revocations, `.md`/`.txt` imports, and unsupported file rejection.
2. **Production Build Verification** (`npm run build`): Verified the Vite + React + Tailwind bundle compiles cleanly with zero errors.
3. **Manual Flow Review**: Checked the end-to-end UX across the seeded demo accounts (`aarav@syncdraft.dev`, `rohan@syncdraft.dev`, `priya@syncdraft.dev`) — creating/editing docs, autosave status transitions, importing files, sharing with role changes, and read-only viewer enforcement.
