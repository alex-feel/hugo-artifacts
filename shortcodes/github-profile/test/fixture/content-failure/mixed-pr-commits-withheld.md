---
title: 'A withheld commit page beside the footprint'
description: 'GitHub withholds the second commit page of a pull request whose repository needs no commit count to belong to the footprint.'
github_profile_fixture_withhold: 'GitHubProfilePullRequestCommits:c-5-1'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The second commit page of other-org/tracker#5 answers HTTP 200 with its pull request null and one NOT_FOUND error, so the commit count of other-org/tracker and the headline commit count are omitted. other-org/tracker belongs to the footprint through its issue and its pull request whatever its commits, and the history requests still go out and decide mixed-org/kept and mixed-org/paged, so the footprint stays whole.

{{< github-profile user="fixture-mixed" sections="headline,contributed" avatar="none" >}}
