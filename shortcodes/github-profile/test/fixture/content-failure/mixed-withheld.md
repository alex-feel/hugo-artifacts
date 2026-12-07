---
title: 'A withheld repository behind the footprint'
description: 'GitHub withholds a repository the footprint holds through commits alone.'
github_profile_fixture_withhold: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The first history request answers HTTP 200 with mixed-org/kept null and one NOT_FOUND error, while mixed-org/paged answers both of its pages. mixed-org/kept is on no other list, so whether it belongs to the footprint is unknown: the external repositories, the organizations and the contributed list are omitted together, even though mixed-org/paged and other-org/tracker are decided.

{{< github-profile user="fixture-mixed" sections="headline,contributed" avatar="none" >}}
