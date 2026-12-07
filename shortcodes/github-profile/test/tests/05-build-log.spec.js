// The captured Hugo build logs: the two offline builds must be silent, and the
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
// through a shadowed transport, so a warning in either offline log means a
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
import {BUILDS, FAILURE_BUILD, buildLog, logLines} from './helpers.js';

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// One expected warning: the message as the module writes it, then " See " and
// the call's position, which Hugo prints quoted on some platforms and with
// either path separator.
function warning(message, page, line) {
  return new RegExp(
    `^WARN\\s+${escapeRegExp(message)} See "?[^"]*content-failure[\\\\/]${escapeRegExp(page)}:${line}:1"?$`,
  );
}

const FAILURE_WARNINGS = [
  warning(
    '[github-profile] Failed to fetch the authorship counts for user "fixture-dev" after 5 attempt(s) (errorClass=server, statusCode=502, message="HTTP 502 (server error)"). Weighting the worked-in language row by contribution-window commit counts instead.',
    'languages-worked-in-degraded.md',
    9,
  ),
  warning(
    `[github-profile] GitHub GraphQL rejected the profile query for user "no-such-fixture-user" (errorClass=not-found, message="Could not resolve to a User with the login of 'no-such-fixture-user'."). Rendering the identity chip.`,
    'unknown-user.md',
    8,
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
