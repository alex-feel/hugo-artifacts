---
title: 'A failed history request beside an organization row'
description: 'The history request fails on a card whose rollup keeps organizations, beside a user account known only through commits.'
github_profile_fixture_fail: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The history request for helper-org/app and buddy/scripts answers HTTP 502 on every attempt, so every commit count is omitted. Under org-rollup-owners="organizations" buddy, a user account, is no rollup owner, and helper-org keeps its row through the pull request opened there, so the list keeps its owner count and the warning names none; the footprint still goes, because buddy/scripts reaches it through the person's commits alone. The Markdown output of the same call prints the same warning, because both renders resolve the owner filter alike.

{{< github-profile user="fixture-helper" sections="headline,org-rollup" org-rollup-owners="organizations" avatar="none" >}}
