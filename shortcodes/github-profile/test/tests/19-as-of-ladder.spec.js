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
// timestamps would still read "today".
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
    const [year, , day] = en.day.split('-');
    assert.notEqual(en.dateLabel, ru.dateLabel);
    for (const label of [en.dateLabel, ru.dateLabel]) {
      assert.ok(label.includes(year), `${label} names the year`);
      assert.ok(label.includes(String(Number(day))), `${label} names the day of the month`);
    }
    assert.match(en.dateLabel, /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  });
}
