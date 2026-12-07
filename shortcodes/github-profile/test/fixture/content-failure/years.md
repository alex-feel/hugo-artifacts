---
title: 'A failed yearly request'
description: 'Under history="all" the yearly totals fail after their retries.'
github_profile_fixture_fail: 'GitHubProfileYearTotals:'
github_profile_fixture_forbid:
  - 'GitHubProfileYearLists'
outputs:
  - 'html'
  - 'markdown'
---

The yearly totals answer HTTP 502 on every attempt, no yearly lists request follows, and the card falls back to the last 12 months for every number and says so, the activity score included, which takes the 12-month commit median.

{{< github-profile user="fixture-dev" sections="headline,calendar,org-rollup" history="all" merged-prs="true" show-streak="true" show-rank="true" avatar="none" >}}
