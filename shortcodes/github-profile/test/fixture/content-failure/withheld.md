---
title: 'A withheld repository'
description: 'GitHub withholds one repository inside an answered history request.'
github_profile_fixture_withhold: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The first history request answers HTTP 200 with its first repository (fixture-labs/toolkit) null and one NOT_FOUND error, the shape GitHub returns for a repository it will not resolve. That owner's commits and the headline commit count are omitted, and the warning names each of them, while the other owners' commits stay complete. fixture-labs keeps its row through its pull requests, issues and reviews, so the list keeps its owner count.

{{< github-profile user="fixture-dev" sections="headline,org-rollup,languages" language-scope="worked-in" merged-prs="true" show-rank="true" avatar="none" >}}
