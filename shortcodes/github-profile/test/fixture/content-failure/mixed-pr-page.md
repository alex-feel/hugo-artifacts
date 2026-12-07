---
title: 'A failed pull-request page behind the footprint'
description: 'The pull-request page of a card whose footprint rests on commit counts fails after its retries.'
github_profile_fixture_fail: 'GitHubProfilePullRequests:'
github_profile_fixture_forbid:
  - 'GitHubProfilePullRequestCommits'
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The one pull-request page answers HTTP 502 on every attempt, so no history request goes out and the own commit counts of mixed-org/kept and mixed-org/paged, on no list but the commit list, stay unknown: the external repositories, the organizations and the contributed list are omitted together.

{{< github-profile user="fixture-mixed" sections="headline,contributed" avatar="none" >}}
