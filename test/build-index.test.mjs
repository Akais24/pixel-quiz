import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildIndex } from '../scripts/build-index.mjs';

function makeTree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pq-'));
  const animals = path.join(root, '동물'.normalize('NFD'));
  fs.mkdirSync(path.join(animals, 'sub'), { recursive: true });
  for (const f of ['고양이,냥이.jpg', '기린.png'.normalize('NFD'), '.DS_Store', 'notes.txt', '#bad.jpg', 'sub/x.jpg']) {
    fs.writeFileSync(path.join(animals, f), '');
  }
  fs.mkdirSync(path.join(root, '빈폴더'));
  fs.mkdirSync(path.join(root, '가구'));
  fs.writeFileSync(path.join(root, '가구', '의자.jpg'), '');
  return root;
}

test('buildIndex turns topic folders into an index', () => {
  const { index, warnings } = buildIndex(makeTree());

  assert.deepEqual(index.topics.map((t) => t.name), ['가구', '동물']);
  const animals = index.topics[1];
  assert.equal(animals.dir, '동물'.normalize('NFD'));
  assert.deepEqual(animals.images, [
    { file: '고양이,냥이.jpg', answers: ['고양이', '냥이'] },
    { file: '기린.png'.normalize('NFD'), answers: ['기린'] },
  ]);
  assert.equal(animals.images[1].answers[0], '기린'.normalize('NFC'));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /#bad\.jpg/);
});
