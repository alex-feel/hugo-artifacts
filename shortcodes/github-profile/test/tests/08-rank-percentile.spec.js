// The activity-score percentile: the same one-format rule as the language
// row, on the module's other derived figure.
//
// `rankPercentile` is computed with the IDENTICAL round-to-one-decimal idiom
// the language shares use -- math.Div (math.Round (math.Mul x 1000)) 10 --
// and reached data-rank-percentile as a bare float, so a percentile landing
// on a whole number published "8" where every other profile publishes "7.4".
//
// It is worth stating why this is not merely cosmetic even though ONE
// profile carries ONE percentile, so nothing on the page looks inconsistent.
// The attribute exists to be read by a machine, and a machine reading it
// reads it across pages and sites -- which is exactly where the shape
// changes. A consumer that has learned "one-decimal percentile" from every
// profile it has seen meets one that is not, and either special-cases it or
// misreads it. The visible level beside it (`S` through `C`) cannot stand in:
// it is a coarse bucket, and the percentile is the figure the module
// documents as "the whole story -- no black box".
//
// A value with a nonzero decimal renders identically whether or not the fix
// is present, so the fixture must land ON a whole number. `followers` is the
// one rank input the module never displays -- it feeds the score and nothing
// else -- so it is tuned to put the percentile exactly on a whole number
// without disturbing any other assertion.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BUILDS, FAILURE_BUILD, HISTORY_ALL_PAGE, page, element, decodeEntities} from './helpers.js';

// The percentile the fixture resolves to, and the reason the snapshot has the
// followers count it has: with commits 31, pull requests 9, issues 96,
// reviews 188 and owned stars 233, followers 10 puts the score exactly on
// 48.0, a whole number, inside the B+ bucket (37.5 to 50).
const EXPECTED_PERCENTILE = '48.0';
const EXPECTED_LEVEL = 'B+';

const attr = (openTag, name) => {
  const match = new RegExp(`${name}="?([^"\\s>]+)"?`).exec(openTag);
  assert.ok(match, `the rank element must carry ${name}: ${openTag}`);
  return match[1];
};

for (const build of BUILDS) {
  test(`[${build.name}] the percentile keeps its decimal on a whole number`, () => {
    const rank = element(page(build.dir), 'github-profile__rank');
    assert.ok(rank, 'the fixture opts into the rank, so the element must render');

    const percentile = attr(rank.openTag, 'data-rank-percentile');
    assert.match(percentile, /^\d+\.\d$/, `"${percentile}" is not a one-decimal percentile`);

    // Named explicitly, because the shape assertion above passes against the
    // broken template for any value that happens to carry a nonzero decimal.
    // This value does not: it is the case the defect produced.
    assert.ok(
      EXPECTED_PERCENTILE.endsWith('.0'),
      'the fixture must resolve to a percentile that lands ON a whole number, or this spec is vacuous',
    );
    assert.equal(percentile, EXPECTED_PERCENTILE);
  });

  test(`[${build.name}] the level still agrees with the percentile beside it`, () => {
    // The level is read from the same thresholds the percentile is compared
    // against, so the two published attributes must agree.
    const rank = element(page(build.dir), 'github-profile__rank');
    // Decoded because the plain build escapes the level's plus sign as
    // A&#43; while the minified build leaves A+ alone -- the two trees only
    // compare after decoding.
    assert.equal(decodeEntities(attr(rank.openTag, 'data-rank-level')), EXPECTED_LEVEL);
    const pct = Number.parseFloat(EXPECTED_PERCENTILE);
    assert.ok(pct > 37.5 && pct <= 50, `${EXPECTED_LEVEL} is the bucket above 37.5 up to 50`);
  });
}

// The commit median follows the period the numbers actually cover: 1,000
// under history="all" and 250 over 12 months, the yearly fallback included.
// Under "all" the inputs are commits 34, pull requests 10, issues 157, reviews
// 310, owned stars 233 and followers 10, which give 48.2 (the 12-month median
// would give 47.1). The fallback card shows the 12-month numbers and so the
// home page's 48.0 (the all-time median would give 49.0). The level is B+ in
// all four cases, so only the percentile tells the medians apart.
for (const build of BUILDS) {
  test(`[${build.name}] the all-time score takes the all-time commit median`, () => {
    const rank = element(page(build.dir, HISTORY_ALL_PAGE), 'github-profile__rank');
    assert.ok(rank, 'history-all opts into the rank');
    assert.equal(attr(rank.openTag, 'data-rank-percentile'), '48.2');
    assert.equal(decodeEntities(attr(rank.openTag, 'data-rank-level')), 'B+');
  });
}

test('[failure] the score under the yearly fallback takes the 12-month commit median', () => {
  const rank = element(page(FAILURE_BUILD.dir, 'years/index.html'), 'github-profile__rank');
  assert.ok(rank, 'the yearly-fallback page opts into the rank');
  assert.equal(attr(rank.openTag, 'data-rank-percentile'), '48.0');
  assert.equal(decodeEntities(attr(rank.openTag, 'data-rank-level')), 'B+');
});
