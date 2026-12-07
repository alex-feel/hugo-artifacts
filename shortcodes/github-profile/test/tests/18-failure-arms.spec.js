// What a card shows when a request fails: the numbers that depend on the
// failed request are omitted, the rest render, and nothing stands in for an
// omitted number.
//
// Each page of the failure build makes one request fail (HTTP 502 on every
// attempt, or an HTTP 200 answer with no data that refuses the whole request,
// as GitHub answers once the GraphQL rate limit is spent), withholds one entry
// inside an answered request, or asks for a login GitHub does not know, or has
// its snapshot's by-repository lists withheld. After the first work request (a pull-request page, a commit page
// or a history page) fails, the card sends no further
// work request -- the pages forbid them, so the seam fails the build if one
// is sent -- and omits every commit-derived number. A failed yearly request
// under history="all" falls back to the last 12 months and says so.
// 05-build-log.spec.js pins the one warning each page causes; the three pages
// whose failing or refusing key would match a later request too also read
// their own warnings here, because one warning there is what shows the later
// request was never sent.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  FAILURE_BUILD,
  attrValue,
  citations,
  element,
  elementsByClass,
  extractedText,
  logLines,
  page,
  textOf,
} from './helpers.js';

const at = (name) => page(FAILURE_BUILD.dir, `${name}/index.html`);

// The failure build's warnings whose position names the page's own content
// file, which is where the module points every warning of that page's call.
function warningsOf(name) {
  const position = new RegExp(`content-failure[\\\\/]${name}\\.md:\\d+:\\d+"?$`);
  return logLines(FAILURE_BUILD.name).filter(
    (line) => line.startsWith('WARN') && position.test(line),
  );
}

function metrics(html) {
  const strip = element(html, 'github-profile__section--headline');
  return Object.fromEntries(
    elementsByClass(strip.inner, 'github-profile__metric').map((m) => [
      attrValue(m.openTag, 'data-metric'),
      Number(attrValue(m.openTag, 'data-raw')),
    ]),
  );
}

function rows(html) {
  const list = element(html, 'github-profile__org-rollup');
  return elementsByClass(list.inner, 'github-profile__org-roll').map((r) => ({
    org: attrValue(r.openTag, 'data-org'),
    commits: attrValue(r.openTag, 'data-commits'),
    total: attrValue(r.openTag, 'data-total'),
    text: extractedText(r.inner),
  }));
}

const hasRank = (html) => element(html, 'github-profile__rank') !== null;
const hasLanguages = (html) => element(html, 'github-profile__languages') !== null;

// After a failed work request no row carries commits or a total, and the rows
// sort by the numbers they show: fixture-labs 117 (3 + 18 + 96), open-fixture
// 28, then four rows of 1 each, whose order among equals is not asserted.
function assertNoRowCommits(html) {
  const found = rows(html);
  assert.equal(found.length, 6);
  for (const row of found) {
    assert.equal(row.commits, null, `${row.org}: no data-commits`);
    assert.equal(row.total, null, `${row.org}: no data-total`);
    assert.ok(!/\bcommits?\b/.test(row.text), `${row.org}: no commit stat in ${row.text}`);
  }
  assert.deepEqual(
    found.slice(0, 2).map((r) => r.org),
    ['fixture-labs', 'open-fixture'],
  );
  assert.deepEqual(
    found
      .slice(2)
      .map((r) => r.org)
      .sort(),
    ['another-org', 'issue-only-org', 'mega-org', 'solo-maintainer'],
  );
}

test('[failure] a failed pull-request page omits every commit-derived number and the merged count', () => {
  const html = at('pr-page');
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'no commit count');
  assert.equal(m['prs-merged'], undefined, 'no merged count');
  assert.equal(m.prs, 9, 'pull requests opened come from the snapshot and stay');
  assert.ok(!hasRank(html), 'no activity score');
  assert.ok(!hasLanguages(html), 'no worked-in row');
  assertNoRowCommits(html);
});

test('[failure] a failed history page omits every commit-derived number, every owner included', () => {
  const html = at('history');
  const m = metrics(html);
  assert.equal(m.commits, undefined);
  assert.equal(m['prs-merged'], 5, 'every pull-request page had resolved');
  assert.ok(!hasRank(html));
  assert.ok(!hasLanguages(html));
  assertNoRowCommits(html);
});

test('[failure] a failed commit page omits the same numbers, and no history request follows', () => {
  const html = at('pr-commits');
  const m = metrics(html);
  assert.equal(m.commits, undefined);
  assert.equal(m['prs-merged'], 5);
  assert.ok(!hasRank(html));
  assert.ok(!hasLanguages(html));
  assertNoRowCommits(html);
});

test('[failure] a failed worked-in request omits only the language row', () => {
  const html = at('languages');
  assert.equal(metrics(html).commits, 31, 'the commit count is complete');
  assert.ok(!hasLanguages(html), 'the worked-in row is omitted, never replaced');
  assert.equal(element(html, 'github-profile__section--languages'), null);
});

test('[failure] a withheld repository omits its owner commits alone', () => {
  const html = at('withheld');
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'the headline commit count is incomplete, so omitted');
  assert.equal(m['prs-merged'], 5);
  assert.ok(!hasRank(html));
  assert.ok(!hasLanguages(html));
  const found = rows(html);
  assert.deepEqual(
    found.map((r) => [r.org, r.commits, r.total]),
    [
      ['fixture-labs', null, null],
      ['open-fixture', '4', '32'],
      ['mega-org', '4', '5'],
      ['solo-maintainer', '2', '3'],
      ['another-org', '1', '2'],
      ['issue-only-org', '0', '1'],
    ],
    'fixture-labs sorts by the 117 it shows',
  );
});

test('[failure] a failed yearly request falls back to the last 12 months, labeled', () => {
  const html = at('years');
  const root = element(html, 'github-profile');
  assert.equal(attrValue(root.openTag, 'data-history'), 'year');
  const statements = elementsByClass(root.inner, 'github-profile__window');
  assert.equal(statements.length, 3, 'headline, calendar summary and rollup; no grid statement');
  for (const s of statements) {
    assert.equal(attrValue(s.openTag, 'data-window'), 'year');
    assert.equal(textOf(s.inner), 'last 12 months');
  }
  const strip = element(html, 'github-profile__section--headline');
  assert.ok(
    extractedText(strip.inner).startsWith(
      'last 12 months: 31 commits, 9 pull requests opened, 5 merged',
    ),
  );
  const total = element(html, 'github-profile__calendar-total');
  assert.equal(attrValue(total.openTag, 'data-raw'), '408');
  const streaks = elementsByClass(html, 'github-profile__streak').map((s) =>
    attrValue(s.openTag, 'data-raw'),
  );
  assert.deepEqual(streaks, ['12', '21']);
  assert.deepEqual(
    rows(html).map((r) => [r.org, r.commits, r.total]),
    [
      ['fixture-labs', '14', '131'],
      ['open-fixture', '4', '32'],
      ['mega-org', '4', '5'],
      ['solo-maintainer', '2', '3'],
      ['another-org', '1', '2'],
      ['issue-only-org', '0', '1'],
    ],
  );
});

test('[failure] a failed pull-request chain stops the later chains', () => {
  const html = at('pr-chain');
  const root = element(html, 'github-profile');
  assert.equal(attrValue(root.openTag, 'data-history'), 'all');
  const m = metrics(html);
  assert.equal(m.prs, 10, 'pull requests opened, summed over the years, stay');
  assert.equal(m.commits, undefined);
  assert.equal(m['prs-merged'], undefined);
  // The failing key also matches the first page of the 2024 and 2025 chains,
  // so a second warning here would mean a later chain was still requested.
  const warnings = warningsOf('pr-chain');
  assert.equal(warnings.length, 1, `exactly one warning:\n${warnings.join('\n')}`);
  assert.ok(
    warnings[0].includes('Failed to fetch pull-request page 1 (year 2023)'),
    `the warning names the first chain: ${warnings[0]}`,
  );
});

test('[failure] a failed history request among two stops the second', () => {
  assert.equal(metrics(at('history-batches')).commits, undefined);
  // The failing key also matches the second request (one repository), so a
  // second warning here would mean it was still sent.
  const warnings = warningsOf('history-batches');
  assert.equal(warnings.length, 1, `exactly one warning:\n${warnings.join('\n')}`);
  assert.ok(
    warnings[0].includes('Failed to fetch default-branch history page 1 for 10 repositories'),
    `the warning names the first request of ten: ${warnings[0]}`,
  );
});

test('[failure] withheld commit lists omit every commit number, never a short count', () => {
  // The snapshot's by-repository lists name the repositories whose default
  // branches hold the person's commits outside their pull requests; without
  // them no history request can find those commits, so the count would be
  // the pull-request commits alone. It is omitted instead, with the score.
  const html = at('restricted');
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'no commit count');
  assert.equal(m.prs, 2, 'pull requests opened still render');
  assert.equal(m['prs-merged'], 1, 'and so does the merged count');
  assert.equal(m['external-repos'], undefined, 'no footprint without the lists');
  assert.ok(!hasRank(html), 'no activity score');
  assert.equal(element(html, 'github-profile__section--org-rollup'), null, 'no rollup');
});

test('[failure] a login GitHub does not know degrades to the identity chip', () => {
  const widget = element(at('unknown-user'), 'github-profile');
  assert.ok(widget.classes.includes('github-profile--degraded'));
  assert.equal(attrValue(widget.openTag, 'data-state'), 'not-found');
  assert.ok(element(widget.inner, 'github-profile__degraded-chip'), 'and renders the chip');
  assert.ok(!widget.outer.includes('<img'), 'with no image');
});

// The Markdown sentence follows the same rules as the strip: a number whose
// request failed is left out of it, and under the yearly fallback it states
// the window the numbers really cover.
const TWELVE_MONTHS = '[github.com/fixture-dev](https://github.com/fixture-dev) (last 12 months): ';
const FOOTPRINT =
  '8 external repositories, 5 organizations, 63 active days — plus 7,934 private contributions';

test('[failure] the Markdown sentence omits what a failed work request omits', () => {
  assert.deepEqual(citations(FAILURE_BUILD.dir, 'pr-page/index.md'), [
    `${TWELVE_MONTHS}9 pull requests opened, ${FOOTPRINT}`,
  ]);
  for (const name of ['history', 'pr-commits']) {
    assert.deepEqual(
      citations(FAILURE_BUILD.dir, `${name}/index.md`),
      [`${TWELVE_MONTHS}9 pull requests opened, 5 merged, ${FOOTPRINT}`],
      `${name}: no commit count and no activity score, the merged count kept`,
    );
  }
});

test('[failure] the Markdown sentence under the yearly fallback covers the last 12 months', () => {
  assert.deepEqual(citations(FAILURE_BUILD.dir, 'years/index.md'), [
    `${TWELVE_MONTHS}31 commits, 9 pull requests opened, 5 merged, 8 external repositories, 5 organizations, 63 active days, B+ activity score — plus 7,934 private contributions`,
  ]);
});

test('[failure] a merged count of one takes the Russian singular unit word', () => {
  const strip = element(at('ru/restricted'), 'github-profile__section--headline');
  assert.equal(
    extractedText(strip.inner),
    'за последние 12 месяцев: 2 созданных пул-реквеста, 1 принят, 63 активных дня — плюс 7 934 приватных вклада',
  );
  const merged = elementsByClass(strip.inner, 'github-profile__metric').find(
    (m) => attrValue(m.openTag, 'data-metric') === 'prs-merged',
  );
  assert.equal(attrValue(merged.openTag, 'data-raw'), '1');
  assert.equal(textOf(element(merged.inner, 'github-profile__metric-label').inner), 'принят');
});

// A request GitHub refuses as a whole -- HTTP 200 with errors and no data
// object, its answer once the GraphQL rate limit is spent -- is a failed
// request, never a set of withheld entries: nothing in it was looked at.

test('[failure] a refused pull-request page omits every commit-derived number and the merged count', () => {
  // The page decodes to no pull-request connection at all, which must read as
  // a failed page: read as a page, the decode would index a missing
  // connection and break the build.
  const html = at('pr-page-refused');
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'no commit count');
  assert.equal(m['prs-merged'], undefined, 'no merged count');
  assert.equal(m.prs, 9, 'pull requests opened come from the snapshot and stay');
  assert.ok(!hasRank(html), 'no activity score');
  assert.ok(!hasLanguages(html), 'no worked-in row');
  assertNoRowCommits(html);
});

test('[failure] a refused history request omits every commit-derived number, every owner included', () => {
  const html = at('history-refused');
  const m = metrics(html);
  assert.equal(m.commits, undefined);
  assert.equal(m['prs-merged'], 5, 'every pull-request page had resolved');
  assert.ok(!hasRank(html));
  assert.ok(!hasLanguages(html));
  assertNoRowCommits(html);
});

test('[failure] a refused history request among two stops the second', () => {
  assert.equal(metrics(at('history-batches-refused')).commits, undefined);
  // The refusing key also matches the second request (one repository), so a
  // second warning here would mean it was still sent.
  const warnings = warningsOf('history-batches-refused');
  assert.equal(warnings.length, 1, `exactly one warning:\n${warnings.join('\n')}`);
  assert.ok(
    warnings[0].includes('Failed to fetch default-branch history page 1 for 10 repositories'),
    `the warning names the first request of ten: ${warnings[0]}`,
  );
});

test('[failure] a refused commit page omits every commit-derived number, and no history request follows', () => {
  const html = at('pr-commits-refused');
  const m = metrics(html);
  assert.equal(m.commits, undefined);
  assert.equal(m['prs-merged'], 5);
  assert.ok(!hasRank(html));
  assert.ok(!hasLanguages(html));
  assertNoRowCommits(html);
});

test('[failure] a refused worked-in request omits only the language row', () => {
  const html = at('languages-refused');
  assert.equal(metrics(html).commits, 31, 'the commit count is complete');
  assert.equal(element(html, 'github-profile__section--languages'), null);
});

test('[failure] a refused profile request degrades to the chip and names the rate limit', () => {
  const widget = element(at('snapshot-refused'), 'github-profile');
  assert.ok(widget.classes.includes('github-profile--degraded'));
  assert.equal(attrValue(widget.openTag, 'data-state'), 'primary-rate-limit');
  assert.ok(element(widget.inner, 'github-profile__degraded-chip'));
});
