---
title: 'A failed commit page behind the footprint'
description: 'The second commit page of a pull request fails on a card whose footprint rests on commit counts.'
github_profile_fixture_fail: 'GitHubProfilePullRequestCommits:c-5-1'
github_profile_fixture_forbid:
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The second commit page of other-org/tracker#5 answers HTTP 502 on every attempt, so no history request goes out and the own commit counts of mixed-org/kept and mixed-org/paged stay unknown: the external repositories, the organizations and the contributed list are omitted together.

{{< github-profile user="fixture-mixed" sections="headline,contributed" avatar="none" >}}
