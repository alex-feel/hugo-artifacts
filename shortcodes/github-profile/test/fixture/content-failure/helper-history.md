---
title: 'A failed history request behind a user known through commits alone'
description: "The history request fails on a card whose rollup keeps a user account known only through the person's commits."
github_profile_fixture_fail: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The history request for helper-org/app and buddy/scripts answers HTTP 502 on every attempt, so every commit count is omitted. buddy, a user account, is on no list but the commit list, so its row rests on its commit count alone and drops out with it: under the default org-rollup-owners="all" the list publishes neither its owner count nor a remainder note, and the warning names both. buddy/scripts reaches the footprint the same way, so the footprint goes too. The Markdown output of the same call prints the same warning, because both renders resolve the owner filter alike.

{{< github-profile user="fixture-helper" sections="headline,org-rollup" avatar="none" >}}
