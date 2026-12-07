---
title: 'A refused history request among two'
description: 'GitHub refuses the first of two history requests as a whole.'
github_profile_fixture_refuse: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The first history request (ten repositories) answers HTTP 200 with no data and a rate-limit error. The same key would refuse the second request (one repository) as well, so a second warning appears exactly when the card keeps sending history requests after a refused one.

{{< github-profile user="fixture-wide" sections="headline" avatar="none" >}}
