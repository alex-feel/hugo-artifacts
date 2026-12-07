// One counting principle for every number: the person's own created work over
// the period.
//
// The commit count is the commits the person authored inside the pull
// requests they opened in the period, whatever state those pull requests are
// in, plus their default-branch commits in the period that no pull request of
// theirs contains: a direct push, a commit landed through somebody else's pull
// request, a merge commit they made on somebody else's pull request. Commits
// other authors added to their pull requests are not theirs. The rollup
// splits the same count by owner, beside the pull requests opened, issues
// opened and reviews submitted in the period, so no row and no headline can
// show fewer commits than the pull requests that carry them.
//
// The fixture is cut so each part of that rule moves a number: #101, #102 and
// #3 carry commits by other authors; #102 has a second commit page; toolkit's
// history holds a direct push, a commit through maintainer-a's pull request
// and a merge commit on one, beside a squash of the person's own #101, and a
// commit of #101 itself that landed through maintainer-b's pull request, which
// GitHub names alone but which #101 already counts; and fixture-dev/toolbelt
// is the person's own repository.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  RU_PAGE,
  WIDE_PAGE,
  LANDED_PAGE,
  LANDED_CONTRIBUTED_PAGE,
  MIXED_PAGE,
  citations,
  attrValue,
  cannedProfile,
  element,
  elementsByClass,
  languageRow,
  page,
  textOf,
} from './helpers.js';

const {raw} = cannedProfile();
const R = raw.responses;

// fixture-stacked opened #22 from the branch of its #21, so both pull requests
// carry the same two commits of theirs.
const STACKED_PAGE = 'stacked/index.html';

// Rollup rows in order: [owner, commits, pull requests, issues, reviews, total].
const ROWS = [
  ['fixture-labs', 14, 3, 18, 96, 131],
  ['open-fixture', 4, 2, 4, 22, 32],
  ['mega-org', 4, 1, 0, 0, 5],
  ['solo-maintainer', 2, 1, 0, 0, 3],
  ['another-org', 1, 1, 0, 0, 2],
  ['issue-only-org', 0, 0, 1, 0, 1],
];

function metric(html, name) {
  const found = elementsByClass(
    element(html, 'github-profile__section--headline').inner,
    'github-profile__metric',
  ).find((m) => attrValue(m.openTag, 'data-metric') === name);
  return found ? Number(attrValue(found.openTag, 'data-raw')) : null;
}

function rows(html) {
  const list = element(html, 'github-profile__org-rollup');
  return elementsByClass(list.inner, 'github-profile__org-roll').map((r) => [
    attrValue(r.openTag, 'data-org'),
    ...['commits', 'prs', 'issues', 'reviews', 'total'].map((k) =>
      Number(attrValue(r.openTag, `data-${k}`)),
    ),
  ]);
}

const prNodes = () =>
  Object.values(R.pullRequests['fixture-dev'].window).flatMap(
    (p) => p.data.user.contributionsCollection.pullRequestContributions.nodes,
  );

test('the fixture carries every case the rule decides', () => {
  // Anti-vacuity: each case below must exist in the data, or the exact numbers
  // that follow would hold for an implementation that ignores it.
  const authorsOf = (n) => n.pullRequest.commits.nodes.map((c) => c.commit.author.user.login);
  const others = prNodes().filter((n) => authorsOf(n).some((a) => a !== 'fixture-dev'));
  assert.deepEqual(others.map((n) => n.pullRequest.number).sort(), [101, 102, 3].sort());
  assert.ok(prNodes().some((n) => n.pullRequest.commits.pageInfo.hasNextPage));
  const toolkit = R.history.window['fixture-labs/toolkit'][''].defaultBranchRef.target.history;
  const assoc = toolkit.nodes.map((n) => n.associatedPullRequests.nodes.map((p) => p.author.login));
  assert.deepEqual(assoc, [
    [],
    ['fixture-dev'],
    ['maintainer-a'],
    ['maintainer-a'],
    ['maintainer-b'],
  ]);
  // The last of them is one of #101's own commits.
  const pr101 = prNodes().find((n) => n.pullRequest.number === 101).pullRequest;
  const ownOids = pr101.commits.nodes
    .filter((c) => c.commit.author.user.login === 'fixture-dev')
    .map((c) => c.commit.oid);
  assert.ok(ownOids.includes(toolkit.nodes.at(-1).oid));
  // And the last commit of toolkit's second history page is one of the
  // person's commits on #102's second commit page.
  const later =
    R.history.window['fixture-labs/toolkit']['h-toolkit-1'].defaultBranchRef.target.history.nodes;
  assert.deepEqual(later.at(-1).associatedPullRequests.nodes, [{author: {login: 'maintainer-b'}}]);
  const page2Oids = R.pullRequestCommits['fixture-labs/toolkit#102'][
    'c-102-1'
  ].pullRequest.commits.nodes
    .filter((c) => c.commit.author.user.login === 'fixture-dev')
    .map((c) => c.commit.oid);
  assert.ok(page2Oids.includes(later.at(-1).oid));
  assert.ok(
    prNodes().some((n) => !n.pullRequest.merged) && prNodes().some((n) => n.pullRequest.merged),
    'pull requests in more than one state',
  );
  // fixture-landed's commit list names a repository whose only commit in the
  // period is tied to one of the person's own pull requests.
  const landed = R.snapshot['fixture-landed'].data.byRepo.contributionsCollection;
  assert.deepEqual(
    landed.commitContributionsByRepository.map((e) => e.repository.nameWithOwner),
    ['landed-org/active', 'relic-org/relic'],
  );
  const relic = R.history.window['relic-org/relic'][''].defaultBranchRef.target.history.nodes;
  assert.deepEqual(
    relic.map((n) => n.associatedPullRequests.nodes.map((p) => p.author.login)),
    [['fixture-landed']],
  );
});

test('the stacked profile carries commits two of its pull requests contain', () => {
  // Anti-vacuity: the person's own commits of fixture-stacked's pull requests,
  // by object id. Two of the three sit in both pull requests, so counting each
  // pull request's own commits gives five where the distinct commits are three.
  const nodes =
    R.pullRequests['fixture-stacked'].window[''].data.user.contributionsCollection
      .pullRequestContributions.nodes;
  const holders = new Map();
  let perPullRequest = 0;
  for (const {pullRequest} of nodes) {
    for (const {commit} of pullRequest.commits.nodes) {
      if (commit.author.user.login !== 'fixture-stacked') continue;
      perPullRequest += 1;
      const name = `${pullRequest.repository.nameWithOwner}#${pullRequest.number}`;
      holders.set(commit.oid, [...(holders.get(commit.oid) ?? []), name]);
    }
  }
  assert.equal(holders.size, 3, 'three distinct commits of their own');
  assert.equal(perPullRequest, 5, 'five when each pull request counts its own');
  assert.deepEqual(
    [...holders.values()].filter((prs) => prs.length > 1),
    [
      ['stack-org/engine#21', 'stack-org/engine#22'],
      ['stack-org/engine#21', 'stack-org/engine#22'],
    ],
    'two commits in two pull requests of one external organization repository',
  );
});

for (const build of BUILDS) {
  test(`[${build.name}] the rollup rows count the person's own work per owner`, () => {
    assert.deepEqual(rows(page(build.dir)), ROWS);
  });

  test(`[${build.name}] no row and no headline shows fewer commits than pull requests`, () => {
    for (const [owner, commits, prs] of rows(page(build.dir))) {
      assert.ok(commits >= prs, `${owner}: ${commits} commits against ${prs} pull requests`);
    }
    const html = page(build.dir);
    assert.ok(metric(html, 'commits') >= metric(html, 'prs'));
  });

  test(`[${build.name}] the headline counts own commits, the own repository included`, () => {
    const html = page(build.dir);
    // 23 own commits in the nine pull requests plus 8 default-branch commits
    // outside them. The rows carry 25 of them; the other 6 are in the
    // person's own repository, which forms no row.
    assert.equal(metric(html, 'commits'), 31);
    const rowCommits = rows(html).reduce((sum, r) => sum + r[1], 0);
    assert.equal(rowCommits, 25);
    assert.ok(!rows(html).some(([owner]) => owner === 'fixture-dev'), 'no row for the person');
    assert.equal(metric(html, 'prs'), 9);
    assert.equal(metric(html, 'external-repos'), 8);
    assert.equal(metric(html, 'external-orgs'), 5);
  });

  test(`[${build.name}] a commit of their own pull request counts once, whichever pull request landed it`, () => {
    // One of #101's own commits, and one of #102's on its second commit page,
    // also landed on toolkit's default branch through maintainer-b's pull
    // request. GitHub associates those history commits with maintainer-b's
    // pull request alone, so only their object ids show that #101 and #102
    // contain them: fixture-labs carries 14 commits and the headline 31, where
    // counting either again would add one to both.
    const html = page(build.dir);
    assert.equal(rows(html)[0][0], 'fixture-labs');
    assert.equal(rows(html)[0][1], 14);
    assert.equal(metric(html, 'commits'), 31);
  });

  test(`[${build.name}] a commit two of their pull requests contain counts once`, () => {
    // #22 carries #21's two commits beside its own third. The headline, the
    // Markdown sentence, stack-org's row and the worked-in weight of
    // stack-org/engine (3 of its 6 default-branch commits against the 1,000
    // bytes of Go the person owns) count three commits; counting each pull
    // request's own commits would show five, and Rust at 45.4%.
    const html = page(build.dir, STACKED_PAGE);
    assert.equal(metric(html, 'commits'), 3);
    assert.equal(metric(html, 'prs'), 2);
    assert.deepEqual(rows(html), [['stack-org', 3, 2, 0, 0, 5]]);
    assert.deepEqual(
      languageRow(build.dir, STACKED_PAGE).items.map((i) => [i.name, i.pct]),
      [
        ['Go', '66.7'],
        ['Rust', '33.3'],
      ],
    );
    assert.deepEqual(citations(build.dir, 'stacked/index.md', 'fixture-stacked'), [
      '[github.com/fixture-stacked](https://github.com/fixture-stacked) (last 12 months): 3 commits, 2 pull requests opened, 1 external repository, 1 organization, 0 active days',
    ]);
  });

  test(`[${build.name}] the merged count is an addition, shown only when asked for`, () => {
    // Five of the nine pull requests opened in the period were merged; the
    // number of pull requests opened stays beside it.
    assert.equal(metric(page(build.dir), 'prs-merged'), 5);
    assert.equal(metric(page(build.dir), 'prs'), 9);
    assert.equal(metric(page(build.dir, RU_PAGE), 'prs-merged'), null, 'off on the ru page');
    assert.equal(metric(page(build.dir, RU_PAGE), 'prs'), 9);
    // Never a rollup row stat.
    const list = element(page(build.dir), 'github-profile__org-rollup');
    assert.ok(!list.outer.includes('prs-merged'));
  });

  test(`[${build.name}] a card showing the rollup without the headline still counts every row's commits`, () => {
    // limits-off renders the rollup and the contributed list alone. The rollup
    // needs the work requests as much as the headline does, so every row
    // carries its commits, in data-commits and in its visible commit stat.
    // no-work/, whose sections need no work request, forbids them instead.
    const html = page(build.dir, 'limits-off/index.html');
    assert.equal(element(html, 'github-profile__section--headline'), null, 'no headline here');
    assert.deepEqual(rows(html), ROWS);
    const list = element(html, 'github-profile__org-rollup');
    for (const row of elementsByClass(list.inner, 'github-profile__org-roll')) {
      const commits = Number(attrValue(row.openTag, 'data-commits'));
      const stat = elementsByClass(row.inner, 'github-profile__org-roll-stat').find(
        (s) => attrValue(s.openTag, 'data-metric') === 'commits',
      );
      if (commits > 0) {
        assert.ok(stat, `${attrValue(row.openTag, 'data-org')} shows its commit stat`);
        assert.match(textOf(stat.inner).trim(), new RegExp(`^${commits} commits?$`));
      } else {
        assert.equal(stat, undefined, 'a zero count shows no stat');
      }
    }
  });

  test(`[${build.name}] a repository the person created nothing in during the period counts nowhere`, () => {
    // fixture-landed's commit list names landed-org/active (one direct push)
    // and relic-org/relic, whose one landed commit belongs to a pull request
    // opened before the period. The headline, the rollup and the contributed
    // list agree on landed-org/active alone.
    const html = page(build.dir, LANDED_PAGE);
    assert.equal(metric(html, 'commits'), 1);
    assert.equal(metric(html, 'external-repos'), 1);
    assert.equal(metric(html, 'external-orgs'), 1);
    assert.deepEqual(rows(html), [['landed-org', 1, 0, 0, 0, 1]]);
    const contributed = element(html, 'github-profile__contributed');
    assert.equal(attrValue(contributed.openTag, 'data-total'), '1');
    assert.ok(contributed.inner.includes('landed-org/active'));
    const card = element(html, 'github-profile').outer;
    assert.ok(card.includes('landed-org'), 'the card names landed-org');
    assert.ok(!card.includes('relic-org'), 'relic-org appears nowhere on the card');
  });

  test(`[${build.name}] a contributed list rendered alone rests on the same own-commit counts`, () => {
    // landed-contributed renders the contributed list and nothing else. Its
    // membership for a repository GitHub lists only for its commits rests on
    // the person's own commits there in the period, so the card sends the work
    // requests as the headline does and names landed-org/active alone; a card
    // that skipped them would have no count to decide relic-org/relic by.
    const html = page(build.dir, LANDED_CONTRIBUTED_PAGE);
    const root = element(html, 'github-profile');
    assert.equal(attrValue(root.openTag, 'data-sections'), 'contributed');
    const contributed = element(html, 'github-profile__contributed');
    assert.ok(contributed, 'the contributed list renders');
    assert.equal(attrValue(contributed.openTag, 'data-total'), '1');
    assert.deepEqual(
      elementsByClass(contributed.inner, 'github-profile__repo').map((r) =>
        attrValue(r.openTag, 'data-repo'),
      ),
      ['landed-org/active'],
    );
    assert.ok(!root.outer.includes('relic-org'), 'relic-org appears nowhere on the card');
  });

  test(`[${build.name}] a footprint counts the repositories a complete commit count decides`, () => {
    // fixture-mixed's commit list names mixed-org/kept, mixed-org/paged and
    // mixed-org/relic and no other list does; with every commit count
    // complete, the first two belong beside other-org/tracker, which an issue
    // and a pull request decide, and mixed-org/relic, holding none of the
    // person's commits in the period, belongs nowhere. This is the card the
    // failure build's mixed- pages leave incomplete.
    const html = page(build.dir, MIXED_PAGE);
    assert.equal(metric(html, 'commits'), 104);
    assert.equal(metric(html, 'prs'), 1);
    assert.equal(metric(html, 'external-repos'), 3);
    assert.equal(metric(html, 'external-orgs'), 2);
    const contributed = element(html, 'github-profile__contributed');
    assert.equal(attrValue(contributed.openTag, 'data-total'), '3');
    assert.deepEqual(
      elementsByClass(contributed.inner, 'github-profile__repo').map((r) =>
        attrValue(r.openTag, 'data-repo'),
      ),
      ['mixed-org/kept', 'mixed-org/paged', 'other-org/tracker'],
    );
    assert.deepEqual(citations(build.dir, 'mixed/index.md', 'fixture-mixed'), [
      '[github.com/fixture-mixed](https://github.com/fixture-mixed) (last 12 months): 104 commits, 1 pull request opened, 3 external repositories, 2 organizations, 0 active days',
    ]);
  });

  test(`[${build.name}] a history that needs two requests is counted whole`, () => {
    // Eleven repositories with one push each, ten per history request: 11
    // only when both requests were sent and decoded.
    const html = page(build.dir, WIDE_PAGE);
    assert.equal(metric(html, 'commits'), 11);
    assert.equal(metric(html, 'external-repos'), 11);
    assert.equal(metric(html, 'external-orgs'), 1);
  });
}
