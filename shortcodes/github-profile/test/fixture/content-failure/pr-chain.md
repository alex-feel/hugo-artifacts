---
title: 'A failed pull-request chain'
description: 'Under history="all" the pull-request chain of the earliest year fails after its retries.'
github_profile_fixture_fail: 'GitHubProfilePullRequests:'
github_profile_fixture_forbid:
  - 'GitHubProfilePullRequestCommits'
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The first page of the earliest contribution year's chain answers HTTP 502 on every attempt. The same key would fail the first page of every later year's chain as well, so a second warning appears exactly when the card keeps sending work requests after a failed one.

{{< github-profile user="fixture-dev" sections="headline" history="all" merged-prs="true" avatar="none" >}}
