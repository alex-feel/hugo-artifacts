/* global Buffer */
// The GraphQL requests the module builds, and the window they carry, asserted
// from a build that actually produced them.
//
// This suite is offline: the fixture's seam answers each request from canned
// data and never checks most of the fields it selects, and every other
// assertion here reads canned data that a person maintains by hand -- so a
// query that stopped asking for the right thing would leave the entire suite
// green. The query-shape page publishes the bodies build-query.html returns,
// for fixed inputs, and this spec reads them.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BUILDS, QUERY_PAGE, cannedProfile, page} from './helpers.js';

// The published attribute, decoded. Base64 because the value is JSON: nothing
// between the partial's return and this string can have escaped, minified or
// re-quoted it.
function published(dir, name) {
  const html = page(dir, QUERY_PAGE);
  const match = new RegExp(`${name}="?([A-Za-z0-9+/=]+)"?`).exec(html);
  assert.ok(match, `the query-shape page must publish ${name}`);
  return Buffer.from(match[1], 'base64').toString('utf8');
}

const body = (dir, name) => JSON.parse(published(dir, name));

// The balanced-brace block that follows `head` in the query text. Written as a
// scanner rather than a pattern because the thing under test is often what a
// block does NOT contain, and a non-greedy pattern would stop at the first
// inner brace and report any block as clean. The head must include the
// field's closing parenthesis, or the search lands on the first brace of an
// ARGUMENT object such as orderBy: {...}.
function blockAfter(query, head) {
  assert.ok(head.endsWith(')'), `blockAfter needs the whole field call, ending at ')': ${head}`);
  const at = query.indexOf(head);
  assert.ok(at !== -1, `the query must contain ${head}`);
  const open = query.indexOf('{', at + head.length);
  assert.ok(open !== -1, `${head} must be followed by a selection set`);
  let depth = 0;
  for (let i = open; i < query.length; i += 1) {
    if (query[i] === '{') depth += 1;
    else if (query[i] === '}') {
      depth -= 1;
      if (depth === 0) return query.slice(open, i + 1);
    }
  }
  throw new Error(`unbalanced selection set after ${head}`);
}

// The variables an operation declares, read off its header. GitHub rejects a
// declared variable the query never reads ("Variable $x is declared by
// anonymous query but not used"), so every declaration must be used, every
// use declared, and every declared variable must travel in the variables map.
function assertVariablesBalanced({query, variables}, what) {
  const header = /^query \w+\(([^)]*)\)/.exec(query);
  assert.ok(header, `${what}: the operation declares its variables`);
  const declared = [...header[1].matchAll(/\$(\w+):/g)].map((m) => m[1]).sort();
  const rest = query.slice(header[0].length);
  const used = [...new Set([...rest.matchAll(/\$(\w+)/g)].map((m) => m[1]))].sort();
  assert.deepEqual(used, declared, `${what}: declared and used variables differ`);
  assert.deepEqual(Object.keys(variables).sort(), declared, `${what}: the variables map differs`);
}

// The window every request covers: a pure function of the build day, so the
// query-shape page publishes it for fixed days and the exact strings are
// pinned whatever day the suite runs. The day is added before the year is
// subtracted, so a window ending on a leap day keeps 366 days.
const WINDOWS = {
  'year-2026-12-06': ['2025-12-07', '2026-12-06'],
  'year-2028-02-28': ['2027-03-01', '2028-02-28'],
  'year-2028-02-29': ['2027-03-01', '2028-02-29'],
  'year-2029-02-28': ['2028-03-01', '2029-02-28'],
  'year-2026-03-01': ['2025-03-02', '2026-03-01'],
};
const FROM = '2025-12-07T00:00:00Z';
const TO = '2026-12-06T23:59:59Z';

const DAY_MS = 86400000;
const spanDays = (fromDay, toDay) =>
  (Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS + 1;

const BY_REPO_LISTS = [
  'commitContributionsByRepository',
  'issueContributionsByRepository',
  'pullRequestContributionsByRepository',
  'pullRequestReviewContributionsByRepository',
];

for (const build of BUILDS) {
  test(`[${build.name}] the window is the 12 months of UTC days ending on the build day`, () => {
    const windows = body(build.dir, 'data-windows');
    for (const [key, [fromDay, toDay]] of Object.entries(WINDOWS)) {
      assert.deepEqual(
        windows[key],
        {
          fromDay,
          toDay,
          from: `${fromDay}T00:00:00Z`,
          to: `${toDay}T23:59:59Z`,
          history: 'year',
          year: Number(toDay.slice(0, 4)),
        },
        `the window for ${key.slice(5)}`,
      );
      // The span GitHub accepts: 365 or 366 whole days, never more than a year.
      assert.ok(
        [365, 366].includes(spanDays(fromDay, toDay)),
        `${key} spans ${spanDays(fromDay, toDay)} days`,
      );
    }
    // The leap-day window is the one that loses a day when the year is
    // subtracted before the day is added.
    assert.equal(spanDays(...WINDOWS['year-2028-02-29']), 366);
  });

  test(`[${build.name}] the all-time window carries the same 12-month fields`, () => {
    const windows = body(build.dir, 'data-windows');
    assert.deepEqual(windows['all-2026-12-06'], {
      ...windows['year-2026-12-06'],
      history: 'all',
    });
  });

  test(`[${build.name}] the build day is the build's own UTC date, and the window ends on it`, () => {
    const html = page(build.dir, QUERY_PAGE);
    const buildDay = /data-build-day="?(\d{4}-\d{2}-\d{2})"?/.exec(html)?.[1];
    const pageDay = /data-page-day="?(\d{4}-\d{2}-\d{2})"?/.exec(html)?.[1];
    assert.ok(buildDay, 'the query-shape page publishes the build day');
    assert.equal(buildDay, pageDay, 'the build day is the UTC date the build read off its clock');
    const window = body(build.dir, 'data-build-window');
    assert.equal(window.toDay, buildDay, 'the window ends on the build day');
    assert.equal(window.to, `${buildDay}T23:59:59Z`);
    assert.ok([365, 366].includes(spanDays(window.fromDay, window.toDay)));
  });

  test(`[${build.name}] the snapshot covers the window and carries the login as a variable`, () => {
    const snapshot = body(build.dir, 'data-snapshot-query');
    assert.deepEqual(snapshot.variables, {login: 'fixture-dev', from: FROM, to: TO});
    assert.match(
      snapshot.query,
      /^query GitHubProfileSnapshot\(\$login: String!, \$from: DateTime!, \$to: DateTime!\)/,
    );
    assertVariablesBalanced(snapshot, 'snapshot');
    assert.ok(
      !snapshot.query.includes('fixture-dev'),
      'the login must reach the API as a variable, never spliced into the query text',
    );
    // Both aliased contributionsCollection fields carry the window: the core
    // totals and calendar, and the by-repository lists.
    assert.equal(
      (snapshot.query.match(/contributionsCollection\(from: \$from, to: \$to\)/g) ?? []).length,
      2,
    );
    assert.ok(!/contributionsCollection\s*\{/.test(snapshot.query), 'no unwindowed collection');
  });

  test(`[${build.name}] the snapshot asks only for what the card shows`, () => {
    const {query} = body(build.dir, 'data-snapshot-query');
    const core = blockAfter(query, 'core: user(login: $login)');
    assert.match(core, /\bid\b/, 'the core user block requests the global node id');
    for (const gone of [
      'repositoriesContributedTo',
      'codeContributedTo',
      'totalCommitContributions',
      'totalRepositoryContributions',
      'startedAt',
      'endedAt',
      'firstDay',
    ]) {
      assert.ok(!query.includes(gone), `the snapshot no longer requests ${gone}`);
    }
    // The grid's cells carry their weekday: an explicit window starts on any
    // weekday, so the first and last week are short.
    assert.ok(
      core.includes('contributionDays { date weekday contributionCount contributionLevel }'),
    );
    // The owned repositories carry the default language row, forks excluded.
    const owned = blockAfter(
      query,
      'repositories(first: 100, ownerAffiliations: [OWNER], isFork: false, orderBy: {field: STARGAZERS, direction: DESC})',
    );
    assert.ok(owned.includes('languages('), 'owned repositories carry the default row');
  });

  test(`[${build.name}] the by-repository lists carry repository details and no heavy fields`, () => {
    const {query} = body(build.dir, 'data-snapshot-query');
    const byRepo = blockAfter(query, 'byRepo: user(login: $login)');
    for (const list of BY_REPO_LISTS) {
      const block = blockAfter(byRepo, `${list}(maxRepositories: 100)`);
      assert.ok(block.includes('repository { ...RepoFields }'), `${list} spreads RepoFields`);
      assert.ok(block.includes('contributions(first: 1) { totalCount }'));
    }
    // Language bytes and history counts are what made the yearly lists time
    // out; the worked-in row asks for them separately.
    assert.ok(!byRepo.includes('languages('), 'no language bytes in the lists');
    assert.ok(!byRepo.includes('history('), 'no history count in the lists');
    assert.ok(
      query.includes(
        'fragment RepoFields on Repository { nameWithOwner description url stargazerCount primaryLanguage { name } owner { login __typename avatarUrl(size: 64) } }',
      ),
      'the fragment carries the details the contributed list, the footprint and the rollup read',
    );
  });

  test(`[${build.name}] the yearly requests come in chunks of four, the current year ending on the build day`, () => {
    for (const [name, op] of [
      ['data-year-totals-queries', 'GitHubProfileYearTotals'],
      ['data-year-lists-queries', 'GitHubProfileYearLists'],
    ]) {
      const bodies = body(build.dir, name).map((b) => JSON.parse(b));
      assert.equal(bodies.length, 2, `${op}: seven years make two requests`);
      const years = bodies.map((b) => [...b.query.matchAll(/\by(\d{4}):/g)].map((m) => +m[1]));
      assert.deepEqual(years, [
        [2020, 2021, 2022, 2023],
        [2024, 2025, 2026],
      ]);
      for (const b of bodies) {
        assert.match(b.query, new RegExp(`^query ${op}\\(\\$login: String!\\)`));
        assert.deepEqual(b.variables, {login: 'fixture-dev'});
        assertVariablesBalanced(b, op);
      }
      const all = bodies.map((b) => b.query).join('\n');
      for (const year of [2020, 2021, 2022, 2023, 2024, 2025]) {
        assert.ok(
          all.includes(
            `y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z")`,
          ),
          `${op}: ${year} spans exactly that calendar year`,
        );
      }
      assert.ok(
        all.includes(`y2026: contributionsCollection(from: "2026-01-01T00:00:00Z", to: "${TO}")`),
        `${op}: the build day's year ends on the build day, not on December 31`,
      );
      assert.ok(!all.includes('y2027'), `${op}: no year after the build day's`);
    }
    const [totals] = body(build.dir, 'data-year-totals-queries').map((b) => JSON.parse(b));
    const [lists] = body(build.dir, 'data-year-lists-queries').map((b) => JSON.parse(b));
    assert.ok(totals.query.includes('contributionCalendar'), 'the totals carry the calendars');
    assert.ok(!totals.query.includes('ContributionsByRepository'), 'and no list');
    assert.ok(!lists.query.includes('contributionCalendar'), 'the lists carry no calendar');
    for (const list of BY_REPO_LISTS) {
      assert.ok(lists.query.includes(`${list}(maxRepositories: 100)`), `the lists carry ${list}`);
    }
    assert.ok(!lists.query.includes('languages('), 'and no language bytes');
  });

  test(`[${build.name}] a pull-request page carries the window and declares a cursor only when it has one`, () => {
    const page1 = body(build.dir, 'data-pr-page1-query');
    const page2 = body(build.dir, 'data-pr-page2-query');
    const year2024 = body(build.dir, 'data-pr-2024-query');
    assert.match(
      page1.query,
      /^query GitHubProfilePullRequests\(\$login: String!, \$from: DateTime!, \$to: DateTime!\)/,
    );
    assert.deepEqual(page1.variables, {login: 'fixture-dev', from: FROM, to: TO});
    assert.ok(page1.query.includes('pullRequestContributions(first: 100)'));
    assert.ok(!page1.query.includes('$after'), 'a first page declares no cursor');
    assert.match(page2.query, /\$after: String!\)/);
    assert.ok(page2.query.includes('pullRequestContributions(first: 100, after: $after)'));
    assert.deepEqual(page2.variables, {login: 'fixture-dev', from: FROM, to: TO, after: 'x'});
    assert.deepEqual(year2024.variables, {
      login: 'fixture-dev',
      from: '2024-01-01T00:00:00Z',
      to: '2024-12-31T23:59:59Z',
    });
    for (const [b, what] of [
      [page1, 'page 1'],
      [page2, 'page 2'],
      [year2024, '2024'],
    ]) {
      assertVariablesBalanced(b, `pull requests ${what}`);
      assert.ok(b.query.includes('contributionsCollection(from: $from, to: $to)'));
      const node = b.query.slice(b.query.indexOf('nodes { pullRequest {'));
      assert.ok(
        node.includes('number merged'),
        'the pull request carries its number and merged flag',
      );
      assert.ok(node.includes('repository { nameWithOwner owner { login __typename } }'));
      assert.ok(
        node.includes(
          'commits(first: 100) { totalCount pageInfo { hasNextPage endCursor } nodes { commit { oid author { user { login } } } } }',
        ),
        'and the primary author of each of its first 100 commits',
      );
    }
  });

  test(`[${build.name}] a commit page addresses each pull request by owner, name and number`, () => {
    const b = body(build.dir, 'data-pr-commits-query');
    assertVariablesBalanced(b, 'pull-request commits');
    assert.match(b.query, /^query GitHubProfilePullRequestCommits\(/);
    assert.deepEqual(b.variables, {
      o0: 'fixture-labs',
      n0: 'toolkit',
      a0: 'c-102-1',
      num0: 102,
      o1: 'mega-org',
      n1: 'monolith',
      a1: 'c-4242-1',
      num1: 4242,
    });
    assert.match(b.query, /\$num0: Int!/);
    assert.ok(
      b.query.includes(
        'p0: repository(owner: $o0, name: $n0) { pullRequest(number: $num0) { commits(first: 100, after: $a0) { pageInfo { hasNextPage endCursor } nodes { commit { oid author { user { login } } } } } } }',
      ),
    );
    assert.ok(b.query.includes('p1: repository(owner: $o1, name: $n1)'));
  });

  test(`[${build.name}] a history page names the person by node id and bounds the period`, () => {
    const year = body(build.dir, 'data-history-year-query');
    const all = body(build.dir, 'data-history-all-query');
    assertVariablesBalanced(year, 'history (year)');
    assertVariablesBalanced(all, 'history (all)');
    assert.deepEqual(year.variables, {
      uid: 'MDQ6VXNlcjQyNDI=',
      since: FROM,
      until: TO,
      o0: 'fixture-labs',
      n0: 'toolkit',
      o1: 'open-fixture',
      n1: 'parser',
    });
    assert.match(
      year.query,
      /^query GitHubProfileHistory\(\$uid: ID!, \$since: GitTimestamp!, \$until: GitTimestamp!,/,
    );
    assert.ok(
      year.query.includes(
        'r0: repository(owner: $o0, name: $n0) { defaultBranchRef { target { ... on Commit { history(first: 100, author: {id: $uid}, since: $since, until: $until) { totalCount pageInfo { hasNextPage endCursor } nodes { oid associatedPullRequests(first: 5) { totalCount nodes { author { login } } } } } } } } }',
      ),
    );
    assert.ok(!year.query.includes('after:'), 'a first page carries no cursor');
    // Under history "all" the history reaches back to the first commit: no
    // $since is declared, because the API rejects a declared variable the
    // query never uses.
    assert.deepEqual(all.variables, {
      uid: 'MDQ6VXNlcjQyNDI=',
      until: TO,
      o0: 'fixture-labs',
      n0: 'toolkit',
      a0: 'h-toolkit-1',
    });
    assert.ok(!all.query.includes('$since'));
    assert.ok(
      all.query.includes('history(first: 100, after: $a0, author: {id: $uid}, until: $until)'),
    );
  });

  test(`[${build.name}] the worked-in repositories carry languages and the period's denominator`, () => {
    const year = body(build.dir, 'data-code-year-query');
    const all = body(build.dir, 'data-code-all-query');
    assertVariablesBalanced(year, 'code repositories (year)');
    assertVariablesBalanced(all, 'code repositories (all)');
    assert.match(
      year.query,
      /^query GitHubProfileCodeRepositories\(\$since: GitTimestamp!, \$until: GitTimestamp!,/,
    );
    assert.ok(
      year.query.includes(
        'c0: repository(owner: $o0, name: $n0) { languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name } } } defaultBranchRef { target { ... on Commit { denominator: history(first: 1, since: $since, until: $until) { totalCount } } } } }',
      ),
    );
    assert.deepEqual(Object.keys(all.variables).sort(), ['n0', 'n1', 'o0', 'o1', 'until']);
    assert.ok(all.query.includes('denominator: history(first: 1, until: $until)'));
  });
}

test('the canned snapshot mirrors the snapshot request', () => {
  // The seam serves hand-maintained responses. When the query gains or loses
  // a field the responses have to follow, and nothing else notices: the
  // derive partials read a missing field as empty and render less rather than
  // failing.
  const {raw, user} = cannedProfile();
  const envelope = raw.responses.snapshot['fixture-dev'].data;
  assert.deepEqual(Object.keys(envelope).sort(), ['byRepo', 'core']);
  assert.deepEqual(Object.keys(envelope.core.contributionsCollection).sort(), [
    'contributionCalendar',
    'contributionYears',
    'restrictedContributionsCount',
    'totalIssueContributions',
    'totalPullRequestContributions',
    'totalPullRequestReviewContributions',
  ]);
  for (const gone of ['repositoriesContributedTo', 'codeContributedTo']) {
    assert.ok(!Object.hasOwn(envelope.core, gone), `the canned core no longer carries ${gone}`);
  }
  assert.equal(typeof user.id, 'string', 'the canned user carries the node id');
  for (const week of user.contributionsCollection.contributionCalendar.weeks) {
    assert.deepEqual(Object.keys(week), ['contributionDays'], 'no firstDay');
    for (const day of week.contributionDays) {
      assert.deepEqual(Object.keys(day).sort(), [
        'contributionCount',
        'contributionLevel',
        'date',
        'weekday',
      ]);
    }
  }
  // Every by-repository entry carries RepoFields. The owners mirror the
  // avatar with three deliberate deviations, each the subject of a fallback
  // arm 12-org-avatars.spec.js asserts: the solo-maintainer owner carries no
  // avatarUrl (the placeholder), and NEITHER open-fixture owner in the commit
  // list does (the fill-from-a-later-list guard). A real response nulls whole
  // nodes rather than single scalars, so the deviations are the fixture's, and
  // this enumeration keeps them deliberate.
  const bare = [];
  for (const list of BY_REPO_LISTS) {
    for (const entry of envelope.byRepo.contributionsCollection[list]) {
      assert.deepEqual(
        Object.keys(entry.repository).sort(),
        ['description', 'nameWithOwner', 'owner', 'primaryLanguage', 'stargazerCount', 'url'],
        `${list}: ${entry.repository.nameWithOwner} carries RepoFields`,
      );
      if (!entry.repository.owner.avatarUrl) bare.push(`${list}:${entry.repository.owner.login}`);
    }
  }
  assert.deepEqual(bare.sort(), [
    'commitContributionsByRepository:open-fixture',
    'commitContributionsByRepository:open-fixture',
    'pullRequestContributionsByRepository:solo-maintainer',
  ]);
  assert.deepEqual(
    user.organizations.nodes.filter((n) => !n.avatarUrl).map((n) => n.login),
    ['quiet-collective'],
    'exactly one canned membership lacks an avatar: the membership placeholder subject',
  );
});

test('the canned work answers mirror their requests', () => {
  const {raw} = cannedProfile();
  const r = raw.responses;
  assert.deepEqual(Object.keys(r.codeRepositories).sort(), ['all', 'window']);
  for (const [scope, table] of Object.entries(r.codeRepositories)) {
    for (const [repo, answer] of Object.entries(table)) {
      // A string names the scope whose answer applies.
      if (typeof answer === 'string') {
        assert.ok(r.codeRepositories[answer]?.[repo], `${scope} ${repo}: ${answer} answers it`);
        continue;
      }
      assert.deepEqual(Object.keys(answer).sort(), ['defaultBranchRef', 'languages'], repo);
      if (answer.defaultBranchRef !== null) {
        assert.equal(typeof answer.defaultBranchRef.target.denominator.totalCount, 'number', repo);
      }
    }
  }
  for (const [repo, pages] of Object.entries(r.history.window)) {
    for (const [key, answer] of Object.entries(pages)) {
      const {nodes} = answer.defaultBranchRef.target.history;
      // A number stands for that many commits tied to no pull request, which
      // the seam builds in the requested shape itself.
      if (typeof nodes === 'number') {
        assert.ok(Number.isInteger(nodes) && nodes > 0, `${repo} ${key}: a positive count`);
        continue;
      }
      for (const node of nodes) {
        assert.deepEqual(
          Object.keys(node).sort(),
          ['associatedPullRequests', 'oid'],
          `${repo} ${key}`,
        );
        assert.match(node.oid, /^[0-9a-f]{40}$/, `${repo} ${key}: an object id`);
      }
    }
  }
  const page1 = r.pullRequests['fixture-dev'].window[''].data.user.contributionsCollection;
  const node = page1.pullRequestContributions.nodes[0].pullRequest;
  assert.deepEqual(Object.keys(node).sort(), ['commits', 'merged', 'number', 'repository']);
  const commitNodes = [
    ...Object.values(r.pullRequests['fixture-dev'].window).flatMap((p) =>
      p.data.user.contributionsCollection.pullRequestContributions.nodes.flatMap(
        (n) => n.pullRequest.commits.nodes,
      ),
    ),
    ...Object.values(r.pullRequestCommits).flatMap((pages) =>
      Object.values(pages).flatMap((p) => p.pullRequest.commits.nodes),
    ),
  ];
  assert.ok(commitNodes.length > 0);
  for (const {commit} of commitNodes) {
    assert.deepEqual(Object.keys(commit).sort(), ['author', 'oid']);
    assert.match(commit.oid, /^[0-9a-f]{40}$/);
  }
});
