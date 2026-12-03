export const LEVELS = [1, 2, 4, 8, 16, 32, 64, 0];
export const POINTS = [100, 80, 60, 40, 25, 15, 10, 5];
export const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];

export function parseFileName(file) {
  const name = file.normalize('NFC');
  const dot = name.lastIndexOf('.');
  if (dot < 0 || !EXTENSIONS.includes(name.slice(dot + 1).toLowerCase())) return null;
  return name.slice(0, dot).split('#')[0]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeAnswer(s) {
  return s.normalize('NFC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

export function isCorrect(input, answers) {
  const given = normalizeAnswer(input);
  return given !== '' && answers.some((a) => normalizeAnswer(a) === given);
}

export function mosaicSize(level, width, height) {
  if (level === 0) return null;
  const short = (a, b) => Math.max(1, Math.round((level * a) / b));
  return width >= height
    ? { cols: level, rows: short(height, width) }
    : { cols: short(width, height), rows: level };
}

export function pointsFor(step) {
  return POINTS[step];
}

export function shuffle(items, rand = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pickRound(items, count, rand = Math.random) {
  const shuffled = shuffle(items, rand);
  return count === 'all' ? shuffled : shuffled.slice(0, count);
}

export function imageUrl(dir, file) {
  return `datasets/${encodeURIComponent(dir)}/${encodeURIComponent(file)}`;
}

export function bestKey(topic, count) {
  return `pixel-quiz:best:${topic}:${count}`;
}
