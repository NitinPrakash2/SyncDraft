import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { newDb } from 'pg-mem';
import { createApp } from '../src/app.js';
import { initSchema, setPool, query, closePool } from '../src/db.js';

let app;

before(async () => {
  process.env.NODE_ENV = 'test';
  const mem = newDb({ autoCreateForeignKeyIndices: true });
  const pgAdapter = mem.adapters.createPg();
  const pool = new pgAdapter.Pool();
  setPool(pool);
  await initSchema();
  app = createApp();
});

after(async () => {
  await closePool();
});

beforeEach(async () => {
  await query(`DELETE FROM document_attachments`);
  await query(`DELETE FROM document_collaborators`);
  await query(`DELETE FROM documents`);
  await query(`DELETE FROM users`);
});

async function registerUser(name, email, password = 'Password123!') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password });
  assert.equal(res.status, 201);
  return { token: res.body.token, user: res.body.user };
}

describe('SyncDraft API (Postgres)', () => {
  it('health endpoint returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('registers, logs in, and rejects invalid credentials', async () => {
    const created = await registerUser('Alice Chen', 'alice@example.com');
    assert.equal(created.user.email, 'alice@example.com');

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong-password' });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'Password123!' });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.token);
  });

  it('creates, updates (with XSS sanitization), lists, and deletes a document', async () => {
    const alice = await registerUser('Alice Chen', 'alice@example.com');

    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        title: 'Product Spec',
        content: '<h1>Hello</h1><script>alert("xss")</script><p>World</p>',
      });

    assert.equal(createRes.status, 201);
    const docId = createRes.body.document.id;
    assert.equal(createRes.body.document.title, 'Product Spec');
    assert.equal(createRes.body.document.accessRole, 'owner');
    assert.ok(!createRes.body.document.content.includes('<script>'));
    assert.ok(createRes.body.document.content.includes('<h1>Hello</h1>'));

    const updateRes = await request(app)
      .put(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ title: 'Product Spec v2', content: '<p>Updated <strong>content</strong></p>' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.document.title, 'Product Spec v2');
    assert.equal(updateRes.body.document.wordCount, 2);

    const listRes = await request(app)
      .get('/api/documents?filter=owned')
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.documents.length, 1);

    const delRes = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(delRes.status, 200);
  });

  it('enforces sharing permissions for owner, editor, viewer, and outsiders', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');
    const clara = await registerUser('Clara', 'clara@example.com');

    const createRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ title: 'Shared Roadmap', content: '<p>Initial plan</p>' });
    const docId = createRes.body.document.id;

    // Outsider cannot read
    const outsiderRead = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${clara.token}`);
    assert.equal(outsiderRead.status, 403);

    // Owner shares with Bob as viewer
    const shareRes = await request(app)
      .post(`/api/documents/${docId}/share`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ email: 'bob@example.com', role: 'viewer' });
    assert.equal(shareRes.status, 200);
    assert.equal(shareRes.body.document.collaborators.length, 1);

    // Bob sees it under shared filter
    const bobSharedList = await request(app)
      .get('/api/documents?filter=shared')
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobSharedList.status, 200);
    assert.equal(bobSharedList.body.documents.length, 1);
    assert.equal(bobSharedList.body.documents[0].accessRole, 'viewer');

    // Viewer cannot edit
    const viewerEdit = await request(app)
      .put(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ content: '<p>Attempted edit</p>' });
    assert.equal(viewerEdit.status, 403);

    // Owner upgrades Bob to editor
    const upgradeRes = await request(app)
      .patch(`/api/documents/${docId}/share/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ role: 'editor' });
    assert.equal(upgradeRes.status, 200);

    // Editor can edit, but cannot delete
    const editorEdit = await request(app)
      .put(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ content: '<p>Legit edit</p>' });
    assert.equal(editorEdit.status, 200);

    const editorDelete = await request(app)
      .delete(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(editorDelete.status, 403);

    // Owner revokes Bob
    const revokeRes = await request(app)
      .delete(`/api/documents/${docId}/share/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(revokeRes.status, 200);

    const revokedRead = await request(app)
      .get(`/api/documents/${docId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(revokedRead.status, 403);
  });

  it('imports .md and .txt files into editable documents and rejects unsupported types', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');

    const mdImport = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${alice.token}`)
      .attach('file', Buffer.from('# Meeting Notes\n\n- Action item 1\n- Action item 2'), 'meeting-notes.md');
    assert.equal(mdImport.status, 201);
    assert.equal(mdImport.body.document.title, 'meeting notes');
    assert.ok(mdImport.body.document.content.includes('<h1>Meeting Notes</h1>'));
    assert.ok(mdImport.body.document.content.includes('<li>Action item 1</li>'));

    const txtImport = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${alice.token}`)
      .attach('file', Buffer.from('Hello plain text\n\nSecond paragraph.'), 'draft.txt');
    assert.equal(txtImport.status, 201);
    assert.ok(txtImport.body.document.content.includes('<p>Hello plain text</p>'));

    const badImport = await request(app)
      .post('/api/documents/import')
      .set('Authorization', `Bearer ${alice.token}`)
      .attach('file', Buffer.from('binary'), 'malware.exe');
    assert.equal(badImport.status, 400);
    assert.ok(badImport.body.error.includes('Unsupported file type'));
  });
});
