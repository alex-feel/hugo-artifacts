/* global Buffer */
// The as-of label's relative phrases, pinned through the query-shape page's
// probe.
//
// On the card the label's date is the build day itself, so under
// as-of="relative" it always reads "today": the other rungs of the ladder are
// reachable only through the probe, which feeds the module's own
// relative-time.html dates derived from the build day it publishes -- never
// from a literal -- so the strings hold whenever the suite runs. The ladder
// counts CALENDAR days between UTC dates, never hours: a timestamp one second
// before the build day begins is "yesterday", where a difference of the raw
// timestamps would still read "today". The same strings hold in the build
// whose site time zone lies east of UTC: there a bare date parsed in the
// site's zone starts on the previous UTC day, and every rung would read one
// day older.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BUILDS, QUERY_PAGE, RU_QUERY_PAGE, page} from './helpers.js';

function probe(dir, rel) {
  const match = /data-as-of-probe="?([A-Za-z0-9+/=]+)"?/.exec(page(dir, rel));
  assert.ok(match, `${rel} publishes the as-of probe`);
  return JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
}

const EXPECTED = {
  en: {
    0: 'today',
    1: 'yesterday',
    5: '5 days ago',
    40: '1 month ago',
    400: '1 year ago',
    800: '2 years ago',
    edge: 'yesterday',
  },
  ru: {
    0: 'сегодня',
    1: 'вчера',
    5: '5 дней назад',
    40: '1 месяц назад',
    400: '1 год назад',
    800: '2 года назад',
    edge: 'вчера',
  },
};

// The medium date of each language as Hugo's locale data prints it, with the
// abbreviated month of that data: English "Dec 7, 2026", Russian
// "7 дек. 2026\u202fг.", a narrow no-break space before the year's abbreviation.
// One table entry per month, so the comparison below holds on any build day.
const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ru: [
    'янв.',
    'февр.',
    'мар.',
    'апр.',
    'мая',
    'июн.',
    'июл.',
    'авг.',
    'сент.',
    'окт.',
    'нояб.',
    'дек.',
  ],
};

function mediumDate(lang, iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return lang === 'en'
    ? `${MONTHS.en[month - 1]} ${day}, ${year}`
    : `${day} ${MONTHS.ru[month - 1]} ${year}\u202fг.`;
}

test('one offline build runs east of UTC, the others in UTC', () => {
  // Anti-vacuity for the ladder below: without a build whose zone moves a
  // bare date off its UTC day, a ladder that parses in the site's zone would
  // pass in every build.
  const zones = Object.fromEntries(BUILDS.map((b) => [b.name, probe(b.dir, QUERY_PAGE).zone]));
  assert.deepEqual(zones, {normal: '+00:00', minified: '+00:00', east: '+03:00'});
});

for (const build of BUILDS) {
  test(`[${build.name}] the ladder counts calendar days in both languages`, () => {
    for (const [lang, rel] of [
      ['en', QUERY_PAGE],
      ['ru', RU_QUERY_PAGE],
    ]) {
      const {relative} = probe(build.dir, rel);
      assert.deepEqual(relative, EXPECTED[lang], lang);
    }
  });

  test(`[${build.name}] the date label is localized and names the build day`, () => {
    const en = probe(build.dir, QUERY_PAGE);
    const ru = probe(build.dir, RU_QUERY_PAGE);
    assert.equal(en.day, ru.day, 'one build day in both languages');
    // Exactly the build day: a label one day off differs here on every build
    // day, where matching the day's digits anywhere in the label let one pass
    // whenever the year carries them.
    assert.equal(en.dateLabel, mediumDate('en', en.day));
    assert.equal(ru.dateLabel, mediumDate('ru', ru.day));
  });
}
