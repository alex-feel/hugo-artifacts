---
title: 'A failed history page'
description: 'The second default-branch history page fails after its retries.'
github_profile_fixture_fail: 'GitHubProfileHistory:h-toolkit-1'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The second history page (toolkit alone) answers HTTP 502 on every attempt. Every commit-derived number is omitted, every owner's included, because the requests after the failed one were never sent; the merged count stays, because every pull-request page had resolved before the first history request.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
