// A truncated list says so; an untruncated one keeps quiet.
//
// Three list sections cut rows -- the rollup and contributed lists by a
// derive-side cap each with its own shortcode parameter, the membership
// list by the query's fixed page size. A silent cut would leave a reader
// unable to tell a complete list from one whose rows went missing, while a
// headline metric above it named a bigger number with nothing on the page
// explaining the difference. So every list carries its true total in
// data-total, and a visible localized "and N more" note follows exactly when
// the rendered rows fall short of it. The one exception is the rollup after a
// failed or withheld work request that leaves the commit count of an owner
// known only through the person's commits incomplete: that owner drops out of
// the rows, so the owner count is unknown and the list carries neither.
// 18-failure-arms.spec.js asserts the missing owner count, and the capped
// rollup below the missing note, beside the note the same call prints when
// every request is answered. Every other failure keeps both, because
// each owner keeps its row through the pull requests, issues or reviews it
// shows while its commits are omitted.
//
// The contributed list's total is the number of distinct repositories the
// person contributed to in the period -- the headline's external repositories
// metric reports the same number -- and the membership list's total is the
// connection's totalCount, which the canned response sets above its node
// count, standing in for memberships past the query's page.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  FAILURE_BUILD,
  cannedProfile,
  cannedRollupOwners,
  contentCall,
  page,
  element,
  elementsByClass,
  attrValue,
  textOf,
  extractedText,
} from './helpers.js';

const ROLLUP_LIMITED_PAGE = 'rollup-limited/index.html';
const LIMITS_OFF_PAGE = 'limits-off/index.html';

function section(dir, rel, token) {
  const found = element(page(dir, rel), `github-profile__section--${token}`);
  assert.ok(found, `${rel} renders the ${token} section`);
  return found;
}

// The list, its rows, and the note beside it, with the shared arithmetic
// asserted once: rendered rows plus the note's remainder equal the list's
// declared total, whichever section this is.
function truncationSurfaces(sec, listClass, itemClass, token) {
  const list = element(sec.inner, listClass);
  assert.ok(list, `${token}: the list renders`);
  const total = attrValue(list.openTag, 'data-total');
  assert.ok(total !== null, `${token}: the list declares its total`);
  const rows = elementsByClass(list.inner, itemClass);
  const notes = elementsByClass(sec.inner, 'github-profile__more');
  if (notes.length > 0) {
    assert.equal(notes.length, 1, `${token}: at most one note`);
    const note = notes[0];
    assert.equal(note.name, 'p');
    assert.equal(attrValue(note.openTag, 'data-section'), token);
    assert.ok(
      !note.openTag.includes('aria-hidden'),
      `${token}: the note adds information, so it stays announced`,
    );
    const remainder = Number(attrValue(note.openTag, 'data-raw'));
    assert.equal(
      rows.length + remainder,
      Number(total),
      `${token}: rows plus remainder equal the declared total`,
    );
  }
  return {list, rows, notes, total: Number(total)};
}

// Failure pages whose every rollup owner keeps its row while some commit
// counts are omitted, as [page, owner count, rows, remainder note or null]:
// fixture-dev's six owners each show pull requests, issues or reviews;
// pr-commits caps them at two. fixture-peer's one owner shows a pull request.
// On mixed-pr-commits-withheld-rollup, other-org's count is the incomplete one
// and it shows an issue and a pull request, while mixed-org, known through
// commits alone, has a complete count; the cap keeps one of the two. Under
// org-rollup-owners="organizations" fixture-helper's rollup keeps helper-org
// alone, whose pull request keeps its row; buddy, known through commits alone,
// is a user account and no owner there.
const KEPT_ROLLUP_COUNTS = [
  ['pr-page', 6, 6, null],
  ['history', 6, 6, null],
  ['pr-commits', 6, 2, 'and 4 more'],
  ['withheld', 6, 6, null],
  ['history-refused', 6, 6, null],
  ['pr-commits-refused', 6, 6, null],
  ['pr-page-refused', 6, 6, null],
  ['peer-history', 1, 1, null],
  ['mixed-pr-commits-withheld-rollup', 2, 1, 'and 1 more'],
  ['helper-history-organizations', 1, 1, null],
];

test('[failure] a failure that leaves every rollup owner its row keeps the owner count and the note', () => {
  for (const [name, total, rowCount, note] of KEPT_ROLLUP_COUNTS) {
    const found = truncationSurfaces(
      section(FAILURE_BUILD.dir, `${name}/index.html`, 'org-rollup'),
      'github-profile__org-rollup',
      'github-profile__org-roll',
      'org-rollup',
    );
    assert.equal(found.total, total, `${name}: the owner count`);
    assert.equal(found.rows.length, rowCount, `${name}: the rows`);
    assert.deepEqual(
      found.notes.map((n) => textOf(n.inner)),
      note === null ? [] : [note],
      `${name}: the remainder note`,
    );
  }
});

// The owners a canned login's rollup keeps through pull requests, issues or
// reviews: they form rows whatever the commit counts say.
function ownersBeyondCommits(login) {
  const lists = cannedProfile().raw.responses.snapshot[login].data.byRepo.contributionsCollection;
  const found = new Set();
  for (const [key, entries] of Object.entries(lists)) {
    if (key === 'commitContributionsByRepository') continue;
    for (const {repository} of entries) found.add(repository.owner.login);
  }
  return [...found].sort();
}

test('[failure] a capped rollup whose owner count is unknown prints no remainder note', () => {
  // fixture-capped's rollup forms three rows under a cap of one, the
  // rollup-capped page proving the note a complete count prints. After the
  // failed history request capped-pal, known through commits alone, drops out
  // with its count, and the two rows left still exceed the cap, so rows were
  // cut and nobody can tell how many: the list prints no note rather than an
  // "and 1 more" that undercounts.
  const subject = contentCall('content-failure', 'capped-history.md');
  const control = contentCall('content', 'rollup-capped.md');
  assert.deepEqual(control, subject, 'the control renders the same call');
  const limit = Number(subject['org-rollup-limit']);
  const owners = cannedRollupOwners(subject.user);
  assert.equal(owners.length, 3);
  for (const build of BUILDS) {
    const found = truncationSurfaces(
      section(build.dir, 'rollup-capped/index.html', 'org-rollup'),
      'github-profile__org-rollup',
      'github-profile__org-roll',
      'org-rollup',
    );
    assert.equal(found.total, owners.length, `${build.name}: the owner count`);
    assert.equal(found.rows.length, limit, `${build.name}: the cap keeps one row`);
    assert.deepEqual(
      found.notes.map((n) => textOf(n.inner)),
      ['and 2 more'],
      `${build.name}: the note says two rows were cut`,
    );
  }
  const failed = section(FAILURE_BUILD.dir, 'capped-history/index.html', 'org-rollup');
  const list = element(failed.inner, 'github-profile__org-rollup');
  assert.equal(attrValue(list.openTag, 'data-total'), null, 'no owner count');
  const rows = elementsByClass(list.inner, 'github-profile__org-roll');
  assert.deepEqual(
    rows.map((r) => [attrValue(r.openTag, 'data-org'), attrValue(r.openTag, 'data-commits')]),
    [['capped-labs', null]],
  );
  const formed = ownersBeyondCommits(subject.user);
  assert.ok(
    formed.length > limit,
    `rows were cut: ${formed.join(', ')} formed under a cap of ${limit}`,
  );
  assert.deepEqual(elementsByClass(failed.inner, 'github-profile__more'), [], 'and no note');
});

for (const build of BUILDS) {
  test(`[${build.name}] the home rollup renders every canned owner and keeps quiet`, () => {
    const {rows, notes, total} = truncationSurfaces(
      section(build.dir, 'index.html', 'org-rollup'),
      'github-profile__org-rollup',
      'github-profile__org-roll',
      'org-rollup',
    );
    assert.equal(total, 6, 'six external owners roll up');
    assert.equal(rows.length, 6, 'and the default cap of 10 cuts none of them');
    assert.deepEqual(notes, [], 'nothing was cut, so nothing claims to have been');
  });

  test(`[${build.name}] org-rollup-limit="2" keeps the top two owners and says what it cut`, () => {
    const {rows, notes, total} = truncationSurfaces(
      section(build.dir, ROLLUP_LIMITED_PAGE, 'org-rollup'),
      'github-profile__org-rollup',
      'github-profile__org-roll',
      'org-rollup',
    );
    assert.equal(total, 6, 'the declared total is the PRE-cap owner count');
    assert.deepEqual(
      rows.map((r) => attrValue(r.openTag, 'data-org')),
      ['fixture-labs', 'open-fixture'],
      'the two rows that survive are the top two by total, in order',
    );
    assert.equal(notes.length, 1, 'the cut is visible');
    assert.equal(textOf(notes[0].inner), 'and 4 more', 'as real localized text');
  });

  test(`[${build.name}] contributed-limit="3" keeps the three most starred and says what it cut`, () => {
    const {rows, notes, total} = truncationSurfaces(
      section(build.dir, ROLLUP_LIMITED_PAGE, 'contributed'),
      'github-profile__contributed',
      'github-profile__repo',
      'contributed',
    );
    assert.equal(total, 8, 'eight distinct repositories contributed to in the period');
    assert.deepEqual(
      rows.map((r) => attrValue(r.openTag, 'data-repo')),
      ['mega-org/monolith', 'fixture-labs/toolkit', 'open-fixture/parser'],
      'the three most starred, in order',
    );
    assert.equal(notes.length, 1);
    assert.equal(textOf(notes[0].inner), 'and 5 more');
  });

  test(`[${build.name}] the note reaches the text layer a reader extracts`, () => {
    // The note is worthless if only a DOM walker can see it: an
    // HTML-to-text reader of the section must get the sentence.
    const sec = section(build.dir, ROLLUP_LIMITED_PAGE, 'org-rollup');
    assert.ok(
      extractedText(sec.inner).endsWith('and 4 more'),
      'the extracted section text ends with the remainder note',
    );
  });

  test(`[${build.name}] limit 0 keeps every derived row, and nothing claims a cut`, () => {
    const rollup = truncationSurfaces(
      section(build.dir, LIMITS_OFF_PAGE, 'org-rollup'),
      'github-profile__org-rollup',
      'github-profile__org-roll',
      'org-rollup',
    );
    assert.equal(rollup.rows.length, 6, 'limit 0 renders all six owners');
    assert.deepEqual(rollup.notes, [], 'with nothing cut and no note');

    const contributed = truncationSurfaces(
      section(build.dir, LIMITS_OFF_PAGE, 'contributed'),
      'github-profile__contributed',
      'github-profile__repo',
      'contributed',
    );
    assert.equal(contributed.total, 8, 'the total is the distinct repositories of the period');
    assert.equal(contributed.rows.length, 8, 'every one renders');
    assert.deepEqual(contributed.notes, [], 'with nothing cut and no note');
  });

  test(`[${build.name}] the membership list names the memberships past the query's page`, () => {
    // The canned totalCount is 6 against 4 returned nodes -- the same
    // totalCount-against-fewer-nodes device the contributed list uses --
    // standing in for a membership count past the query's fixed page size.
    const {rows, notes, total} = truncationSurfaces(
      section(build.dir, 'index.html', 'orgs'),
      'github-profile__orgs',
      'github-profile__org',
      'orgs',
    );
    assert.equal(total, 6);
    assert.equal(rows.length, 4);
    assert.equal(notes.length, 1, 'the two invisible memberships are announced');
    assert.equal(textOf(notes[0].inner), 'and 2 more');
  });

  test(`[${build.name}] the home contributed list renders every repository of the period`, () => {
    const {rows, notes, total} = truncationSurfaces(
      section(build.dir, 'index.html', 'contributed'),
      'github-profile__contributed',
      'github-profile__repo',
      'contributed',
    );
    assert.equal(total, 8);
    assert.equal(rows.length, 8, 'eight repositories, under the default cap of 12');
    assert.deepEqual(notes, [], 'nothing was cut');
  });
}
