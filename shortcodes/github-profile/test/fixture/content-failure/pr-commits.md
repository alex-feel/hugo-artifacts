---
title: 'A failed commit page'
description: 'The commit page of a pull request above 100 commits fails after its retries.'
github_profile_fixture_fail: 'GitHubProfilePullRequestCommits:c-102-1'
github_profile_fixture_forbid:
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The second commit page of #102 answers HTTP 502 on every attempt, and no history request follows it. The rollup rows lose their commits, and every owner keeps its row through the pull requests, issues or reviews it shows, so the list keeps its top two rows, states its owner count and names the four rows the cap cut; the warning leaves both numbers out.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" org-rollup-limit="2" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
