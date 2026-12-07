---
title: 'A refused commit page'
description: 'GitHub refuses the commit page of a pull request above 100 commits as a whole.'
github_profile_fixture_refuse: 'GitHubProfilePullRequestCommits:c-102-1'
github_profile_fixture_refuse_reset: 'future'
github_profile_fixture_forbid:
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The second commit page of #102 answers HTTP 200 with no data and a rate-limit error, and no history request follows it. The refusal names a rate-limit reset that has not come yet, so the limit is still spent and the module does not send the request again.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
