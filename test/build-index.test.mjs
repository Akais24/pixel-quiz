import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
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

test('build-index can be imported without a script path (node -e)', () => {
  const script = `import(${JSON.stringify(new URL('../scripts/build-index.mjs', import.meta.url).href)})`;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

function makeTopics(spec) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pq-'));
  for (const [dir, files] of Object.entries(spec)) {
    fs.mkdirSync(path.join(root, dir));
    for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(root, dir, name), body);
  }
  return root;
}

const byName = (index, name) => index.topics.find((t) => t.name === name);

test('topics without quiz.json get the default levels, points and counts', () => {
  const { index } = buildIndex(makeTree());
  const t = index.topics[0];
  assert.deepEqual(t.levels, [4, 6, 8, 12, 16, 24, 32, 0]);
  assert.deepEqual(t.points, [100, 80, 65, 50, 35, 20, 10, 5]);
  assert.deepEqual(t.counts, [10, 20, 30, 50]);
  assert.equal(t.cover, null);
});

test('quiz.json sets levels, points, counts and cover; the cover leaves the quiz', () => {
  const { index, warnings } = buildIndex(makeTopics({
    탈것: {
      '버스.jpg': '',
      '표지.png': '',
      'quiz.json': '﻿{"levels":[4,8,16,0],"points":[100,60,30,5],"counts":[5,15],"cover":"표지.png"}\n',
    },
  }));
  const t = byName(index, '탈것');
  assert.deepEqual(t.levels, [4, 8, 16, 0]);
  assert.deepEqual(t.points, [100, 60, 30, 5]);
  assert.deepEqual(t.counts, [5, 15]);
  assert.equal(t.cover, '표지.png');
  assert.deepEqual(t.images.map((i) => i.file), ['버스.jpg']);
  assert.deepEqual(warnings, []);
});

test('invalid quiz.json fields fall back to defaults with warnings', () => {
  const { index, warnings } = buildIndex(makeTopics({
    A: { 'a.jpg': '', 'quiz.json': '{"levels":[8,4],"points":[1,2],"counts":[0],"cover":"없음.png"}' },
    B: { 'b.jpg': '', 'quiz.json': '{oops' },
    C: { '표지.png': '', 'quiz.json': '{"cover":"표지.png"}' },
    D: { 'd.jpg': '', 'quiz.json': '{"levels":[4,0]}' },
    F: { 'f.jpg': '', 'quiz.json': 'null' },
    E: { 'e.jpg': '', 'notes.txt': '', 'quiz.json': '{"levels":[4,0,8],"points":[9,5,1],"cover":"notes.txt"}' },
  }));
  for (const name of ['A', 'B', 'D', 'E', 'F']) {
    const t = byName(index, name);
    assert.deepEqual(t.levels, [4, 6, 8, 12, 16, 24, 32, 0], name);
    assert.deepEqual(t.points, [100, 80, 65, 50, 35, 20, 10, 5], name);
    assert.deepEqual(t.counts, [10, 20, 30, 50], name);
    assert.equal(t.cover, null, name);
  }
  assert.equal(byName(index, 'C'), undefined);
  assert.equal(warnings.filter((w) => w.startsWith('A/')).length, 3);
  assert.equal(warnings.filter((w) => w.startsWith('B/')).length, 1);
  assert.equal(warnings.filter((w) => w.startsWith('D/')).length, 1);
  assert.equal(warnings.filter((w) => w.startsWith('E/')).length, 2);
  assert.equal(warnings.filter((w) => w.startsWith('F/')).length, 1);
});

test('quiz.json warnings name the actual problem; null cover means no cover; counts are sorted and unique', () => {
  const { index, warnings } = buildIndex(makeTopics({
    순서: { 'a.jpg': '', 'quiz.json': '{"levels":[8,4],"points":[1,2]}' },
    짝: { 'b.jpg': '', 'quiz.json': '{"levels":[4,0]}' },
    길이: { 'c.jpg': '', 'quiz.json': '{"levels":[4,0],"points":[1]}' },
    표지없음: { 'd.jpg': '', 'quiz.json': '{"cover":null,"counts":[30,10,10]}' },
  }));
  const about = (name) => warnings.filter((w) => w.startsWith(`${name}/`));
  assert.match(about('순서')[0], /오름차순/);
  assert.match(about('짝')[0], /함께/);
  assert.match(about('길이')[0], /개수/);
  assert.deepEqual(about('표지없음'), []);
  assert.equal(byName(index, '표지없음').cover, null);
  assert.deepEqual(byName(index, '표지없음').counts, [10, 30]);
});

test('quiz.json counts keep at most four presets', () => {
  const { index, warnings } = buildIndex(makeTopics({
    많음: { 'a.jpg': '', 'quiz.json': '{"counts":[50,5,10,15,20,25]}' },
    딱맞음: { 'b.jpg': '', 'quiz.json': '{"counts":[5,10,15,20]}' },
  }));
  assert.deepEqual(byName(index, '많음').counts, [5, 10, 15, 20]);
  assert.match(warnings.find((w) => w.startsWith('많음/')), /최대 4개/);
  assert.deepEqual(byName(index, '딱맞음').counts, [5, 10, 15, 20]);
  assert.equal(warnings.filter((w) => w.startsWith('딱맞음/')).length, 0);
});
