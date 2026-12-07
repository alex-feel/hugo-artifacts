/* global process */
// Rate-limit classification for github-repo, the one module here whose
// retry decisions read GitHub's rate-limit headers.
//
// WHAT THIS SPEC LOCKS. Hugo hands the response headers a template asked for
// keyed by Go's canonical spelling of each name -- X-Ratelimit-Remaining and
// X-Ratelimit-Reset, whatever casing GitHub sent -- so a classifier that
// looks them up under GitHub's own spelling (X-RateLimit-*) finds neither:
// an HTTP 403 with no budget left then reads as an authorization failure and
// no wait is derived from the reset.
//
// WHY IT ASSERTS AGAINST PROBES. A live fetch cannot be made to hit a rate
// limit on demand, so the fixture's home layout feeds the classifier failed
// responses whose headers are keyed the way Hugo delivers them (see
// fixture/layouts/home.html). Their reset sits three days after the build's
// own clock, so the derived wait is the classifier's one-day ceiling and
// every expected value is a constant. The HTTP 403 without headers is the
// control: it must stay an authorization failure.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(process.env.FIXTURE_PUBLIC ?? join(here, '..', 'fixture', 'public'));

const probeAttr = (name) => {
  const html = readFileSync(join(publicDir, 'index.html'), 'utf8');
  const probe = /<div id="rate-limit-probe"[^>]*>/.exec(html);
  assert.ok(probe, 'the rate-limit probe must render');
  const match = new RegExp(`data-${name}="([^"]*)"`).exec(probe[0]);
  assert.ok(match, `the rate-limit probe must carry data-${name}`);
  return match[1];
};

test('an HTTP 403 with no rate-limit budget left is the primary rate limit, waiting for its reset', () => {
  assert.equal(probeAttr('gr-limited-class'), 'primary-rate-limit');
  assert.equal(probeAttr('gr-limited-wait'), '86400');
});

test('an HTTP 429 waits for the reset it names instead of the 60-second default', () => {
  assert.equal(probeAttr('gr-secondary-class'), 'secondary-rate-limit');
  assert.equal(probeAttr('gr-secondary-wait'), '86400');
});

test('an HTTP 403 without rate-limit headers stays an authorization failure', () => {
  assert.equal(probeAttr('gr-denied-class'), 'auth');
  assert.equal(probeAttr('gr-denied-wait'), '0');
});
