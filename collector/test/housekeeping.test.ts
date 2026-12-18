import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { purgeOldFiles } from '../src/housekeeping.ts';

test('purgeOldFiles deletes old files but spares the keep list', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'purge-'));
  try {
    const old = new Date(Date.now() - 48 * 3600_000);
    for (const f of ['logo.png', 'song.jpg', 'fresh.jpg', 'notes.txt']) writeFileSync(join(dir, f), 'x');
    for (const f of ['logo.png', 'song.jpg', 'notes.txt']) utimesSync(join(dir, f), old, old);
    const removed = await purgeOldFiles(dir, 24 * 3600_000, ['.jpg', '.png'], new Set(['logo.png']));
    assert.equal(removed, 1);
    assert.deepEqual(readdirSync(dir).sort(), ['fresh.jpg', 'logo.png', 'notes.txt']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
