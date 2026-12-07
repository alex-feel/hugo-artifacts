---
title: 'A failed pull-request page'
description: 'The second pull-request page fails after its retries.'
github_profile_fixture_fail: 'GitHubProfilePullRequests:pr-w-1'
github_profile_fixture_forbid:
  - 'GitHubProfilePullRequestCommits'
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The second page of the pull-request chain answers HTTP 502 on every attempt. The card then sends no further work request -- no commit page, no history page, no worked-in request, which the front matter forbids -- and omits every number that depends on them: the commit count, the merged count, the activity score, every row's commits and the worked-in row, each of which the warning names. Pull requests opened, issues and reviews come from the snapshot and stay, and every rollup owner keeps its row through them, so the list keeps its owner count.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
