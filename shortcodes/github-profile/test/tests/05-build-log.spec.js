// The captured Hugo build logs: the offline builds must be silent, and the
// failure build must say exactly what its pages cause and nothing else.
//
// run-tests.sh already fails the run on a deprecation, an ERROR or a missing
// layout before the specs start, so these assertions are a SECOND, independent
// gate rather than the only one -- the runner's grep answers "did the build
// succeed", and these answer "and did it succeed silently", which is the part
// a warning slips through. They also cover the case where the suite is run
// directly against an already-published pair of trees.
//
// Warnings matter here specifically because this module degrades gracefully by
// design: a failed fetch, a missing token or an unparsable payload all warn and
// fall back rather than breaking the build. The fixture answers every request
// through a shadowed transport, so a warning in any offline log means a
// request failed or went unanswered and some assertion elsewhere in this suite
// is passing against a degraded rendering instead of the real one.
//
// The failure build is the other side of the same contract. Each of its pages
// makes one thing fail, and the module's real fetch partial reports each
// failure with one structured warning that names the call's position. The set
// is asserted EXACTLY -- every line in full apart from the absolute path in
// front of the page -- because a missing line is a failure the module
// swallowed, and an extra one is a failure no page asked for.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  FAILURE_BUILD,
  FAILURE_PAGES,
  buildLog,
  contentLine,
  logLines,
  page,
  replayedYears,
  statedBuildDay,
} from './helpers.js';

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// One expected warning: the message as the module writes it, then " See " and
// the call's position, which Hugo prints quoted on some platforms and with
// either path separator. The line is read from the page itself.
function warning(message, page) {
  const line = contentLine('content-failure', page);
  return new RegExp(
    `^WARN\\s+${escapeRegExp(message)} See "?[^"]*content-failure[\\\\/]${escapeRegExp(page)}:${line}:1"?$`,
  );
}

const SERVER =
  'after 5 attempt(s) (errorClass=server, statusCode=502, message="HTTP 502 (server error)")';
// GitHub's answer once the GraphQL rate limit is spent: HTTP 200, no data, one
// error. It is an answer, so the retry loop stops after the first attempt.
const REFUSED =
  'after 1 attempt(s) (errorClass=primary-rate-limit, statusCode=200, message="API rate limit already exceeded for user ID 1.")';
const WINDOW_REPOS =
  'fixture-labs/toolkit, fixture-labs/docs-site, another-org/pipeline, open-fixture/rebase-lab, fixture-dev/toolbelt, open-fixture/parser';
const MEMBERS =
  'another-org/pipeline, fixture-labs/docs-site, fixture-labs/toolkit, mega-org/monolith, open-fixture/parser, open-fixture/rebase-lab, solo-maintainer/gadget';
const WORK_OMITTED =
  'Skipping the remaining work requests and omitting every commit count, the activity score and the worked-in language row.';
// A rollup owner known only through the person's commits drops out of the
// rows while its commit count is incomplete, so the rollup list then publishes
// neither its owner count nor its remainder note, and the warning names them.
// Each such owner of fixture-wide, fixture-mixed and fixture-helper also owns
// a repository their footprint holds through commits alone, so those warnings
// name the footprint the card omits with them.
const ROLLUP = "the rollup list's owner count and remainder note";
const WORK_AND_FOOTPRINT_OMITTED = `Skipping the remaining work requests and omitting every commit count, the external repositories and organizations, the contributed list, ${ROLLUP}, the activity score and the worked-in language row.`;
const MIXED_WITHHELD = `[github-profile] GitHub withheld 1 of 3 entries (mixed-org/kept) in the default-branch history request for user "fixture-mixed" (message: "Could not resolve to a Repository with the name 'mixed-org/kept'."). Omitting the commit counts of mixed-org, the headline commit count, the external repositories and organizations, the contributed list, ${ROLLUP}, the activity score and the worked-in language row.`;
const MIXED_COMMITS_WITHHELD = `[github-profile] GitHub withheld 1 of 1 entries (other-org/tracker#5) in the pull-request commit request for user "fixture-mixed" (message: "Could not resolve to a Repository with the name 'other-org/tracker'."). Omitting the commit counts of other-org, the headline commit count, the activity score and the worked-in language row.`;
const WIDE = Array.from({length: 10}, (_, i) => `wide-org/r${String(i + 1).padStart(2, '0')}`);
// The contribution years the seam answers for fixture-dev on the failure
// build's day, whose latest is that day's year.
const YEARS = replayedYears(
  'fixture-dev',
  statedBuildDay(page(FAILURE_BUILD.dir, 'years/index.html')),
);
const RESTRICTED =
  '[github-profile] GitHub GraphQL withheld the per-repository contribution lists for user "fixture-restricted" (typically an organization policy restricting the token; message: "Although you appear to have the correct authorization credentials, the `fixture-labs` organization has enabled OAuth App access restrictions, meaning that data access to third-parties is limited."). Rendering without the per-organization rollup, the external repositories and organizations, the contributed list, the commit counts, the activity score and the worked-in language row.';

const FAILURE_WARNINGS = [
  warning(
    `[github-profile] Failed to fetch pull-request page 2 (last 12 months) for user "fixture-dev" ${SERVER}. Skipping the remaining work requests and omitting every commit count, the merged count, the activity score and the worked-in language row.`,
    'pr-page.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 2 for 1 repositories (fixture-labs/toolkit) of user "fixture-dev" ${SERVER}. ${WORK_OMITTED}`,
    'history.md',
  ),
  warning(
    `[github-profile] Failed to fetch commit page 2 of 1 pull request(s) (fixture-labs/toolkit#102) for user "fixture-dev" ${SERVER}. ${WORK_OMITTED}`,
    'pr-commits.md',
  ),
  warning(
    `[github-profile] Failed to fetch the languages of 7 repositories (${MEMBERS}) of user "fixture-dev" ${SERVER}. Omitting the worked-in language row.`,
    'languages.md',
  ),
  warning(
    `[github-profile] GitHub withheld 1 of 6 entries (fixture-labs/toolkit) in the default-branch history request for user "fixture-dev" (message: "Could not resolve to a Repository with the name 'fixture-labs/toolkit'."). Omitting the commit counts of fixture-labs, the headline commit count, the activity score and the worked-in language row.`,
    'withheld.md',
  ),
  warning(
    `[github-profile] Failed to fetch the yearly contribution totals for ${YEARS[0]}-${YEARS.at(-1)} of user "fixture-dev" ${SERVER}. Falling back to the last 12 months for every number on the card.`,
    'years.md',
  ),
  warning(
    `[github-profile] Failed to fetch pull-request page 1 (year ${YEARS[0]}) for user "fixture-dev" ${SERVER}. Skipping the remaining work requests and omitting every commit count, the merged count, the activity score and the worked-in language row.`,
    'pr-chain.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 10 repositories (${WIDE.join(', ')}) of user "fixture-wide" ${SERVER}. ${WORK_AND_FOOTPRINT_OMITTED}`,
    'history-batches.md',
  ),
  warning(RESTRICTED, 'restricted.md'),
  warning(RESTRICTED, 'restricted.ru.md'),
  warning(
    `[github-profile] GitHub GraphQL rejected the profile query for user "no-such-fixture-user" (errorClass=not-found, message="Could not resolve to a User with the login of 'no-such-fixture-user'."). Rendering the identity chip.`,
    'unknown-user.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 6 repositories (${WINDOW_REPOS}) of user "fixture-dev" ${REFUSED}. ${WORK_OMITTED}`,
    'history-refused.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 10 repositories (${WIDE.join(', ')}) of user "fixture-wide" ${REFUSED}. ${WORK_AND_FOOTPRINT_OMITTED}`,
    'history-batches-refused.md',
  ),
  warning(
    `[github-profile] Failed to fetch commit page 2 of 1 pull request(s) (fixture-labs/toolkit#102) for user "fixture-dev" ${REFUSED}. ${WORK_OMITTED}`,
    'pr-commits-refused.md',
  ),
  warning(
    `[github-profile] Failed to fetch the languages of 7 repositories (${MEMBERS}) of user "fixture-dev" ${REFUSED}. Omitting the worked-in language row.`,
    'languages-refused.md',
  ),
  warning(
    `[github-profile] GitHub GraphQL rejected the profile query for user "fixture-dev" (errorClass=primary-rate-limit, message="API rate limit already exceeded for user ID 1."). Rendering the identity chip.`,
    'snapshot-refused.md',
  ),
  // HTTP 403 with no rate-limit budget left: an early-break class, so one
  // attempt, and the reset three days ahead puts the wait hint at the
  // classifier's one-day ceiling.
  warning(
    '[github-profile] Failed to fetch the profile of user "fixture-dev" after 1 attempt(s) (errorClass=primary-rate-limit, statusCode=403, message="HTTP 403 (primary rate limit reached)"). Hint: wait 86400 seconds and rebuild.',
    'snapshot-limited.md',
  ),
  warning(
    `[github-profile] Failed to fetch pull-request page 2 (last 12 months) for user "fixture-dev" ${REFUSED}. Skipping the remaining work requests and omitting every commit count, the merged count, the activity score and the worked-in language row.`,
    'pr-page-refused.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 2 for 1 repositories (mixed-org/paged) of user "fixture-mixed" ${SERVER}. ${WORK_AND_FOOTPRINT_OMITTED}`,
    'mixed-history.md',
  ),
  warning(MIXED_WITHHELD, 'mixed-withheld.md'),
  warning(
    `[github-profile] Failed to fetch pull-request page 1 (last 12 months) for user "fixture-mixed" ${SERVER}. Skipping the remaining work requests and omitting every commit count, the merged count, the external repositories and organizations, the contributed list, ${ROLLUP}, the activity score and the worked-in language row.`,
    'mixed-pr-page.md',
  ),
  warning(
    `[github-profile] Failed to fetch commit page 2 of 1 pull request(s) (other-org/tracker#5) for user "fixture-mixed" ${SERVER}. ${WORK_AND_FOOTPRINT_OMITTED}`,
    'mixed-pr-commits.md',
  ),
  warning(MIXED_COMMITS_WITHHELD, 'mixed-pr-commits-withheld.md'),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 2 repositories (fixture-own/dotfiles, own-org/lib) of user "fixture-own" ${SERVER}. ${WORK_OMITTED}`,
    'own-history.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 1 repositories (peer-maintainer/tool) of user "fixture-peer" ${SERVER}. ${WORK_OMITTED}`,
    'peer-history.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 1 repositories (peer-maintainer/tool) of user "fixture-peer" ${SERVER}. ${WORK_OMITTED}`,
    'peer-history-organizations.md',
  ),
  warning(MIXED_WITHHELD, 'mixed-withheld-rollup.md'),
  warning(MIXED_COMMITS_WITHHELD, 'mixed-pr-commits-withheld-rollup.md'),
  // The same failed request under each owner filter: buddy, known through
  // commits alone, is a rollup owner under "all" alone, so only that warning
  // names the owner count; both name the footprint, which no filter shapes.
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 2 repositories (helper-org/app, buddy/scripts) of user "fixture-helper" ${SERVER}. ${WORK_AND_FOOTPRINT_OMITTED}`,
    'helper-history.md',
  ),
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 2 repositories (helper-org/app, buddy/scripts) of user "fixture-helper" ${SERVER}. Skipping the remaining work requests and omitting every commit count, the external repositories and organizations, the contributed list, the activity score and the worked-in language row.`,
    'helper-history-organizations.md',
  ),
  // capped-pal, known through commits alone, drops out of a rollup whose cap
  // cuts rows, so the warning names the owner count and the remainder note.
  warning(
    `[github-profile] Failed to fetch default-branch history page 1 for 2 repositories (capped-labs/engine, capped-pal/dotfiles) of user "fixture-capped" ${SERVER}. ${WORK_AND_FOOTPRINT_OMITTED}`,
    'capped-history.md',
  ),
];

for (const build of BUILDS) {
  test(`[${build.name}] the captured log is the real one`, () => {
    // Without this, an empty or truncated log would make every assertion below
    // pass while proving nothing at all.
    const log = buildLog(build.name);
    assert.match(log, /^Start building sites/m, 'the log must be a full Hugo build log');
    assert.match(log, /^hugo v0\.\d+/m, 'including the version banner');
    assert.match(log, /Total in \d+ ms/, 'and the completion line');
  });

  test(`[${build.name}] the build emitted no warning`, () => {
    const warnings = logLines(build.name).filter((line) => line.startsWith('WARN'));
    assert.deepEqual(warnings, [], 'a clean build of the fixture warns about nothing');
  });

  test(`[${build.name}] the build emitted no deprecation`, () => {
    // Hugo reports a deprecated API at WARN or ERROR depending on how far
    // through its cycle the deprecation is, and the word is the only thing
    // common to both, so the whole log is searched rather than the WARN lines.
    const hits = logLines(build.name).filter((line) => /deprecat/i.test(line));
    assert.deepEqual(hits, [], 'no template in this module may use a deprecated API');
  });

  test(`[${build.name}] the build emitted no error and rendered every layout`, () => {
    const errors = logLines(build.name).filter(
      (line) => line.includes('ERROR') || line.includes('found no layout file'),
    );
    assert.deepEqual(errors, []);
  });

  test(`[${build.name}] the fixture's canned data seam did not degrade`, () => {
    // The shadowed fetch partial raises errorf rather than degrading when its
    // data file is missing, and a degraded render would warn. Either way the
    // log is where it shows up first.
    assert.ok(
      !/github-profile/i.test(buildLog(build.name)),
      'the module must say nothing at all during a clean fixture build',
    );
  });
}

test('[failure] the captured log is the real one', () => {
  const log = buildLog(FAILURE_BUILD.name);
  assert.match(log, /^Start building sites/m, 'the log must be a full Hugo build log');
  assert.match(log, /^hugo v0\.\d+/m, 'including the version banner');
  assert.match(log, /Total in \d+ ms/, 'and the completion line');
});

test("[failure] the build warned exactly once per failure page, in the module's own words", () => {
  assert.equal(FAILURE_WARNINGS.length, FAILURE_PAGES.length, 'one expected warning per page');
  const warnings = logLines(FAILURE_BUILD.name).filter((line) => line.startsWith('WARN'));
  assert.equal(
    warnings.length,
    FAILURE_WARNINGS.length,
    `expected ${FAILURE_WARNINGS.length} warnings, got:\n${warnings.join('\n')}`,
  );
  for (const expected of FAILURE_WARNINGS) {
    const matching = warnings.filter((line) => expected.test(line));
    assert.equal(
      matching.length,
      1,
      `exactly one line must match ${expected}, got:\n${warnings.join('\n')}`,
    );
  }
});

test('[failure] the build emitted no deprecation and no error', () => {
  const hits = logLines(FAILURE_BUILD.name).filter(
    (line) =>
      /deprecat/i.test(line) || line.includes('ERROR') || line.includes('found no layout file'),
  );
  assert.deepEqual(hits, []);
});
