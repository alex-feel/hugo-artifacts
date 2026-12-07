/* global Buffer */
// Every section says which period its numbers cover, in text and in data
// attributes, and every current fact says as of when.
//
// The card's numbers follow the history parameter: the 12 months ending on the
// build day, or every contribution year. A number without its period cannot be
// read correctly, so each section that shows period numbers states the window
// once, through one shared element -- github-profile__window, carrying
// data-window ("year" or "all"), data-window-from and data-window-to -- whose
// visible phrase is localized. Facts that are current rather than over a
// period (stars, memberships, years on GitHub, owned language shares) carry
// data-window="current" on their own element and, unless the as-of parameter
// turns it off, a visible "as of <build date>" label whose date sits inside a
// <time datetime>.
//
// The statement and the label are announced text (never aria-hidden) and sit
// outside every unit-word span, so a site that clip-hides unit words keeps
// them.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  HISTORY_ALL_PAGE,
  HOME_MARKDOWN,
  QUERY_PAGE,
  RU_PAGE,
  RU_QUERY_PAGE,
  attrValue,
  element,
  elementsByClass,
  extractedText,
  page,
  read,
  textOf,
} from './helpers.js';

const UNIT_WORDS = [
  'github-profile__metric-label',
  'github-profile__org-roll-stat-unit',
  'github-profile__calendar-total-unit',
];

// The window the module derived from the build day, published by the
// query-shape page of the same build.
function buildWindow(dir) {
  const html = page(dir, QUERY_PAGE);
  const match = /data-build-window="?([A-Za-z0-9+/=]+)"?/.exec(html);
  assert.ok(match, 'the query-shape page publishes the build window');
  return JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
}

function probe(dir, rel) {
  const html = page(dir, rel);
  const match = /data-as-of-probe="?([A-Za-z0-9+/=]+)"?/.exec(html);
  assert.ok(match, `${rel} publishes the as-of probe`);
  return JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
}

// Each rendered section of a page, by token.
function sections(html) {
  const widget = element(html, 'github-profile');
  assert.ok(widget, 'the page renders the widget');
  const out = {};
  for (const token of [
    'identity',
    'headline',
    'calendar',
    'org-rollup',
    'languages',
    'reviews',
    'contributed',
    'orgs',
    'pinned',
    'socials',
  ]) {
    const found = element(widget.inner, `github-profile__section--${token}`);
    if (found) out[token] = found;
  }
  return out;
}

const windowsOf = (fragment) => elementsByClass(fragment, 'github-profile__window');

// [section, element name] of each section's own statement. The calendar
// carries one more on its streaks line when the streaks render, asserted
// below, and under history "all" one for its grid, asserted in spec 17.
const PERIOD_SECTIONS = {
  headline: 'span',
  calendar: 'span',
  'org-rollup': 'p',
  reviews: 'span',
  contributed: 'p',
};

function assertStatement(node, scope, fromDay, toDay, phrase, where) {
  assert.equal(attrValue(node.openTag, 'data-window'), scope, `${where}: data-window`);
  assert.equal(attrValue(node.openTag, 'data-window-from'), fromDay, `${where}: data-window-from`);
  assert.equal(attrValue(node.openTag, 'data-window-to'), toDay, `${where}: data-window-to`);
  assert.equal(textOf(node.inner), phrase, `${where}: the visible phrase`);
  assert.ok(!node.openTag.includes('aria-hidden'), `${where}: announced`);
}

function assertOutsideUnitWords(html, className, where) {
  for (const unit of UNIT_WORDS) {
    for (const u of elementsByClass(html, unit)) {
      assert.ok(!u.inner.includes(className), `${where}: ${className} inside ${unit}`);
    }
  }
}

for (const build of BUILDS) {
  const win = () => buildWindow(build.dir);

  test(`[${build.name}] every period section of the home page states its window`, () => {
    const {fromDay, toDay} = win();
    const found = sections(page(build.dir));
    for (const [token, name] of Object.entries(PERIOD_SECTIONS)) {
      const statements = windowsOf(found[token].inner).filter(
        (n) => !n.classes.includes('github-profile__streaks-window'),
      );
      assert.equal(statements.length, 1, `${token}: exactly one statement`);
      assert.equal(statements[0].name, name, `${token}: a ${name}`);
      assertStatement(statements[0], 'year', fromDay, toDay, 'last 12 months', token);
    }
    // The streaks run over the same period and say so on their own line.
    const streaks = windowsOf(found.calendar.inner).filter((n) =>
      n.classes.includes('github-profile__streaks-window'),
    );
    assert.equal(streaks.length, 1, 'calendar: the streaks state their window');
    assertStatement(streaks[0], 'year', fromDay, toDay, 'last 12 months', 'streaks');
    for (const token of ['identity', 'languages', 'orgs', 'pinned', 'socials']) {
      assert.deepEqual(windowsOf(found[token].inner), [], `${token} carries no window statement`);
    }
    assertOutsideUnitWords(page(build.dir), 'github-profile__window', 'home');
  });

  test(`[${build.name}] the Russian page states the same window in Russian`, () => {
    const {fromDay, toDay} = win();
    const found = sections(page(build.dir, RU_PAGE));
    for (const token of ['headline', 'calendar', 'org-rollup', 'reviews', 'contributed']) {
      const statements = windowsOf(found[token].inner);
      assert.equal(statements.length, 1, `${token}: exactly one statement`);
      assertStatement(statements[0], 'year', fromDay, toDay, 'за последние 12 месяцев', token);
    }
    // The worked-in row is absent here (owned scope): its row is a current fact.
    assert.deepEqual(windowsOf(found.languages.inner), []);
  });

  test(`[${build.name}] the Russian strip shows the one, few and many forms`, () => {
    const text = extractedText(sections(page(build.dir, RU_PAGE)).headline.inner);
    assert.ok(
      text.startsWith('за последние 12 месяцев: 31 коммит, 9 созданных пул-реквестов, '),
      text,
    );
    assert.ok(text.includes('8 внешних репозиториев, 5 организаций, 63 активных дня'), text);
  });

  test(`[${build.name}] the Markdown twin states the window in its sentence`, () => {
    // The twin carries the page's own prose and, on its own line, the
    // citation the shortcode's Markdown variant renders.
    const lines = read(HOME_MARKDOWN, build.dir).split(/\r?\n/);
    const citation = lines.filter((l) => l.startsWith('[github.com/fixture-dev]'));
    assert.deepEqual(citation, [
      '[github.com/fixture-dev](https://github.com/fixture-dev) (last 12 months): 31 commits, 9 pull requests opened, 5 merged, 8 external repositories, 5 organizations, 63 active days, B+ activity score — plus 7,934 private contributions',
    ]);
  });

  test(`[${build.name}] every current fact carries data-window="current"`, () => {
    // Every page whose card renders identity or contributed is checked, and at
    // least one must exist.
    const pages = ['index.html', RU_PAGE, HISTORY_ALL_PAGE];
    let checked = 0;
    for (const rel of pages) {
      const html = page(build.dir, rel);
      const root = element(html, 'github-profile');
      const listed = attrValue(root.openTag, 'data-sections').split(',');
      const found = sections(html);
      if (listed.includes('identity')) {
        const tenure = elementsByClass(found.identity.inner, 'github-profile__meta-item').find(
          (m) => attrValue(m.openTag, 'data-meta') === 'tenure',
        );
        assert.equal(attrValue(tenure.openTag, 'data-window'), 'current', `${rel}: tenure`);
        checked += 1;
      }
      if (listed.includes('contributed')) {
        const stats = elementsByClass(found.contributed.inner, 'github-profile__repo-stat');
        assert.ok(stats.length > 0, `${rel}: star stats render`);
        for (const stat of stats) {
          assert.equal(attrValue(stat.openTag, 'data-window'), 'current', `${rel}: star stat`);
        }
        checked += 1;
      }
      for (const token of ['orgs', 'pinned']) {
        if (!found[token]) continue;
        const list = element(found[token].inner, `github-profile__${token}`);
        assert.equal(attrValue(list.openTag, 'data-window'), 'current', `${rel}: ${token}`);
      }
    }
    assert.ok(checked >= 4, 'the pages carrying identity and contributed were checked');
  });

  test(`[${build.name}] the as-of label names the build day, as a date by default`, () => {
    const {toDay} = win();
    const {dateLabel} = probe(build.dir, QUERY_PAGE);
    const found = sections(page(build.dir));
    const labels = [
      ...elementsByClass(found.identity.inner, 'github-profile__as-of'),
      ...elementsByClass(found.languages.inner, 'github-profile__as-of'),
      ...elementsByClass(found.contributed.inner, 'github-profile__as-of'),
      ...elementsByClass(found.orgs.inner, 'github-profile__as-of'),
      ...elementsByClass(found.pinned.inner, 'github-profile__as-of'),
    ];
    // tenure, owned languages, eight star stats, orgs, pinned
    assert.equal(labels.length, 12);
    for (const label of labels) {
      const time = element(label.inner, 'github-profile__time');
      assert.ok(time, 'the date sits inside <time>');
      assert.equal(time.name, 'time');
      assert.equal(attrValue(time.openTag, 'datetime'), toDay);
      assert.equal(textOf(time.inner), dateLabel);
      assert.equal(textOf(label.inner), `as of ${dateLabel}`, 'the prefix sits outside <time>');
      assert.ok(label.inner.startsWith('as of <time'), 'prefix, one space, then <time>');
    }
    assert.deepEqual(elementsByClass(found.socials.inner, 'github-profile__as-of'), []);
    assertOutsideUnitWords(page(build.dir), 'github-profile__as-of', 'home');
  });

  test(`[${build.name}] the relative as-of label reads today, in Russian`, () => {
    const {relative} = probe(build.dir, RU_QUERY_PAGE);
    const found = sections(page(build.dir, RU_PAGE));
    const labels = elementsByClass(page(build.dir, RU_PAGE), 'github-profile__as-of');
    assert.ok(labels.length > 0);
    for (const label of labels) {
      assert.equal(textOf(label.inner), `по состоянию на ${relative['0']}`);
    }
    assert.equal(relative['0'], 'сегодня');
    assert.ok(found.orgs && found.pinned, 'the ru page renders the current-fact sections');
  });

  test(`[${build.name}] as-of="none" drops the label and keeps data-window="current"`, () => {
    const html = page(build.dir, HISTORY_ALL_PAGE);
    assert.deepEqual(elementsByClass(html, 'github-profile__as-of'), []);
    const stats = elementsByClass(sections(html).contributed.inner, 'github-profile__repo-stat');
    assert.ok(stats.length > 0);
    for (const stat of stats) assert.equal(attrValue(stat.openTag, 'data-window'), 'current');
  });

  test(`[${build.name}] one space separates a fact from its as-of label`, () => {
    const found = sections(page(build.dir));
    const tenure = elementsByClass(found.identity.inner, 'github-profile__meta-item').find(
      (m) => attrValue(m.openTag, 'data-meta') === 'tenure',
    );
    assert.match(extractedText(tenure.inner), /^\d+ years on GitHub as of /);
    assert.match(tenure.inner, /GitHub <span class="?github-profile__as-of"?>/);
    for (const stat of elementsByClass(found.contributed.inner, 'github-profile__repo-stat')) {
      assert.match(extractedText(stat.inner), /^[\d.]+k? as of /);
      assert.match(stat.inner, /[\dk] <span class="?github-profile__as-of"?>/);
    }
  });
}

test('both builds read every statement identically', () => {
  const read2 = (b) =>
    windowsOf(element(page(b.dir), 'github-profile').inner).map((n) => textOf(n.inner));
  assert.deepEqual(read2(BUILDS[1]), read2(BUILDS[0]));
});
