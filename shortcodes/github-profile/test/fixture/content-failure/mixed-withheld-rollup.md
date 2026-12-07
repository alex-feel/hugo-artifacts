---
title: 'A withheld repository behind a rollup owner'
description: "GitHub withholds a repository of the one rollup owner known through the person's commits alone."
github_profile_fixture_withhold: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The first history request answers HTTP 200 with mixed-org/kept null and one NOT_FOUND error. mixed-org is on no list but the commit list, so its row rests on its commit count alone and drops out while that count is incomplete. Nobody can tell whether the rollup holds one owner or two, so the list publishes neither its owner count nor a remainder note, and the warning names both. other-org keeps its row, commits included, because its commit count is complete.

{{< github-profile user="fixture-mixed" sections="headline,org-rollup" avatar="none" >}}
