---
title: 'A refused pull-request page'
description: 'GitHub refuses the second pull-request page as a whole.'
github_profile_fixture_refuse: 'GitHubProfilePullRequests:pr-w-1'
github_profile_fixture_refuse_reset: 'future'
github_profile_fixture_forbid:
  - 'GitHubProfilePullRequestCommits'
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The second page of the pull-request chain answers HTTP 200 with no data and a rate-limit error. The page carries no pull requests at all, so it is a failed request rather than an empty page: the card sends no further work request, which the front matter forbids, and omits every number that depends on the chain -- the commit count, the merged count, the activity score, every row's commits and the worked-in row, each of which the warning names -- while pull requests opened, issues and reviews come from the snapshot and stay. Every rollup owner keeps its row through the pull requests, issues or reviews it shows, so the list keeps its owner count. The refusal names a rate-limit reset that has not come yet, so the module does not send the page again either.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
