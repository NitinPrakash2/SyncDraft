import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { initSchema, query, closePool } from './db.js';
import { countWordsFromHtml } from './utils/sanitize.js';

export const DEMO_PASSWORD = 'Password123!';

export async function seedDatabase({ force = false } = {}) {
  const existingUsers = await query(`SELECT COUNT(*)::int AS count FROM users`);
  if (existingUsers.rows[0].count > 0 && !force) {
    return { seeded: false, reason: 'Database already contains users.' };
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const demoUsers = [
    {
      name: 'Aarav Sharma',
      email: 'aarav@syncdraft.dev',
      roleTitle: 'Product Lead',
      avatarColor: '#4F46E5',
    },
    {
      name: 'Rohan Verma',
      email: 'rohan@syncdraft.dev',
      roleTitle: 'Staff Engineer',
      avatarColor: '#0D9488',
    },
    {
      name: 'Priya Nair',
      email: 'priya@syncdraft.dev',
      roleTitle: 'Design Lead',
      avatarColor: '#DB2777',
    },
  ];

  const userIds = [];
  for (const data of demoUsers) {
    const existing = await query(`SELECT id FROM users WHERE email = $1`, [data.email]);
    if (existing.rows.length) {
      userIds.push(existing.rows[0].id);
    } else {
      const id = crypto.randomUUID();
      await query(
        `INSERT INTO users (id, name, email, password_hash, role_title, avatar_color, is_demo)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
        [id, data.name, data.email, passwordHash, data.roleTitle, data.avatarColor]
      );
      userIds.push(id);
    }
  }

  const [aliceId, bobId, claraId] = userIds;
  const docCountRes = await query(`SELECT COUNT(*)::int AS count FROM documents`);

  if (docCountRes.rows[0].count === 0 || force) {
    const sampleDocs = [
      {
        title: 'Q1 Product Launch Brief',
        ownerId: aliceId,
        collaborators: [
          { userId: bobId, role: 'editor' },
          { userId: claraId, role: 'viewer' },
        ],
        content: `<h1>Q1 Product Launch Brief</h1>
<p>This document aligns product, engineering, and design ahead of the <strong>SyncDraft Beta</strong> milestone.</p>
<h2>Core Goals</h2>
<ul>
  <li>Deliver a fast, distraction-free rich-text editing experience in the browser</li>
  <li>Support importing existing drafts from <code>.txt</code>, <code>.md</code>, and <code>.docx</code> files</li>
  <li>Enable clear owner vs. collaborator sharing with <strong>Editor</strong> and <strong>Viewer</strong> roles</li>
</ul>
<h2>Launch Checklist</h2>
<ol>
  <li>Finalize onboarding flow and demo workspace templates</li>
  <li>Verify file import sanitization and attachment downloads</li>
  <li>Run end-to-end API authorization test suite</li>
</ol>
<blockquote><p><em>"A focused, well-reasoned product slice beats an overextended build every time."</em></p></blockquote>`,
      },
      {
        title: 'API Design & Permissions Spec',
        ownerId: bobId,
        collaborators: [{ userId: aliceId, role: 'editor' }],
        content: `<h1>API Design &amp; Permissions Spec</h1>
<p>Every document request is authenticated with a signed JWT and authorized against the document's <code>owner_id</code> and <code>document_collaborators</code> table in Neon Postgres.</p>
<h2>Role Matrix</h2>
<ul>
  <li><strong>Owner:</strong> Full read/write, rename, delete, share, change roles, revoke access, manage attachments</li>
  <li><strong>Editor:</strong> Read, edit content, rename, upload/remove attachments</li>
  <li><strong>Viewer:</strong> Read-only access and attachment downloads</li>
</ul>
<h2>Safety Measures</h2>
<p>All incoming rich-text HTML is passed through <code>sanitize-html</code> before persistence to mitigate XSS risks. File imports enforce both extension allow-lists and a <strong>5 MB</strong> size ceiling.</p>`,
      },
      {
        title: 'Design System & Typography Notes',
        ownerId: claraId,
        collaborators: [{ userId: aliceId, role: 'viewer' }],
        content: `<h1>Design System &amp; Typography Notes</h1>
<p>Our goal for SyncDraft is calm clarity: crisp borders, generous whitespace, and a paper-like editing surface.</p>
<h2>Hierarchy</h2>
<ul>
  <li><strong>UI Font:</strong> Inter / system sans-serif for crisp controls</li>
  <li><strong>Editor Surface:</strong> Centered 768px reading measure for comfortable scanning</li>
  <li><strong>Status Signals:</strong> Subtle color-coded badges distinguish <u>Owned</u>, <u>Editor</u>, and <u>Viewer</u> access</li>
</ul>`,
      },
      {
        title: 'Weekly Team Standup Template',
        ownerId: aliceId,
        collaborators: [],
        content: `<h1>Weekly Team Standup</h1>
<h2>Completed This Week</h2>
<ul>
  <li>Shipped initial document CRUD and rich-text formatting toolbar</li>
</ul>
<h2>In Progress</h2>
<ul>
  <li>Polishing empty states, error toasts, and mobile responsiveness</li>
</ul>
<h2>Blockers &amp; Decisions</h2>
<p>None right now. Share this doc with your squad before Monday's sync.</p>`,
      },
    ];

    for (const item of sampleDocs) {
      const docId = crypto.randomUUID();
      await query(
        `INSERT INTO documents (id, title, content, owner_id, word_count, last_edited_by)
         VALUES ($1, $2, $3, $4, $5, $4)`,
        [docId, item.title, item.content, item.ownerId, countWordsFromHtml(item.content)]
      );

      for (const collab of item.collaborators) {
        await query(
          `INSERT INTO document_collaborators (document_id, user_id, role)
           VALUES ($1, $2, $3)
           ON CONFLICT (document_id, user_id) DO NOTHING`,
          [docId, collab.userId, collab.role]
        );
      }
    }
  }

  return { seeded: true, users: userIds.length };
}

const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('src/seed.js');

if (isDirectRun) {
  (async () => {
    await initSchema();
    const result = await seedDatabase({ force: true });
    console.log('Seed complete:', result);
    await closePool();
    process.exit(0);
  })().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
