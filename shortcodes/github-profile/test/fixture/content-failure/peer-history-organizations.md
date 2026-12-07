---
title: 'A failed history request behind a rollup with no owner'
description: 'The history request fails on a card whose rollup keeps organizations and whose only external owner is a user account.'
github_profile_fixture_fail: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The history request for peer-maintainer/tool answers HTTP 502 on every attempt, so every commit count is omitted. Under org-rollup-owners="organizations" the rollup keeps no owner at all, because the period's only external owner is a user account, so the failure leaves no owner count to omit and the warning names none. The Markdown output of the same call prints the same warning, because both renders resolve the owner filter alike.

{{< github-profile user="fixture-peer" sections="headline,org-rollup" org-rollup-owners="organizations" avatar="none" >}}
