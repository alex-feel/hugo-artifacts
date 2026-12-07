---
title: 'Withheld lists'
description: 'An organization policy withholds the snapshot by-repository lists.'
github_profile_fixture_forbid:
  - 'GitHubProfileHistory'
  - 'GitHubProfileCodeRepositories'
---

The snapshot answers with its by-repository lists withheld, the shape an organization policy restricting the token produces. Those lists name the repositories whose default branches hold the person's commits outside their pull requests, so every commit number is omitted rather than published short; the pull requests opened and the merged count still render, and no history request is sent.

{{< github-profile user="fixture-restricted" sections="headline,org-rollup" merged-prs="true" show-rank="true" avatar="none" >}}
