# Dataset Config (quiz.json) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-topic `quiz.json` sets mosaic levels, round-size choices and a cover image; a `<dialog>` picks the round size after a topic is clicked.

**Architecture:** `scripts/build-index.mjs` reads and validates each topic's `quiz.json`, fills defaults, and writes resolved `levels`, `points`, `counts`, `cover` into `datasets/index.json`. `app.js` reads those fields from the topic; it holds no defaults.

**Tech Stack:** vanilla ES modules, Canvas 2D, native `<dialog>`, Node 22 stdlib (`node:test`).

**Spec:** `docs/superpowers/specs/2026-12-04-dataset-config-design.md`

**Workspace:** `.worktrees/dataset-config` (branch `dataset-config`).

## Global Constraints

- Default levels `[4, 6, 8, 12, 16, 24, 32, 0]` with points `[100, 80, 65, 50, 35, 20, 10, 5]`; topics without `quiz.json` must score exactly as before.
- `levels` and `points` come together with equal length; otherwise warning + both defaults. `points` valid = non-negative integers.
- Default counts `[10, 20, 30, 50]`. Direct input is always shown, range 1..images.length.
- `levels` valid = non-empty array of positive integers strictly ascending, optionally followed by one trailing `0`. `counts` valid = non-empty array of positive integers. `cover` valid = string naming a file in the topic folder with a supported extension. Invalid field → warning + that field's default. Invalid JSON → warning + all defaults.
- Cover file is excluded from `images`.
- localStorage key unchanged: `pixel-quiz:best:<topic name>:<count>`.
- No code comments (CLAUDE.md keep-list only).

## Review Focus

1. `quiz.json` with a BOM or trailing newline must parse (Task 2: strip `﻿`).
2. `cover` naming a file that does not exist, or a non-media file → warning, `cover: null`, card falls back to random mosaic (Task 2 test).
3. A topic with fewer images than every preset → presets disabled, direct input still starts a round (Task 3 manual check).
4. Direct input outside 1..N, empty, or non-integer → start button does nothing / input shows native validity (Task 3: `<input type="number" min max step=1 required>` inside `<form method="dialog">`).
5. Topic whose only media file is the cover → topic dropped like an empty folder (Task 2 test).

---

### Task 1: Rules module

**Files:**
- Modify: `lib/quiz.mjs`
- Test: `test/quiz.test.mjs`

**Interfaces:**
- Produces: `DEFAULT_COUNTS: number[]`. Keeps `LEVELS`, `POINTS`.
- Removes: `pointsFor` (callers switch to `topic.points[step]`), the `'all'` branch of `pickRound`.

- [ ] **Step 1: Tests** — replace the `pointsFor` test with `POINTS` equality to `[100, 80, 65, 50, 35, 20, 10, 5]`; add `DEFAULT_COUNTS` equals `[10, 20, 30, 50]`; drop `'all'` lines from `pickRound` / `bestKey` tests.
- [ ] **Step 2:** `make test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `make test` → PASS.
- [ ] **Step 5:** Commit `refactor: expose default round sizes, drop pointsFor`.

### Task 2: Build index reads quiz.json

**Files:**
- Modify: `scripts/build-index.mjs`
- Test: `test/build-index.test.mjs`

**Interfaces:**
- Consumes: `LEVELS`, `POINTS`, `DEFAULT_COUNTS`, `mediaKind`.
- Produces: each topic in `index.json` = `{ dir, name, images, levels, points, counts, cover: string | null }`. `cover` is the raw file name (same bytes as on disk, like `images[].file`).

- [ ] **Step 1: Tests** — extend `makeTree` usage with new trees:

```js
test('topics without quiz.json get defaults', () => {
  const { index } = buildIndex(makeTree());
  const t = index.topics[0];
  assert.deepEqual(t.levels, [4, 6, 8, 12, 16, 24, 32, 0]);
  assert.deepEqual(t.points, [100, 80, 65, 50, 35, 20, 10, 5]);
  assert.deepEqual(t.counts, [10, 20, 30, 50]);
  assert.equal(t.cover, null);
});

test('quiz.json sets levels, counts and cover; cover leaves the quiz', () => {
  // 탈것/ : 버스.jpg, 표지.png, quiz.json = '﻿{"levels":[4,8,16,0],"counts":[5,15],"cover":"표지.png"}\n'
  assert.deepEqual(t.levels, [4, 8, 16, 0]);
  assert.deepEqual(t.points, [100, 60, 30, 5]);
  assert.deepEqual(t.counts, [5, 15]);
  assert.equal(t.cover, '표지.png');
  assert.deepEqual(t.images.map((i) => i.file), ['버스.jpg']);
  assert.deepEqual(warnings, []);
});

test('invalid quiz.json fields fall back to defaults with warnings', () => {
  // A/ : a.jpg, quiz.json = '{"levels":[8,4],"counts":[0],"cover":"없음.png"}' → 3 warnings, all defaults
  // D/ : d.jpg, quiz.json = '{"levels":[4,0]}' → 1 warning, default levels and points
  // B/ : b.jpg, quiz.json = '{oops' → 1 warning, defaults
  // C/ : 표지.png, quiz.json = '{"cover":"표지.png"}' → topic C absent
});
```

- [ ] **Step 2:** `make test` → FAIL.
- [ ] **Step 3:** Add `readConfig(dirPath, files, warn)` in `scripts/build-index.mjs` returning `{ levels, points, counts, cover }`; `quiz.json` is not a media file so `parseFileName` already skips it. Warning text format: `${topic}/quiz.json: <field> 값이 잘못되어 기본값을 씁니다`.
- [ ] **Step 4:** `make test` → PASS.
- [ ] **Step 5:** Commit `feat: read per-topic quiz.json in build-index`.

### Task 3: App uses topic config and the round-size dialog

**Files:**
- Modify: `app.js`, `index.html`, `style.css`

**Interfaces:**
- Consumes: topic fields from Task 2.

- [ ] **Step 1:** Replace every `LEVELS` / `LAST_STEP` / `pointsFor(step)` use in `app.js` with `round.topic.levels`, `round.topic.levels.length - 1`, `round.topic.points[step]` (including `stepLabel` and `renderPlay`). `state.count`, `selectCount`, `renderBestScores`, the `.count` bar in `index.html` and its CSS go away.
- [ ] **Step 2:** Card: if `topic.cover`, render `resultThumbnail(imageUrl(topic.dir, topic.cover))` (rename it `mediaThumbnail`) in place of the canvas; else current 4×4 canvas. Drop the card's `.best` span; `.meta` reads `이미지 N장`. CSS: `.topic img, .topic video` same box as `.topic canvas` with `object-fit: cover`, no `image-rendering: pixelated`.
- [ ] **Step 3:** `index.html`: add after `<main>`:

```html
<dialog id="setup">
  <form method="dialog">
    <p id="setup-title"></p>
    <div id="setup-counts" class="row"></div>
    <label>직접 입력 <input id="setup-custom" type="number" step="1" required></label>
    <span id="setup-range"></span>
    <div class="row"><button value="cancel" formnovalidate>취소</button><button id="setup-start" class="main">시작</button></div>
  </form>
</dialog>
```

`app.js`: topic click → `openSetup(topic)`: title `${name} · 이미지 N장`, one button per `topic.counts` (`disabled` when `> N`, label `count` plus `최고 X` from `readBest` when present, click → `close()` + `startRound(topic, count)`), custom input `min=1 max=N value=min(10, N)`, range text `(1~N)`. Form `submit` with submitter `setup-start` → `startRound(topic, Number(input.value))`. `goHome` no longer calls `renderBestScores`.
- [ ] **Step 4: Manual check** — `make run`, then: default topic plays 8 steps with old points; add a temp `quiz.json` with `levels:[4,8,0]`, `points:[90,40,1]` → 3 step bars, `+90/+40/+1`; 6-image topic → all presets disabled, direct input 3 starts a 3-question round; input 0 or 99 is blocked; Esc closes the dialog; best score shows on the preset after a round.
- [ ] **Step 5:** Commit `feat: pick round size per topic in a dialog`.

### Task 4: Docs and sample

**Files:**
- Modify: `README.md`, `tools/readme-images.mjs` (only if its selectors used `.count`)
- Create: `datasets/움직이는 샘플/quiz.json` = `{ "levels": [4, 8, 16, 0], "points": [100, 60, 30, 5], "counts": [3] }`

- [ ] **Step 1:** README: "주제 고르기" bullet → 주제를 누르면 문제 수 창; 규칙 절 → 기본 단계이며 `quiz.json`으로 바꿀 수 있음; "데이터셋 추가하기"에 `quiz.json` 표 (항목 / 기본값 / 설명) and the levels/points pairing rule.
- [ ] **Step 2:** `make test && node scripts/build-index.mjs` → no warnings.
- [ ] **Step 3:** Commit `docs: document quiz.json`.
