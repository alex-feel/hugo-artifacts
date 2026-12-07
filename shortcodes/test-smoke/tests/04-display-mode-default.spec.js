/* global process */
// The display-mode default of the three modules that render a human-visible
// time label -- github-repo (`updated`), hf-space (`updated`) and arxiv-paper
// (`revised`) -- asserted through real shortcode calls.
//
// WHAT THIS SPEC LOCKS. A call that leaves the display parameter out publishes
// the localized absolute date inside <time datetime="...">, because a date is
// a fact that cannot age however long the page is served. A call passing
// "relative" publishes the calendar-day phrase, and one passing "none"
// publishes no time element at all.
//
// WHY IT READS THE CANNED BUILD. The default lives on the entry template's
// `.Get ... | default` line, so only a shortcode call reaches it: a probe that
// hands a mode to a partial directly passes whatever that line says. The live
// build's calls fetch from the real APIs, so their timestamps are environment
// rather than code. The canned build (fixture/canned.toml) mounts a seam over
// each module's single network attempt and calls every variant that shows the
// label three times against one canned record, so every label here is a
// build-time constant and the call without the parameter is the positive
// control for the other two. Each such variant gets calls of its own because
// each variant partial reads the mode back from the key the entry template
// merges it under, and a variant nothing calls could read the wrong key
// unseen: github-repo shows the label in its card and its hero, hf-space and
// arxiv-paper in their hero only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cannedDir = resolve(
  process.env.FIXTURE_PUBLIC_CANNED ?? join(here, '..', 'fixture', 'public', 'canned'),
);
const cannedLog = resolve(
  process.env.HUGO_BUILD_LOG_CANNED ?? join(here, '..', 'hugo-build-canned.log'),
);

const html = () => readFileSync(join(cannedDir, 'index.html'), 'utf8');

// The timestamp every canned record carries, and its localized medium date.
const ISO = '2023-01-27T10:00:00Z';
const DATE_LABEL = 'Jan 27, 2023';
const RELATIVE_VOCABULARY = /\b(today|yesterday|ago)\b/;

// One heading per call in canned/content/_index.md; a call's output runs to
// the next heading, or to the home layout's probes after the last one.
const section = (id) => {
  const page = html();
  const heading = `<h2 id="${id}">`;
  const start = page.indexOf(heading);
  assert.ok(start >= 0, `the canned page must carry the ${id} heading`);
  const rest = page.slice(start + heading.length);
  const end = rest.search(/<h2 id=|<div id="time-probe"/);
  return end < 0 ? rest : rest.slice(0, end);
};

const relativeProbe = (attr) => {
  const match = new RegExp(`<div id="canned-relative-probe"[^>]*\\sdata-${attr}="([^"]*)"`).exec(
    html(),
  );
  assert.ok(match, `the relative probe must carry data-${attr}`);
  return match[1];
};

// One entry per variant that shows the label. `heading` is the id prefix of
// that variant's three headings in canned/content/_index.md, and `root` is the
// enriched variant's own root class, which the degraded inline chip lacks.
const VARIANTS = [
  {
    module: 'github-repo',
    variant: 'card',
    heading: 'github-repo',
    param: 'updated',
    root: 'class="github-repo github-repo--card',
    timeClass: 'github-repo__time',
    metaItem: 'github-repo__meta-item--updated',
    probe: 'gr',
  },
  {
    module: 'github-repo',
    variant: 'hero',
    heading: 'github-repo-hero',
    param: 'updated',
    root: 'class="github-repo github-repo--hero',
    timeClass: 'github-repo__time',
    metaItem: 'github-repo__meta-item--updated',
    probe: 'gr',
  },
  {
    module: 'hf-space',
    variant: 'hero',
    heading: 'hf-space',
    param: 'updated',
    root: 'class="hf-space hf-space--hero',
    timeClass: 'hf-space__time',
    metaItem: 'hf-space__meta-item--updated',
    probe: 'hf',
  },
  {
    module: 'arxiv-paper',
    variant: 'hero',
    heading: 'arxiv-paper',
    param: 'revised',
    root: 'class="arxiv-paper arxiv-paper--hero',
    timeClass: 'arxiv-paper__time',
    metaItem: 'arxiv-paper__meta-item--revised',
    probe: 'ax',
  },
];

const timeElements = (body, timeClass) =>
  [
    ...body.matchAll(
      new RegExp(`<time class="${timeClass}" datetime="([^"]*)">([^<]*)</time>`, 'g'),
    ),
  ].map(([, datetime, label]) => ({datetime, label}));

for (const {module, variant, heading, param, root, timeClass, metaItem, probe} of VARIANTS) {
  const widget = `${module} ${variant}`;

  test(`${widget} called without ${param} publishes the absolute date inside <time datetime>`, () => {
    const body = section(`${heading}-default`);
    assert.ok(body.includes(root), `the call must render the ${widget} from the canned record`);
    assert.ok(body.includes(metaItem), `the call must render the ${metaItem} meta item`);
    assert.deepEqual(
      timeElements(body, timeClass),
      [{datetime: ISO, label: DATE_LABEL}],
      'the call must publish exactly one <time> carrying the raw ISO value and the localized date',
    );
    assert.doesNotMatch(body, RELATIVE_VOCABULARY, 'the call must publish no relative phrase');
  });

  test(`${widget} called with ${param}="relative" publishes the calendar-day phrase`, () => {
    const body = section(`${heading}-relative`);
    assert.ok(body.includes(root), `the call must render the ${widget} from the canned record`);
    const expected = relativeProbe(probe);
    assert.match(expected, / ago$/, 'the probe must hold a relative phrase for a 2023 date');
    assert.deepEqual(
      timeElements(body, timeClass),
      [{datetime: ISO, label: expected}],
      'the call must publish exactly one <time> carrying the raw ISO value and the relative phrase',
    );
  });

  test(`${widget} called with ${param}="none" publishes no time label`, () => {
    const body = section(`${heading}-none`);
    assert.ok(body.includes(root), `the call must render the ${widget} from the canned record`);
    // Only the label's own element is absent: the arxiv-paper hero also
    // publishes the submission year in a <time> of its own, whatever the mode.
    assert.ok(!body.includes(metaItem), `mode "none" must leave no ${metaItem} meta item`);
    assert.ok(!body.includes(timeClass), `mode "none" must leave no ${timeClass} element`);
  });
}

test('the canned build answered every request through the seam and warned nothing', () => {
  const lines = readFileSync(cannedLog, 'utf8').split(/\r?\n/);
  // Hugo prints its page-count table only after a build that rendered, while
  // "Total in" closes a failed build's log too.
  assert.ok(
    lines.some((line) => /^\s*Pages\s+│\s+[1-9]\d*\s*$/.test(line)),
    'the log must be the log of a build that rendered pages',
  );
  assert.deepEqual(
    lines.filter((line) => /(^|\s)WARN\s/.test(line)),
    [],
  );
});
