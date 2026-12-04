import { imageUrl, bestKey } from './lib/quiz.mjs';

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

export function startRound(topic, count) {
  state.topic = topic;
  state.count = count;
}

export function goHome(message = '') {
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
