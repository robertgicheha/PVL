// The MySQL-to-SQLite layer used on Render. Skipped before Node 24, which has no built-in SQLite.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const skip = Number(process.versions.node.split('.')[0]) < 24 && 'needs Node 24';

test('SQLite runs the MySQL queries the API writes', { skip }, async () => {
  const { openSqlite } = await import('../src/sqlite.js');
  const folder = mkdtempSync(path.join(tmpdir(), 'pawil-sqlite-'));
  const db = openSqlite(path.join(folder, 'test.sqlite'));
  try {
    db.applySchema(readFileSync(new URL('../src/schema.sql', import.meta.url), 'utf8'));
    const added = db.run('INSERT INTO ?? SET ?', ['contacts', { name: 'Ann 100%', email: 'Ann@Example.test', token: 'a'.repeat(32), tags: JSON.stringify(['lead']) }]);
    assert.equal(added.insertId, 1);

    // several LIKEs followed by further placeholders
    const found = db.run('SELECT * FROM contacts c WHERE (c.name LIKE ? OR c.email LIKE ?) AND c.id > ? LIMIT 50 OFFSET ?', ['%ann%', '%ann%', 0, 0]);
    assert.equal(found.length, 1);
    assert.deepEqual(found[0].tags, ['lead']);
    assert.ok(found[0].created_at instanceof Date);
    // an escaped percent sign is a literal one, as in MySQL
    assert.equal(db.run('SELECT id FROM contacts WHERE name LIKE ?', ['%100\\%%']).length, 1);

    // email addresses compare without regard to case, and a duplicate reports MySQL's code
    assert.throws(() => db.run('INSERT INTO ?? SET ?', ['contacts', { email: 'ann@example.test', token: 'b'.repeat(32) }]), { code: 'ER_DUP_ENTRY' });

    db.run('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = ?', ['a', '1', '1']);
    db.run('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = ?', ['a', '2', '2']);
    assert.equal(db.run('SELECT v FROM settings WHERE k = ?', ['a'])[0].v, 2);

    assert.equal(db.run('SELECT COUNT(*) AS n FROM contacts WHERE created_at > UTC_TIMESTAMP() - INTERVAL ? DAY', [1])[0].n, 1);
  } finally {
    db.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
