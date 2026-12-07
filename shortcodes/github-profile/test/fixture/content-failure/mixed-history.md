---
title: 'A failed history page behind the footprint'
description: 'The second history page of a repository the footprint holds through commits alone fails after its retries.'
github_profile_fixture_fail: 'GitHubProfileHistory:h-paged-1'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
outputs:
  - 'html'
  - 'markdown'
---

The first history request answers for the person's three commit-list repositories, then the second page of mixed-org/paged answers HTTP 502 on every attempt. None of them is on another list, so their place in the footprint rests on commit counts the failure left incomplete: the external repositories, the organizations and the contributed list are omitted together, other-org/tracker included, rather than counting what was already decided.

{{< github-profile user="fixture-mixed" sections="headline,contributed" avatar="none" >}}
