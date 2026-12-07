---
title: 'No work requests'
description: 'Sections that show no commit-derived number send the snapshot alone.'
github_profile_fixture_forbid:
  - 'GitHubProfilePullRequests'
  - 'GitHubProfilePullRequestCommits'
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

None of these sections shows a number the pull-request pages, their commit pages or the history pages feed, and the language row measures the owned repositories, so the card sends the snapshot alone. The front matter forbids every other request: the seam fails the build if the module sends one.

{{< github-profile user="fixture-dev" sections="identity,orgs,languages" avatar="hotlink" >}}
