---
title: 'A failed pull-request chain'
description: 'Under history="all" the 2023 pull-request chain fails after its retries.'
github_profile_fixture_fail: 'GitHubProfilePullRequests:'
github_profile_fixture_forbid:
  - 'GitHubProfilePullRequestCommits'
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The first page of the 2023 chain answers HTTP 502 on every attempt. The same key would fail the first page of the 2024 and 2025 chains as well, so a second warning appears exactly when the card keeps sending work requests after a failed one.

{{< github-profile user="fixture-dev" sections="headline" history="all" merged-prs="true" avatar="none" >}}
