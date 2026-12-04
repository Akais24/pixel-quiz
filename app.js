import {
  LEVELS, imageUrl, bestKey, pointsFor, mosaicSize, isCorrect, normalizeAnswer, pickRound,
} from './lib/quiz.mjs';

const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export const state = { index: null, topic: null, count: 10 };

export function show(screenId) {
  for (const id of ['start', 'play', 'result']) $(id).hidden = id !== screenId;
  window.scrollTo(0, 0);
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`이미지를 불러오지 못했습니다: ${url}`));
    img.src = url;
  });
}

export function readBest(topic, count) {
  try {
    const v = localStorage.getItem(bestKey(topic, count));
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}

export function writeBest(topic, count, score) {
  const prev = readBest(topic, count);
  if (prev !== null && prev >= score) return false;
  try {
    localStorage.setItem(bestKey(topic, count), String(score));
    return true;
  } catch {
    return false;
  }
}

function showStartMessage(text) {
  $('start-message').textContent = text;
  $('start-message').hidden = !text;
}

function drawThumbnail(canvas, topic) {
  const pick = topic.images[Math.floor(Math.random() * topic.images.length)];
  loadImage(imageUrl(topic.dir, pick.file))
    .then((img) => canvas.getContext('2d').drawImage(img, 0, 0, 4, 4))
    .catch(() => {});
}

function renderTopics() {
  const grid = $('topics');
  grid.replaceChildren(...state.index.topics.map((topic) => {
    const canvas = el('canvas', { width: 4, height: 4 });
    canvas.setAttribute('aria-hidden', 'true');
    drawThumbnail(canvas, topic);
    const best = readBest(topic.name, state.count);
    const card = el('button', { type: 'button', className: 'topic' },
      canvas,
      el('span', { className: 'info' },
        el('span', { className: 'name', textContent: topic.name }),
        el('span', { className: 'meta', textContent: `${topic.images.length}문제` }),
        el('span', { className: 'best', textContent: best === null ? '' : `최고 ${best}` })));
    card.addEventListener('click', () => startRound(topic, state.count));
    return card;
  }));
}

function renderBestScores() {
  const cards = $('topics').querySelectorAll('.topic');
  state.index.topics.forEach((topic, i) => {
    const best = readBest(topic.name, state.count);
    cards[i].querySelector('.best').textContent = best === null ? '' : `최고 ${best}`;
  });
}

function selectCount(count) {
  state.count = count;
  for (const b of document.querySelectorAll('.count button')) {
    b.setAttribute('aria-checked', String(b.dataset.count === String(count)));
  }
  if (state.index) renderBestScores();
}

const LAST_STEP = LEVELS.length - 1;
const BOARD_MAX_SIDE = 720;

export let round = null;

export function pixelate(img, cols, rows) {
  let src = img;
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  while (w / 2 >= cols && h / 2 >= rows) {
    const c = el('canvas', { width: Math.max(cols, Math.floor(w / 2)), height: Math.max(rows, Math.floor(h / 2)) });
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    src = c;
    w = c.width;
    h = c.height;
  }
  const out = el('canvas', { width: cols, height: rows });
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, cols, rows);
  return out;
}

function loadItem(item) {
  item.promise ??= loadImage(imageUrl(round.topic.dir, item.file));
  return item.promise;
}

export function startRound(topic, count) {
  state.topic = topic;
  state.count = count;
  round = {
    topic,
    count,
    items: pickRound(topic.images, count).map((image) => ({ ...image })),
    index: 0,
    step: 0,
    wrong: [],
    total: 0,
    results: [],
    img: null,
    revealed: false,
  };
  hideControls();
  show('play');
  loadCurrent();
}

async function loadCurrent() {
  const r = round;
  while (r.index < r.items.length) {
    try {
      r.img = await loadItem(r.items[r.index]);
      break;
    } catch {
      r.items.splice(r.index, 1);
    }
  }
  if (round !== r) return;
  if (r.items.length === 0) {
    goHome('이미지를 불러오지 못했습니다.');
    return;
  }
  if (r.index >= r.items.length) {
    finishRound();
    return;
  }
  const next = r.items[r.index + 1];
  if (next) loadItem(next).catch(() => {});
  beginQuestion();
}

function beginQuestion() {
  round.step = 0;
  round.wrong = [];
  round.revealed = false;
  const { naturalWidth: w, naturalHeight: h } = round.img;
  const scale = BOARD_MAX_SIDE / Math.max(w, h);
  $('board').width = Math.round(w * scale);
  $('board').height = Math.round(h * scale);
  $('guess').value = '';
  $('ask').hidden = false;
  $('reveal').hidden = true;
  renderPlay();
  $('guess').focus();
}

function drawBoard(level) {
  const board = $('board');
  const ctx = board.getContext('2d');
  const size = mosaicSize(level, round.img.naturalWidth, round.img.naturalHeight);
  ctx.imageSmoothingEnabled = size === null;
  ctx.clearRect(0, 0, board.width, board.height);
  ctx.drawImage(size ? pixelate(round.img, size.cols, size.rows) : round.img, 0, 0, board.width, board.height);
  return size;
}

function renderPlay() {
  const { step, wrong, revealed } = round;
  const size = drawBoard(revealed ? 0 : LEVELS[step]);
  $('play-topic').textContent = `🧩 ${round.topic.name}`;
  $('play-progress').textContent = `${round.index + 1} / ${round.items.length}`;
  $('play-score').textContent = `${round.total}점`;
  $('steps').replaceChildren(...LEVELS.map((_, i) => el('span', { className: revealed || i <= step ? 'on' : '' })));
  $('play-step').textContent = `${size ? `${size.cols}×${size.rows}` : '원본'} · 오답 ${wrong.length}회`;
  $('play-worth').textContent = revealed ? '' : `지금 맞히면 +${pointsFor(step)}`;
  $('wrong').replaceChildren(...wrong.map((w) => el('span', { textContent: w })));
  $('sharpen').disabled = step === LAST_STEP;
}

function submitGuess() {
  if (!round || round.revealed) return;
  const guess = $('guess').value;
  if (normalizeAnswer(guess) === '') return;
  if (isCorrect(guess, round.items[round.index].answers)) {
    reveal(true);
    return;
  }
  round.wrong.push(guess.trim());
  $('guess').value = '';
  const play = $('play');
  play.classList.remove('shake');
  void play.offsetWidth;
  play.classList.add('shake');
  renderPlay();
}

function reveal(correct) {
  const item = round.items[round.index];
  const points = correct ? pointsFor(round.step) : 0;
  round.total += points;
  round.results.push({
    file: item.file,
    answers: item.answers,
    step: correct ? round.step : -1,
    wrong: round.wrong.length,
    points,
    img: round.img,
  });
  round.revealed = true;
  renderPlay();
  $('verdict').textContent = correct ? `🎉 정답! +${points}점` : '정답은';
  $('answer').textContent = item.answers[0];
  $('ask').hidden = true;
  $('reveal').hidden = false;
  $('next').focus();
}

function hideControls() {
  $('ask').hidden = true;
  $('reveal').hidden = true;
}

function nextQuestion() {
  if (!round?.revealed) return;
  round.revealed = false;
  hideControls();
  round.index += 1;
  if (round.index >= round.items.length) finishRound();
  else loadCurrent();
}

function stepLabel(step) {
  if (step < 0) return '포기';
  return LEVELS[step] ? `${LEVELS[step]}px에서` : '원본에서';
}

export function finishRound() {
  const { topic, count, results, total } = round;
  const isRecord = writeBest(topic.name, count, total);
  $('result-title').textContent = `${topic.name} · ${results.length}문제`;
  $('result-total').textContent = `${total}점`;
  $('result-record').hidden = !isRecord;
  $('result-rows').replaceChildren(...results.map((r) => el('tr', {},
    el('td', {}, el('img', { src: r.img.src, alt: '' })),
    el('td', { className: 'answer' }, r.answers[0]),
    el('td', {}, stepLabel(r.step)),
    el('td', {}, `오답 ${r.wrong}`),
    el('td', { className: 'points' }, `+${r.points}`))));
  show('result');
  $('again').focus();
}

export function goHome(message = '') {
  round = null;
  showStartMessage(message);
  if (state.index) renderBestScores();
  show('start');
}

async function init() {
  for (const b of document.querySelectorAll('.count button')) {
    b.addEventListener('click', () => selectCount(b.dataset.count === 'all' ? 'all' : Number(b.dataset.count)));
  }
  selectCount(10);
  $('home').addEventListener('click', () => goHome());
  $('submit').addEventListener('click', submitGuess);
  $('guess').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    submitGuess();
  });
  $('sharpen').addEventListener('click', () => {
    if (round.step < LAST_STEP) round.step += 1;
    renderPlay();
    $('guess').focus();
  });
  $('giveup').addEventListener('click', () => reveal(false));
  $('next').addEventListener('click', nextQuestion);
  $('again').addEventListener('click', () => startRound(round.topic, round.count));
  $('pick').addEventListener('click', () => goHome());

  try {
    const res = await fetch('datasets/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.statusText);
    state.index = await res.json();
  } catch {
    showStartMessage('목록 파일이 없습니다. make run 또는 node scripts/build-index.mjs를 실행하세요.');
    return;
  }
  renderTopics();
}

init();
