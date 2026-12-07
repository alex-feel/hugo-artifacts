// Which repositories the language row measures, how much of each one it
// attributes to the person, and whether the heading it carries is true of
// both answers.
//
// Two defect shapes hide in this row, and they fail independently. The first
// is SET membership: a repository once entered the aggregation on any
// contribution at all, an ISSUE included, so someone else's code was charted
// on the strength of one filed issue. The second is WEIGHT: bounding the set
// does not bound a member's size, and a repository's whole byte count stands
// in for the person's share of it. This spec holds three truths apart:
//
//   1. The DEFAULT measures repositories the person owns, whole, where a
//      repository's byte counts at least approximate what they wrote.
//   2. The opt-in that widens the set relabels the section, states its
//      period, and scales every member repository by f = min(own commits /
//      denominator, 1): the person's own commits in the period (the same count
//      the headline shows) over the repository's default-branch commits in the
//      same period.
//   3. Neither scope counts a repository whose only contribution was an
//      issue, and a member with NO usable denominator is excluded rather than
//      summed unweighted.
//
// The fixture is built so that none of these can pass by accident.
// mega-org/monolith is ten times the size of everything the person owns put
// together, at 4 own commits of 4143, so a path that admits its bytes
// unweighted tops the row with Go. issue-only-org/tracker is 4,000,000 bytes of
// Kotlin, a language present in no other repository, and has no commit in the
// period, so "Kotlin is absent" is an exact fact about set membership. And
// solo-maintainer/gadget answers with a null defaultBranchRef, so its
// 60,000 bytes of TypeScript must leave the owned share untouched.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  WORKED_IN_PAGE,
  WORKED_IN_ALL_PAGE,
  attrValue,
  cannedProfile,
  decodeEntities,
  element,
  languageRow,
  page,
  textOf,
} from './helpers.js';

const fixture = cannedProfile();
// The worked-in answers over the last 12 months, the period of WORKED_IN.
const code = fixture.raw.responses.codeRepositories.window;
const codeAll = fixture.raw.responses.codeRepositories.all;

// The two rows the fixture publishes, each as [language, rendered share] in
// the order the row lists them.
const OWNED = [
  ['Python', '40.0'],
  ['TypeScript', '25.0'],
  ['Go', '15.0'],
  ['HTML', '9.6'],
  ['Shell', '5.0'],
  ['CSS', '3.2'],
  ['Lua', '2.2'],
  ['HCL', '0.0'],
];

// Weighted corpus: 1,000,000 owned bytes at weight 1, plus each member at its
// own commits in the period over its default-branch commits in the period:
// toolkit 11/2000, docs-site 3/100, pipeline 1/30, rebase-lab 1/50, parser
// 3/60 and monolith 4/4143, each language's bytes rounded after weighting.
// gadget has no denominator and is excluded. Total 1,016,676 bytes; Zig (800)
// falls under the top-eight cap behind Rust (3,515).
const WORKED_IN = [
  ['Python', '39.4'],
  ['TypeScript', '24.6'],
  ['Go', '15.8'],
  ['HTML', '9.5'],
  ['Shell', '4.9'],
  ['CSS', '3.2'],
  ['Lua', '2.1'],
  ['Rust', '0.3'],
];

const SCOPES = [
  {
    scope: 'owned',
    rel: 'index.html',
    expected: OWNED,
    label: 'Languages by code volume',
    attribution: 'repository',
  },
  {
    scope: 'worked-in',
    rel: WORKED_IN_PAGE,
    expected: WORKED_IN,
    label: 'Languages in repositories worked in',
    attribution: 'authorship-weighted',
  },
];

function row(dir, rel) {
  const found = languageRow(dir, rel);
  assert.ok(found, `no language row published in ${rel} under ${dir}`);
  return found;
}

function attr(openTag, name) {
  const value = attrValue(openTag, name);
  assert.ok(value, `the element must carry ${name}: ${openTag}`);
  return value;
}

const languagesOf = (repo) => code[repo].languages.edges.map((e) => e.node.name);

for (const build of BUILDS) {
  for (const {scope, rel, expected, label, attribution} of SCOPES) {
    test(`[${build.name}] the ${scope} row measures the repositories it names`, () => {
      const {items} = row(build.dir, rel);
      assert.deepEqual(
        items.map((i) => [i.name, i.pct]),
        expected,
      );
      for (const item of items) {
        assert.equal(item.text, `${item.pct}%`);
      }
    });

    test(`[${build.name}] the ${scope} row says which question it answers`, () => {
      const {list, title} = row(build.dir, rel);
      assert.equal(attr(list.openTag, 'data-language-scope'), scope);
      assert.equal(attr(list.openTag, 'data-language-attribution'), attribution);
      const ariaMatch = /aria-label="([^"]*)"/.exec(list.openTag);
      assert.ok(ariaMatch, `the list must carry an aria-label: ${list.openTag}`);
      assert.equal(decodeEntities(ariaMatch[1]), label);
      assert.ok(title, 'the section must carry a visible title');
      assert.equal(textOf(title.inner), label);
    });

    test(`[${build.name}] the ${scope} row counts no issue-only repository`, () => {
      const {items} = row(build.dir, rel);
      const issues = fixture.user.contributionsCollection.issueContributionsByRepository;
      const commits = fixture.user.contributionsCollection.commitContributionsByRepository;
      assert.ok(
        issues.some((e) => e.repository.nameWithOwner === 'issue-only-org/tracker'),
        'the fixture must carry an issue-only external repository',
      );
      assert.ok(
        !commits.some((e) => e.repository.nameWithOwner === 'issue-only-org/tracker'),
        'with no commit in the period',
      );
      assert.equal(
        issues.find((e) => e.repository.nameWithOwner === 'issue-only-org/tracker').repository
          .primaryLanguage.name,
        'Kotlin',
      );
      assert.ok(!Object.hasOwn(code, 'issue-only-org/tracker'), 'and nothing canned to request');
      assert.ok(!Object.hasOwn(codeAll, 'issue-only-org/tracker'), 'over any period');
      assert.ok(
        !items.some((i) => i.name === 'Kotlin'),
        `Kotlin reached the ${scope} row, so a repository whose only contribution was an issue was counted as code`,
      );
    });
  }

  test(`[${build.name}] the worked-in row states the period its weights cover`, () => {
    const section = element(page(build.dir, WORKED_IN_PAGE), 'github-profile__section--languages');
    const statement = element(section.inner, 'github-profile__window');
    assert.ok(statement, 'the worked-in row carries a window statement');
    assert.equal(statement.name, 'p');
    assert.equal(attrValue(statement.openTag, 'data-window'), 'year');
    assert.equal(textOf(statement.inner), 'last 12 months');
    assert.equal(element(section.inner, 'github-profile__as-of'), null, 'and no as-of label');
  });

  test(`[${build.name}] a dominant external repository counts only the person's share of it`, () => {
    // One external repository larger than everything the person owns put
    // together, where the person's own commits in the period are 4 of 4143:
    // weighted, its Go moves the row from 15.0% to 15.8%; summed whole it would
    // out-byte the entire corpus.
    const owned = row(build.dir, 'index.html').items;
    const workedIn = row(build.dir, WORKED_IN_PAGE).items;
    const monolithBytes = code['mega-org/monolith'].languages.edges.reduce((s, e) => s + e.size, 0);
    const ownedBytes = fixture.user.repositories.nodes.reduce(
      (sum, n) => sum + n.languages.edges.reduce((s, e) => s + e.size, 0),
      0,
    );
    assert.ok(monolithBytes > ownedBytes * 10, 'the monolith is an order of magnitude larger');
    assert.equal(code['mega-org/monolith'].defaultBranchRef.target.denominator.totalCount, 4143);
    assert.equal(owned.find((i) => i.name === 'Go').pct, '15.0');
    assert.equal(workedIn.find((i) => i.name === 'Go').pct, '15.8');
    assert.equal(owned[0].name, 'Python', 'the default row is topped by what the person writes');
    assert.equal(workedIn[0].name, 'Python', 'and so is the widened row');
  });

  test(`[${build.name}] a language only members carry marks the widened set`, () => {
    // Rust comes from toolkit, parser and monolith, none of them owned.
    const owned = row(build.dir, 'index.html').items;
    const workedIn = row(build.dir, WORKED_IN_PAGE).items;
    assert.ok(languagesOf('fixture-labs/toolkit').includes('Rust'));
    assert.equal(workedIn.find((i) => i.name === 'Rust')?.pct, '0.3');
    assert.ok(!owned.some((i) => i.name === 'Rust'), 'and its absence marks the default one');
  });

  test(`[${build.name}] a member with no usable denominator is excluded, never summed unweighted`, () => {
    // gadget is a member (two own commits in #3) whose answer carries a null
    // defaultBranchRef: no denominator, so no weight, so exclusion. Summed
    // whole, its 60,000 bytes would lift TypeScript from 24.6% to 28.8%.
    assert.equal(code['solo-maintainer/gadget'].defaultBranchRef, null);
    assert.deepEqual(languagesOf('solo-maintainer/gadget'), ['TypeScript']);
    const workedIn = row(build.dir, WORKED_IN_PAGE).items;
    assert.equal(workedIn.find((i) => i.name === 'TypeScript').pct, '24.6');
  });
}

// The worked-in row over every contribution year. Its members are the window's
// plus old-org/legacy (3 own commits, all in the earliest year), and every weight divides
// the person's own commits over all those years by the repository's
// default-branch commits over the same years: toolkit 11/2600, docs-site
// 3/150, pipeline 1/30, rebase-lab 1/50, parser 3/90, monolith 4/9000 and
// legacy 3/6, gadget again excluded. Total 1,034,686 bytes; legacy's 25,000
// bytes of Erlang enter the top eight and Rust (2,200) falls out. A request
// carrying the window's start date would ask for the window's denominators,
// which hold no legacy answer, so the seam fails the build on it.
const WORKED_IN_ALL = [
  ['Python', '38.7'],
  ['TypeScript', '24.2'],
  ['Go', '15.0'],
  ['HTML', '9.3'],
  ['Shell', '4.8'],
  ['CSS', '3.1'],
  ['Erlang', '2.4'],
  ['Lua', '2.1'],
];

test('the all-history worked-in answers carry all-time denominators', () => {
  assert.ok(Object.hasOwn(codeAll, 'old-org/legacy'), 'old-org/legacy is a member over all years');
  assert.ok(!Object.hasOwn(code, 'old-org/legacy'), 'and none over the last 12 months');
  for (const [repo, answer] of Object.entries(codeAll)) {
    if (typeof answer === 'string' || answer.defaultBranchRef === null) continue;
    const window = code[repo];
    if (!window) continue;
    assert.ok(
      answer.defaultBranchRef.target.denominator.totalCount >=
        window.defaultBranchRef.target.denominator.totalCount,
      `${repo}: a default branch holds at least as many commits over every year as over the last 12 months`,
    );
  }
});

for (const build of BUILDS) {
  test(`[${build.name}] the worked-in row over every contribution year weighs every year`, () => {
    const {list, items} = row(build.dir, WORKED_IN_ALL_PAGE);
    assert.equal(attr(list.openTag, 'data-language-scope'), 'worked-in');
    assert.deepEqual(
      items.map((i) => [i.name, i.pct]),
      WORKED_IN_ALL,
    );
    const section = element(
      page(build.dir, WORKED_IN_ALL_PAGE),
      'github-profile__section--languages',
    );
    const statement = element(section.inner, 'github-profile__window');
    assert.equal(attrValue(statement.openTag, 'data-window'), 'all');
    assert.equal(textOf(statement.inner), 'all time');
  });
}
