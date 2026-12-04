import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseFileName } from '../lib/quiz.mjs';

const byKo = (a, b) => a.localeCompare(b, 'ko');

export function buildIndex(root) {
  const warnings = [];
  const topics = [];
  const dirs = fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'));

  for (const d of dirs) {
    const images = [];
    const files = fs.readdirSync(path.join(root, d.name), { withFileTypes: true })
      .filter((f) => f.isFile() && !f.name.startsWith('.'))
      .map((f) => f.name)
      .sort(byKo);
    for (const file of files) {
      const answers = parseFileName(file);
      if (answers === null) continue;
      if (answers.length === 0) {
        warnings.push(`${d.name}/${file}: 정답이 없어 제외했습니다`.normalize('NFC'));
        continue;
      }
      images.push({ file, answers });
    }
    if (images.length > 0) topics.push({ dir: d.name, name: d.name.normalize('NFC'), images });
  }

  topics.sort((a, b) => byKo(a.name, b.name));
  return { index: { topics }, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('../datasets/', import.meta.url));
  if (!fs.existsSync(root)) {
    console.error(`datasets 폴더가 없습니다: ${root}`);
    process.exit(1);
  }
  const { index, warnings } = buildIndex(root);
  fs.writeFileSync(path.join(root, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  for (const t of index.topics) console.log(`${t.name}: ${t.images.length}`);
  for (const w of warnings) console.warn(`경고: ${w}`);
}
