/* global Buffer */
// history="all": every number covers every contribution year.
//
// The yearly blocks are summed for the totals, the commit count walks the
// pull requests of every contribution year and the default-branch history up
// to the build day, the by-repository lists of every year feed the rollup, the
// footprint and the contributed list, and the calendar summary, the active
// days and both streaks run over the cells of every year. The calendar grid
// alone stays on the last 12 months, and says so with a statement of its own.
//
// The canned years are cut so the difference shows: the all-time cells hold an
// unbroken run of 32 days across December 31, longer than the 21 the
// snapshot grid alone gives; the earliest year adds a repository, an owner, a
// pull request with two own commits and a direct push; and the middle year
// opened no pull request, so its empty pull-request chain sits between two
// that are not, which is where a list of records once nested a later page
// inside itself instead of extending.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  HISTORY_ALL_PAGE,
  QUERY_PAGE,
  RU_HISTORY_ALL_PAGE,
  attrValue,
  citations,
  element,
  elementsByClass,
  extractedText,
  page,
  replayedYears,
  textOf,
} from './helpers.js';

function buildWindow(dir) {
  const match = /data-build-window="?([A-Za-z0-9+/=]+)"?/.exec(page(dir, QUERY_PAGE));
  assert.ok(match, 'the query-shape page publishes the build window');
  return JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
}

// January 1 of the earliest contribution year the seam answers on a build
// day: the canned years move with the build day, so the latest is its year.
function earliestDay(buildDay) {
  return `${replayedYears('fixture-dev', buildDay)[0]}-01-01`;
}

const ROWS = [
  ['fixture-labs', 14, 3, 23, 96, 136],
  ['open-fixture', 4, 2, 4, 22, 32],
  ['mega-org', 4, 1, 0, 0, 5],
  ['old-org', 3, 1, 0, 0, 4],
  ['solo-maintainer', 2, 1, 0, 0, 3],
  ['another-org', 1, 1, 0, 0, 2],
  ['issue-only-org', 0, 0, 1, 0, 1],
];

for (const build of BUILDS) {
  const html = () => page(build.dir, HISTORY_ALL_PAGE);

  test(`[${build.name}] the strip counts every contribution year`, () => {
    const root = element(html(), 'github-profile');
    assert.equal(attrValue(root.openTag, 'data-history'), 'all');
    const strip = element(html(), 'github-profile__section--headline');
    assert.equal(
      extractedText(strip.inner),
      'all time: 34 commits, 10 pull requests opened, 6 merged, 9 external repositories, 6 organizations, 88 active days, B+ activity score — plus 12,114 private contributions',
    );
  });

  test(`[${build.name}] the rollup sums every year's lists and every year's commits`, () => {
    const list = element(html(), 'github-profile__org-rollup');
    const rows = elementsByClass(list.inner, 'github-profile__org-roll').map((r) => [
      attrValue(r.openTag, 'data-org'),
      ...['commits', 'prs', 'issues', 'reviews', 'total'].map((k) =>
        Number(attrValue(r.openTag, `data-${k}`)),
      ),
    ]);
    assert.deepEqual(rows, ROWS);
  });

  test(`[${build.name}] the calendar summary and the streaks cover every year, the grid the last 12 months`, () => {
    const {fromDay, toDay} = buildWindow(build.dir);
    const section = element(html(), 'github-profile__section--calendar');
    const total = element(section.inner, 'github-profile__calendar-total');
    assert.equal(attrValue(total.openTag, 'data-raw'), '433', 'all-time contributions');
    const statements = elementsByClass(section.inner, 'github-profile__window');
    assert.equal(
      statements.length,
      3,
      'the summary, the grid and the streaks each state their window',
    );
    const [summary, grid, streakWindow] = statements;
    assert.equal(attrValue(summary.openTag, 'data-window'), 'all');
    assert.equal(textOf(summary.inner), 'all time');
    assert.ok(grid.classes.includes('github-profile__calendar-grid-window'));
    assert.equal(grid.name, 'p');
    assert.equal(attrValue(grid.openTag, 'data-window'), 'year');
    assert.equal(attrValue(grid.openTag, 'data-window-from'), fromDay);
    assert.equal(attrValue(grid.openTag, 'data-window-to'), toDay);
    assert.equal(textOf(grid.inner), 'last 12 months');
    const cells = element(section.inner, 'github-profile__calendar');
    assert.match(cells.openTag, /data-total="?408"?/, 'the grid carries its own 12-month total');
    assert.match(cells.openTag, /aria-label="408 contributions"/);
    assert.ok(
      section.inner.indexOf(grid.outer) < section.inner.indexOf(cells.outer),
      'the grid statement precedes the grid',
    );
    const streaks = Object.fromEntries(
      elementsByClass(section.inner, 'github-profile__streak').map((s) => [
        attrValue(s.openTag, 'data-streak'),
        attrValue(s.openTag, 'data-raw'),
      ]),
    );
    // 32 crosses December 31 and is longer than the grid's own 21, so the
    // streaks state the period they cover, and their day counts sit on their
    // own line rather than on the 12-month grid.
    assert.deepEqual(streaks, {current: '12', longest: '32'});
    const line = element(section.inner, 'github-profile__streaks');
    assert.equal(attrValue(line.openTag, 'data-current-streak'), '12');
    assert.equal(attrValue(line.openTag, 'data-longest-streak'), '32');
    assert.ok(streakWindow.classes.includes('github-profile__streaks-window'));
    assert.ok(line.inner.includes(streakWindow.outer), 'the statement sits on the streaks line');
    assert.equal(attrValue(streakWindow.openTag, 'data-window'), 'all');
    assert.equal(attrValue(streakWindow.openTag, 'data-window-from'), earliestDay(toDay));
    assert.equal(attrValue(streakWindow.openTag, 'data-window-to'), toDay);
    assert.equal(textOf(streakWindow.inner), 'all time');
    assert.equal(attrValue(cells.openTag, 'data-current-streak'), null, 'not on the grid');
    assert.equal(attrValue(cells.openTag, 'data-longest-streak'), null, 'not on the grid');
  });

  test(`[${build.name}] every section statement spans the earliest year to the build day`, () => {
    const {toDay} = buildWindow(build.dir);
    const widget = element(html(), 'github-profile');
    const statements = elementsByClass(widget.inner, 'github-profile__window').filter(
      (n) => !n.classes.includes('github-profile__calendar-grid-window'),
    );
    // headline, calendar summary, streaks, rollup, reviews, contributed
    assert.equal(statements.length, 6);
    for (const node of statements) {
      assert.equal(attrValue(node.openTag, 'data-window'), 'all');
      assert.equal(attrValue(node.openTag, 'data-window-from'), earliestDay(toDay));
      assert.equal(attrValue(node.openTag, 'data-window-to'), toDay);
      assert.equal(textOf(node.inner), 'all time');
    }
  });

  test(`[${build.name}] the reviews and the contributed list cover every year`, () => {
    const reviews = element(html(), 'github-profile__section--reviews');
    assert.match(extractedText(reviews.inner), /^all time: 310 pull request reviews given$/);
    const contributed = element(html(), 'github-profile__contributed');
    assert.equal(attrValue(contributed.openTag, 'data-total'), '9');
    assert.ok(contributed.inner.includes('old-org/legacy'), 'an earlier year adds a repository');
  });

  test(`[${build.name}] the Markdown twin cites every number over all time`, () => {
    // The same numbers as the strip above, under the all-time window phrase.
    assert.deepEqual(citations(build.dir, 'history-all/index.md'), [
      '[github.com/fixture-dev](https://github.com/fixture-dev) (all time): 34 commits, 10 pull requests opened, 6 merged, 9 external repositories, 6 organizations, 88 active days, B+ activity score — plus 12,114 private contributions',
    ]);
  });

  test(`[${build.name}] the Russian card states the all-time window and the merged unit in Russian`, () => {
    const ru = page(build.dir, RU_HISTORY_ALL_PAGE);
    const strip = element(ru, 'github-profile__section--headline');
    assert.equal(
      extractedText(strip.inner),
      'за все время: 34 коммита, 10 созданных пул-реквестов, 6 принято, 9 внешних репозиториев, 6 организаций, 88 активных дней — плюс 12 114 приватных вкладов',
    );
    const merged = elementsByClass(strip.inner, 'github-profile__metric').find(
      (m) => attrValue(m.openTag, 'data-metric') === 'prs-merged',
    );
    assert.equal(attrValue(merged.openTag, 'data-raw'), '6');
    assert.equal(textOf(element(merged.inner, 'github-profile__metric-label').inner), 'принято');
    const [own] = elementsByClass(strip.inner, 'github-profile__window');
    assert.equal(attrValue(own.openTag, 'data-window'), 'all');
    assert.equal(textOf(own.inner), 'за все время');
    const calendar = element(ru, 'github-profile__section--calendar');
    const [summary, grid, streaks] = elementsByClass(calendar.inner, 'github-profile__window');
    assert.equal(attrValue(summary.openTag, 'data-window'), 'all');
    assert.equal(textOf(summary.inner), 'за все время', 'the calendar summary');
    assert.equal(attrValue(grid.openTag, 'data-window'), 'year');
    assert.equal(textOf(grid.inner), 'за последние 12 месяцев', 'the grid keeps its own window');
    assert.equal(attrValue(streaks.openTag, 'data-window'), 'all');
    assert.equal(textOf(streaks.inner), 'за все время', 'the streaks');
  });
}
