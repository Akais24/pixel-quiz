import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, parseFileName, isCorrect, mosaicSize, pointsFor, pickRound, imageUrl, bestKey,
} from '../lib/quiz.mjs';

test('parseFileName splits aliases, drops # suffix, trims, and rejects unsupported extensions', () => {
  assert.deepEqual(parseFileName('고양이,냥이, cat.jpg'), ['고양이', '냥이', 'cat']);
  assert.deepEqual(parseFileName('고양이#2.PNG'), ['고양이']);
  assert.deepEqual(parseFileName(' 에펠탑 ,, .webp'), ['에펠탑']);
  assert.deepEqual(parseFileName('#only.jpg'), []);
  assert.equal(parseFileName('notes.txt'), null);
  assert.equal(parseFileName('noext'), null);
});

test('parseFileName returns NFC answers for NFD file names', () => {
  const answers = parseFileName('고양이.jpg'.normalize('NFD'));
  assert.deepEqual(answers, ['고양이']);
  assert.equal(answers[0], '고양이'.normalize('NFC'));
});

test('isCorrect ignores spacing, case, punctuation and Unicode form', () => {
  assert.equal(isCorrect('에펠 탑!', ['에펠탑']), true);
  assert.equal(isCorrect('CAT', ['고양이', 'cat']), true);
  assert.equal(isCorrect('개', ['고양이']), false);
  assert.equal(isCorrect('  ?! ', ['?!']), false);
  assert.equal(isCorrect('고양이'.normalize('NFD'), ['고양이']), true);
});

test('mosaicSize keeps aspect ratio with the long side equal to the level', () => {
  assert.equal(mosaicSize(0, 400, 300), null);
  assert.deepEqual(mosaicSize(1, 400, 300), { cols: 1, rows: 1 });
  assert.deepEqual(mosaicSize(8, 400, 300), { cols: 8, rows: 6 });
  assert.deepEqual(mosaicSize(8, 300, 400), { cols: 6, rows: 8 });
  assert.deepEqual(mosaicSize(4, 2000, 50), { cols: 4, rows: 1 });
  assert.deepEqual(mosaicSize(64, 20, 10), { cols: 64, rows: 32 });
});

test('pointsFor follows the score table', () => {
  assert.deepEqual(LEVELS.map((_, i) => pointsFor(i)), [100, 80, 60, 40, 25, 15, 10, 5]);
});

test('pickRound caps at the available items and does not mutate input', () => {
  const items = [1, 2, 3];
  assert.equal(pickRound(items, 10).length, 3);
  assert.equal(pickRound(items, 2).length, 2);
  assert.equal(pickRound(items, 'all').length, 3);
  assert.deepEqual([...pickRound(items, 'all')].sort(), [1, 2, 3]);
  assert.deepEqual(items, [1, 2, 3]);
});

test('imageUrl encodes each path segment', () => {
  assert.equal(
    imageUrl('동물', '고양이,냥이#2 a.jpg'),
    'datasets/%EB%8F%99%EB%AC%BC/%EA%B3%A0%EC%96%91%EC%9D%B4%2C%EB%83%A5%EC%9D%B4%232%20a.jpg',
  );
});

test('bestKey uses topic and count', () => {
  assert.equal(bestKey('동물', 10), 'pixel-quiz:best:동물:10');
  assert.equal(bestKey('동물', 'all'), 'pixel-quiz:best:동물:all');
});
