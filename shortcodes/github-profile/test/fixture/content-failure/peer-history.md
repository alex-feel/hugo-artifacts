---
title: 'A failed history request behind a user-owned row'
description: 'The history request fails on a card whose one rollup row belongs to a user account.'
github_profile_fixture_fail: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The history request for peer-maintainer/tool answers HTTP 502 on every attempt, so every commit count is omitted. peer-maintainer, a user account, keeps its row through the pull request opened there, and the list carries neither its owner count nor a remainder note, which the warning names. The Markdown output of the same call prints the same warning, because both renders resolve the owner filter alike.

{{< github-profile user="fixture-peer" sections="headline,org-rollup" avatar="none" >}}
