// What a card shows when a request fails: the numbers that depend on the
// failed request are omitted, the rest render, and nothing stands in for an
// omitted number.
//
// Each page of the failure build makes one request fail (HTTP 502 on every
// attempt, HTTP 403 with no rate-limit budget left, or an HTTP 200 answer with
// no data that refuses the whole request, as GitHub answers once the GraphQL
// rate limit is spent), withholds one entry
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
  FAILURE_PAGES,
  attrValue,
  cannedRollupOwners,
  citations,
  contentCall,
  element,
  elementsByClass,
  extractedText,
  logLines,
  page,
  replayedYears,
  statedBuildDay,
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

// When a failed or withheld work request leaves the commit count of an owner
// known only through the person's commits incomplete, the list carries no
// owner count: that owner drops out of the rows while its commit count is
// unknown, so the count would rest on the missing number. A page whose every
// owner keeps its row through pull requests, issues or reviews keeps it, which
// 13-list-truncation.spec.js asserts. The pages here cut no row, so the
// remainder note the same rule omits has its subject in that spec's capped
// rollup, which cuts rows.
function assertNoOwnerCount(html) {
  const list = element(html, 'github-profile__org-rollup');
  assert.equal(attrValue(list.openTag, 'data-total'), null, 'the list carries no owner count');
}

// After a failed work request no row carries commits or a total, and the rows
// sort by the numbers they show: fixture-labs 117 (3 + 18 + 96), open-fixture
// 28, then four rows of 1 each, whose order among equals is not asserted. A
// page capping the rollup (limit) keeps the first rows of that order. Every
// fixture-dev owner keeps its row through the pull requests, issues or reviews
// it shows, so the list keeps its owner count (13-list-truncation.spec.js).
function assertNoRowCommits(html, limit = 0) {
  const found = rows(html);
  assert.equal(found.length, limit || 6);
  for (const row of found) {
    assert.equal(row.commits, null, `${row.org}: no data-commits`);
    assert.equal(row.total, null, `${row.org}: no data-total`);
    assert.ok(!/\bcommits?\b/.test(row.text), `${row.org}: no commit stat in ${row.text}`);
  }
  assert.deepEqual(
    found.slice(0, 2).map((r) => r.org),
    ['fixture-labs', 'open-fixture'],
  );
  if (!limit) {
    assert.deepEqual(
      found
        .slice(2)
        .map((r) => r.org)
        .sort(),
      ['another-org', 'issue-only-org', 'mega-org', 'solo-maintainer'],
    );
  }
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
  // org-rollup-limit="2": the top two rows; 13-list-truncation.spec.js reads
  // the owner count and the note about the four the cap cut.
  assertNoRowCommits(html, 2);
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
  assert.equal(
    statements.length,
    4,
    'headline, calendar summary, streaks and rollup; no grid statement',
  );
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
  const line = element(html, 'github-profile__streaks');
  assert.equal(attrValue(line.openTag, 'data-longest-streak'), '21');
  assert.equal(
    attrValue(element(line.inner, 'github-profile__window').openTag, 'data-window'),
    'year',
    'the streaks fall back with everything else',
  );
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
  // The fallback's commit counts are complete, so the owner count stays.
  const list = element(html, 'github-profile__org-rollup');
  assert.equal(attrValue(list.openTag, 'data-total'), '6');
});

test('[failure] a failed pull-request chain stops the later chains', () => {
  const html = at('pr-chain');
  const root = element(html, 'github-profile');
  assert.equal(attrValue(root.openTag, 'data-history'), 'all');
  const m = metrics(html);
  assert.equal(m.prs, 10, 'pull requests opened, summed over the years, stay');
  assert.equal(m.commits, undefined);
  assert.equal(m['prs-merged'], undefined);
  // The failing key also matches the first page of every later year's chain,
  // so a second warning here would mean a later chain was still requested.
  const [earliest] = replayedYears('fixture-dev', statedBuildDay(html));
  const warnings = warningsOf('pr-chain');
  assert.equal(warnings.length, 1, `exactly one warning:\n${warnings.join('\n')}`);
  assert.ok(
    warnings[0].includes(`Failed to fetch pull-request page 1 (year ${earliest})`),
    `the warning names the earliest year's chain: ${warnings[0]}`,
  );
});

test('[failure] a failed history request among two stops the second', () => {
  const m = metrics(at('history-batches'));
  assert.equal(m.commits, undefined);
  // Every repository of fixture-wide is on its commit list alone, so the
  // failure leaves each one's place in the footprint unknown.
  assert.equal(m['external-repos'], undefined, 'no footprint');
  assert.equal(m['external-orgs'], undefined);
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
  const m = metrics(at('history-batches-refused'));
  assert.equal(m.commits, undefined);
  assert.equal(m['external-repos'], undefined, 'no footprint');
  assert.equal(m['external-orgs'], undefined);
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

// Hugo hands response headers to a template keyed by Go's canonical spelling
// (X-Ratelimit-Remaining), not GitHub's (X-RateLimit-Remaining), so this page
// is where a lookup under the wrong spelling shows: the answer would read as
// an authorization failure with no wait to name.
test('[failure] an HTTP 403 with no budget left reads as the rate limit and names the wait', () => {
  const widget = element(at('snapshot-limited'), 'github-profile');
  assert.ok(widget.classes.includes('github-profile--degraded'));
  assert.equal(attrValue(widget.openTag, 'data-state'), 'primary-rate-limit');
  assert.ok(element(widget.inner, 'github-profile__degraded-chip'));
  const [line, ...rest] = warningsOf('snapshot-limited');
  assert.equal(rest.length, 0, 'one warning');
  assert.match(line, /\(errorClass=primary-rate-limit, statusCode=403, /);
  assert.match(line, /Hint: wait 86400 seconds and rebuild\./);
});

// The external footprint holds a repository GitHub lists only for the person's
// commits when their own commits there in the period are above zero. When a
// failed or withheld work request leaves such a count incomplete, nobody can
// tell whether the repository belongs, so the external repositories, the
// organizations and the contributed list are omitted together; counting only
// the repositories already decided would publish a smaller footprint as if it
// were the whole one.

const MIXED_TWELVE_MONTHS =
  '[github.com/fixture-mixed](https://github.com/fixture-mixed) (last 12 months): ';

function assertNoFootprint(html) {
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'no commit count');
  assert.equal(m.prs, 1, 'pull requests opened still render');
  assert.equal(m['external-repos'], undefined, 'no external repositories');
  assert.equal(m['external-orgs'], undefined, 'no organizations');
  assert.equal(element(html, 'github-profile__section--contributed'), null, 'no contributed list');
  const card = element(html, 'github-profile').outer;
  for (const repo of [
    'mixed-org/kept',
    'mixed-org/paged',
    'mixed-org/relic',
    'other-org/tracker',
  ]) {
    assert.ok(!card.includes(repo), `${repo} appears nowhere on the card`);
  }
}

test('[failure] a failed request behind a commit-only repository omits the whole footprint', () => {
  // mixed-org/paged's second history page fails after both commit-list
  // repositories answered their first; other-org/tracker, decided by its
  // issue, goes with the rest.
  assertNoFootprint(at('mixed-history'));
  assert.deepEqual(citations(FAILURE_BUILD.dir, 'mixed-history/index.md', 'fixture-mixed'), [
    `${MIXED_TWELVE_MONTHS}1 pull request opened, 0 active days`,
  ]);
});

test('[failure] a failed pull-request page or commit page behind commit-only repositories omits the whole footprint', () => {
  // No history request follows either failure (the pages forbid them), so
  // neither commit-only repository is ever decided.
  assertNoFootprint(at('mixed-pr-page'));
  assertNoFootprint(at('mixed-pr-commits'));
});

test('[failure] a withheld repository the footprint holds without commits keeps it whole', () => {
  // GitHub withholds the second commit page of other-org/tracker#5, so that
  // repository's commits and the headline count are omitted; other-org/tracker
  // belongs through its issue and pull request anyway, and the history pages
  // decide the two commit-only repositories.
  const html = at('mixed-pr-commits-withheld');
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'the headline commit count is incomplete');
  assert.equal(m['external-repos'], 3);
  assert.equal(m['external-orgs'], 2);
  const contributed = element(html, 'github-profile__contributed');
  assert.equal(attrValue(contributed.openTag, 'data-total'), '3');
});

test("[failure] a failure keeps the footprint when the only commit-only repository is the person's own", () => {
  // fixture-own/dotfiles is on no list but the commit list, and its count is
  // unknown once the history request fails, but the person's own repository
  // never belongs to the external footprint; own-org/lib belongs through its
  // pull request.
  const html = at('own-history');
  const m = metrics(html);
  assert.equal(m.commits, undefined, 'no commit count');
  assert.equal(m['external-repos'], 1);
  assert.equal(m['external-orgs'], 1);
  const contributed = element(html, 'github-profile__contributed');
  assert.equal(attrValue(contributed.openTag, 'data-total'), '1');
  assert.ok(contributed.inner.includes('own-org/lib'));
});

test('[failure] a withheld commit-only repository omits the whole footprint', () => {
  // mixed-org/kept is withheld while mixed-org/paged answers all 101 of its
  // commits, so two of the three repositories are decided and one is not.
  assertNoFootprint(at('mixed-withheld'));
});

test('[failure] a failure keeps the footprint when every commit-list repository is on another list', () => {
  // fixture-dev's commit-list repositories all carry a pull request opened in
  // the period, so none rests on a commit count, and every failure leaves its
  // footprint whole.
  for (const name of [
    'pr-page',
    'history',
    'pr-commits',
    'withheld',
    'pr-page-refused',
    'history-refused',
    'pr-commits-refused',
  ]) {
    const m = metrics(at(name));
    assert.equal(m['external-repos'], 8, `${name}: external repositories`);
    assert.equal(m['external-orgs'], 5, `${name}: organizations`);
  }
});

test('[failure] a warning names the footprint exactly when the card omits it', () => {
  const named = 'the external repositories and organizations, the contributed list';
  const omitting = [];
  const keeping = [];
  for (const name of FAILURE_PAGES) {
    const html = at(name);
    if (element(html, 'github-profile__section--headline') === null) continue;
    const file = name.startsWith('ru/') ? `${name.slice(3)}.ru` : name;
    const warnings = warningsOf(file);
    assert.equal(warnings.length, 1, `${name}: one warning`);
    const names = warnings[0].includes(named);
    const omitted = metrics(html)['external-repos'] === undefined;
    assert.equal(
      names,
      omitted,
      `${name}: the warning names the footprint (${names}), the card omits it (${omitted})`,
    );
    (names ? omitting : keeping).push(name);
  }
  // Both sides carry subjects: the pages whose footprint rests on a commit
  // count the failure left incomplete (or on lists GitHub withheld), and the
  // pages whose footprint survives the failure.
  assert.deepEqual(omitting, [
    'history-batches',
    'restricted',
    'ru/restricted',
    'history-batches-refused',
    'mixed-history',
    'mixed-withheld',
    'mixed-pr-page',
    'mixed-pr-commits',
    'mixed-withheld-rollup',
    'helper-history',
    'helper-history-organizations',
    'capped-history',
  ]);
  assert.deepEqual(keeping, [
    'pr-page',
    'history',
    'pr-commits',
    'languages',
    'withheld',
    'years',
    'pr-chain',
    'history-refused',
    'pr-commits-refused',
    'languages-refused',
    'pr-page-refused',
    'mixed-pr-commits-withheld',
    'own-history',
    'peer-history',
    'peer-history-organizations',
    'mixed-pr-commits-withheld-rollup',
  ]);
});

// An owner the call's org-rollup-owners keeps forms a row through the pull
// requests, issues or reviews it shows, or, when it has none, through the
// person's commits alone. Such an owner drops out of the rows while its commit
// count is incomplete, so a failed or withheld work request that leaves one of
// those counts incomplete omits the list's owner count and remainder note; when
// every owner is one of those, the rollup shows no row at all. Every other
// failure keeps both, because every owner keeps its row. The warning names the
// two from the same data, so it holds them exactly when the card omits them.
// Only a call that renders the rollup shows the card's side.

test('[failure] a warning names the rollup owner count exactly when the card omits it', () => {
  const named = "the rollup list's owner count and remainder note";
  const naming = [];
  const silent = [];
  for (const name of FAILURE_PAGES) {
    const file = name.startsWith('ru/') ? `${name.slice(3)}.ru` : name;
    const call = contentCall('content-failure', `${file}.md`);
    if (!(call.sections ?? '').split(',').includes('org-rollup')) continue;
    const warnings = warningsOf(file);
    assert.equal(warnings.length, 1, `${name}: one warning`);
    const names = warnings[0].includes(named);
    const list = element(at(name), 'github-profile__org-rollup');
    const published = list !== null && attrValue(list.openTag, 'data-total') !== null;
    const owners = cannedRollupOwners(call.user, call['org-rollup-owners']);
    const omitted = owners.length > 0 && !published;
    assert.equal(
      names,
      omitted,
      `${name}: the warning names the owner count (${names}), the card omits it (${omitted})`,
    );
    (names ? naming : silent).push(name);
  }
  // Both sides carry subjects. Naming: fixture-wide's failed request (wide-org
  // is known through commits alone, so no row is left), fixture-mixed's
  // withheld mixed-org/kept (mixed-org drops out, other-org stays),
  // fixture-helper's failed request under "all" (buddy drops out) and
  // fixture-capped's (capped-pal drops out). Silent:
  // fixture-dev's failed and withheld requests, whose every owner shows pull
  // requests, issues or reviews; the yearly fallback, whose counts are
  // complete; the withheld lists, which leave no owner to count and name the
  // whole rollup instead; fixture-peer, whose one owner shows a pull request
  // under "all" and is no owner at all under "organizations"; fixture-mixed's
  // withheld other-org/tracker#5, which leaves only the count of other-org
  // incomplete, an owner with an issue and a pull request, while mixed-org's
  // count is complete; and fixture-helper under "organizations", where buddy
  // is no owner.
  assert.deepEqual(naming, [
    'history-batches',
    'mixed-withheld-rollup',
    'helper-history',
    'capped-history',
  ]);
  assert.deepEqual(silent, [
    'pr-page',
    'history',
    'pr-commits',
    'withheld',
    'years',
    'restricted',
    'history-refused',
    'pr-commits-refused',
    'pr-page-refused',
    'peer-history',
    'peer-history-organizations',
    'mixed-pr-commits-withheld-rollup',
    'helper-history-organizations',
  ]);
});

test('[failure] the owner filter decides whether a failure leaves an owner count to omit', () => {
  // The same profile and the same failed request. buddy, a user account, is on
  // no list but the commit list: under "all" its row drops out with its count
  // and the list publishes no owner count; under "organizations" buddy is no
  // owner, and helper-org keeps its row through its pull request, so the list
  // keeps its owner count (13-list-truncation.spec.js).
  const all = at('helper-history');
  assert.equal(attrValue(element(all, 'github-profile__org-rollup').openTag, 'data-owners'), 'all');
  assert.deepEqual(
    rows(all).map((r) => [r.org, r.commits, r.total]),
    [['helper-org', null, null]],
  );
  assertNoOwnerCount(all);
  const organizations = at('helper-history-organizations');
  assert.deepEqual(
    rows(organizations).map((r) => [r.org, r.commits, r.total]),
    [['helper-org', null, null]],
  );
  // Each call renders its Markdown output too, which sends the same failed
  // request and prints its warning through the same owner filter: one line
  // per page is what shows the two renders agree.
  for (const name of ['helper-history', 'helper-history-organizations']) {
    assert.deepEqual(citations(FAILURE_BUILD.dir, `${name}/index.md`, 'fixture-helper'), [
      '[github.com/fixture-helper](https://github.com/fixture-helper) (last 12 months): 1 pull request opened, 0 active days',
    ]);
    assert.equal(warningsOf(name).length, 1, `${name}: one warning`);
  }
});

test('[failure] a withheld repository of an owner known through commits alone omits the owner count', () => {
  // mixed-org/kept is withheld; mixed-org is on no list but the commit list,
  // so its row drops out with its count, and other-org, whose count is
  // complete, keeps its row with its commits.
  const html = at('mixed-withheld-rollup');
  assert.equal(metrics(html).commits, undefined, 'the headline commit count is incomplete');
  assert.deepEqual(
    rows(html).map((r) => [r.org, r.commits, r.total]),
    [['other-org', '2', '4']],
  );
  assertNoOwnerCount(html);
});

test('[failure] a withheld entry of an owner with a pull request keeps every row', () => {
  // other-org/tracker#5's second commit page is withheld: other-org's commits
  // are omitted, and its row stays through its issue and pull request, while
  // mixed-org's count is complete. With org-rollup-limit="1" the list keeps
  // mixed-org alone; 13-list-truncation.spec.js reads its owner count and note.
  const html = at('mixed-pr-commits-withheld-rollup');
  assert.equal(metrics(html).commits, undefined, 'the headline commit count is incomplete');
  assert.deepEqual(
    rows(html).map((r) => [r.org, r.commits, r.total]),
    [['mixed-org', '102', '102']],
  );
});

test('[failure] a failure beside a user-owned row keeps its owner count under either owner filter', () => {
  // The same profile and the same failed request: under "all" peer-maintainer,
  // a user account, keeps its row through its pull request, without commits,
  // and the list keeps its owner count; under "organizations" the rollup
  // keeps no owner and renders nothing.
  const all = at('peer-history');
  const list = element(all, 'github-profile__org-rollup');
  assert.equal(attrValue(list.openTag, 'data-total'), '1', 'the owner count stays');
  assert.equal(attrValue(list.openTag, 'data-owners'), 'all');
  const section = element(all, 'github-profile__section--org-rollup');
  assert.equal(element(section.inner, 'github-profile__more'), null, 'nothing was cut');
  assert.deepEqual(
    rows(all).map((r) => [r.org, r.commits, r.total]),
    [['peer-maintainer', null, null]],
  );
  const organizations = at('peer-history-organizations');
  assert.equal(element(organizations, 'github-profile__section--org-rollup'), null, 'no rollup');
  assert.equal(metrics(organizations).commits, undefined, 'no commit count');
  // Each call renders its Markdown output too, which sends the same failed
  // request and prints its warning through the same owner filter: one line
  // per page is what shows the two renders agree.
  for (const name of ['peer-history', 'peer-history-organizations']) {
    assert.deepEqual(citations(FAILURE_BUILD.dir, `${name}/index.md`, 'fixture-peer'), [
      '[github.com/fixture-peer](https://github.com/fixture-peer) (last 12 months): 1 pull request opened, 1 external repository, 0 active days',
    ]);
    assert.equal(warningsOf(name).length, 1, `${name}: one warning`);
  }
});
