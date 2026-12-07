// A cached rate-limit refusal is fetched again once the limit has reset.
//
// GitHub answers a request it refuses as a whole -- the GraphQL rate limit
// spent -- with HTTP 200, errors and no data, and Hugo caches that answer like
// any other, under a key that names the build day. A later build of the same
// day would read the refusal back after the limit had reset. The refusal names
// its reset (X-Ratelimit-Reset), so the module sends the request again with
// that reset named in a comment closing the query once it has passed, and
// sends nothing while it is still ahead. The request itself changes because
// within one build Hugo answers a request it has seen by its URL and options,
// whatever the cache key.
//
// The refusal-reset page refuses its second pull-request page with a reset an
// hour before the build day began, the answer an earlier build cached; the
// seam answers the repeated request, so the card shows every number. The seam
// itself proves the other two arms: the failure build's refused pages name a
// reset still ahead, or none at all, and the seam raises errorf if the module
// sends any of their requests again, which would fail that build.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BUILDS, attrValue, element, elementsByClass, extractedText, page} from './helpers.js';

const PAGE = 'refusal-reset/index.html';

for (const build of BUILDS) {
  test(`[${build.name}] a refusal whose reset has passed is fetched again and every number renders`, () => {
    const strip = element(page(build.dir, PAGE), 'github-profile__section--headline');
    assert.equal(
      extractedText(strip.inner),
      'last 12 months: 31 commits, 9 pull requests opened, 5 merged, 8 external repositories, 5 organizations, 63 active days — plus 7,934 private contributions',
    );
    const metrics = Object.fromEntries(
      elementsByClass(strip.inner, 'github-profile__metric').map((m) => [
        attrValue(m.openTag, 'data-metric'),
        attrValue(m.openTag, 'data-raw'),
      ]),
    );
    // 31 commits and 5 merged need the refused page's three pull requests.
    assert.equal(metrics.commits, '31');
    assert.equal(metrics['prs-merged'], '5');
  });
}
