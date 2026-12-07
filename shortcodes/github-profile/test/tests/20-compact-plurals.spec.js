/* global Buffer */
// A unit word agrees with the number as the card prints it.
//
// The strip, the rollup and the Markdown sentence print a count above 999 in
// compact form: 2233 prints as 2.2k and reads as 2200. Russian picks a plural
// form from the last digits of the number, so the raw count and the printed
// number select different words -- 2233 takes the "few" form, 2200 the "many"
// one -- and a unit word chosen from the raw count reads as a grammar error
// beside the printed number. ru/prolific/ is a Russian card whose counts pass
// 1000 with raw last digits that select the "one" and "few" forms (1001, 1021,
// 1101 and 2233), and the query-shape page publishes the module's helper for
// counts on both sides of each compact tier and rounding step, in both
// languages.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDS,
  QUERY_PAGE,
  RU_QUERY_PAGE,
  attrValue,
  citations,
  decodeEntities,
  element,
  elementsByClass,
  extractedText,
  page,
  textOf,
} from './helpers.js';

const PROLIFIC_PAGE = 'ru/prolific/index.html';

function probe(dir, rel) {
  const match = /data-compact-probe="?([^"\s>]+)"?/.exec(page(dir, rel));
  assert.ok(match, `${rel} publishes the compact-count probe`);
  // The plain build escapes a "+" in an attribute as &#43;.
  const json = Buffer.from(decodeEntities(match[1]), 'base64').toString('utf8');
  return Object.fromEntries(JSON.parse(json).map((p) => [p.count, `${p.value} ${p.unit}`]));
}

const EXPECTED_EN = {
  1: '1 commit',
  2: '2 commits',
  1000: '1k commits',
  1021: '1k commits',
  1049: '1k commits',
  1050: '1.1k commits',
  2233: '2.2k commits',
  1200000: '1.2M commits',
};

const EXPECTED_RU = {
  1: '1 коммит',
  2: '2 коммита',
  5: '5 коммитов',
  21: '21 коммит',
  22: '22 коммита',
  999: '999 коммитов',
  1000: '1k коммитов',
  1021: '1k коммитов',
  1049: '1k коммитов',
  1050: '1.1k коммитов',
  1101: '1.1k коммитов',
  2233: '2.2k коммитов',
  999950: '1M коммитов',
  1200000: '1.2M коммитов',
};

for (const build of BUILDS) {
  test(`[${build.name}] the helper picks the unit word for the number it prints`, () => {
    const en = probe(build.dir, QUERY_PAGE);
    for (const [count, text] of Object.entries(EXPECTED_EN)) {
      assert.equal(en[count], text, `en ${count}`);
    }
    assert.deepEqual(probe(build.dir, RU_QUERY_PAGE), EXPECTED_RU);
  });

  test(`[${build.name}] the Russian strip agrees with its compact numbers`, () => {
    const strip = element(page(build.dir, PROLIFIC_PAGE), 'github-profile__section--headline');
    assert.equal(
      extractedText(strip.inner),
      'за последние 12 месяцев: 2.2k коммитов, 1k созданных пул-реквестов, 1k принято, 1 внешний репозиторий, 1 организация, 0 активных дней',
    );
    const raw = Object.fromEntries(
      elementsByClass(strip.inner, 'github-profile__metric').map((m) => [
        attrValue(m.openTag, 'data-metric'),
        attrValue(m.openTag, 'data-raw'),
      ]),
    );
    assert.equal(raw.commits, '2233', 'a raw count whose own form is "few"');
    assert.equal(raw.prs, '1021', 'a raw count whose own form is "one"');
    assert.equal(raw['prs-merged'], '1001', 'a raw count whose own form is "one"');
  });

  test(`[${build.name}] the Russian rollup row agrees with its compact numbers`, () => {
    const row = element(page(build.dir, PROLIFIC_PAGE), 'github-profile__org-roll');
    assert.equal(attrValue(row.openTag, 'data-commits'), '2233');
    assert.equal(attrValue(row.openTag, 'data-prs'), '1021');
    assert.equal(attrValue(row.openTag, 'data-issues'), '1101');
    const units = Object.fromEntries(
      elementsByClass(row.inner, 'github-profile__org-roll-stat').map((s) => [
        attrValue(s.openTag, 'data-metric'),
        extractedText(s.inner),
      ]),
    );
    assert.deepEqual(units, {
      commits: '2.2k коммитов',
      prs: '1k созданных пул-реквестов',
      issues: '1.1k созданных задач',
      reviews: '2.2k ревью',
    });
  });

  test(`[${build.name}] the Russian Markdown sentence agrees with its compact numbers`, () => {
    assert.deepEqual(citations(build.dir, 'ru/prolific/index.md', 'fixture-prolific'), [
      '[github.com/fixture-prolific](https://github.com/fixture-prolific) (за последние 12 месяцев): 2.2k коммитов, 1k созданных пул-реквестов, 1k принято, 1 внешний репозиторий, 1 организация, 0 активных дней',
    ]);
  });

  test(`[${build.name}] the Russian reviews metric prints its compact number`, () => {
    const reviews = element(page(build.dir, PROLIFIC_PAGE), 'github-profile__section--reviews');
    assert.equal(textOf(element(reviews.inner, 'github-profile__metric-value').inner), '2.2k');
    assert.equal(extractedText(reviews.inner), 'за последние 12 месяцев: 2.2k ревью пул-реквестов');
  });
}
