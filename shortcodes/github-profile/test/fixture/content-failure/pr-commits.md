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

The second commit page of #102 answers HTTP 502 on every attempt, and no history request follows it. The rollup keeps its top two rows and states neither its owner count nor how many rows the cap cut, because an owner known only through the person's commits would drop out of the rows while its commit count is unknown; the warning names both omissions.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" org-rollup-limit="2" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
