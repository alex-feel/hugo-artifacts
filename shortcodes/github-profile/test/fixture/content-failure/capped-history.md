---
title: 'A failed history request behind a capped rollup'
description: "The history request fails on a card whose rollup cap cuts rows while one owner is known only through the person's commits."
github_profile_fixture_fail: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The history request for capped-labs/engine and capped-pal/dotfiles answers HTTP 502 on every attempt, so every commit count is omitted. capped-pal, a user account, is on no list but the commit list, so its row rests on its commit count alone and drops out with it. capped-labs and capped-guild keep their rows through their pull request, issues and review, two rows against a cap of one, but how many rows were cut is unknown, so the list publishes neither its owner count nor a remainder note, and the warning names both. The main build's `rollup-capped/` page renders the same call with every request answered, and its note reads `and 2 more`.

{{< github-profile user="fixture-capped" sections="headline,org-rollup" org-rollup-limit="1" avatar="none" >}}
