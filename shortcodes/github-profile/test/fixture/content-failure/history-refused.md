---
title: 'A refused history request'
description: 'GitHub refuses the first default-branch history request as a whole.'
github_profile_fixture_refuse: 'GitHubProfileHistory:'
github_profile_fixture_refuse_reset: 'future'
github_profile_fixture_forbid:
  - 'GitHubProfileHistory:h-toolkit-1'
  - 'GitHubProfileCodeRepositories'
---

The history request answers HTTP 200 with no data and a rate-limit error, the answer GitHub gives when the GraphQL rate limit is spent. Nothing in that request was answered, so it is a failed request rather than six withheld repositories: every commit-derived number is omitted, every owner's included, and nothing is sent after it. The refusal names a rate-limit reset that has not come yet, so the limit is still spent and the module does not send the request again.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
