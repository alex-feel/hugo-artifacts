---
title: 'A withheld commit page beside a rollup owner'
description: 'GitHub withholds the second commit page of a pull request whose owner keeps its row through the pull request, beside an owner known through commits alone.'
github_profile_fixture_withhold: 'GitHubProfilePullRequestCommits:c-5-1'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The second commit page of other-org/tracker#5 answers HTTP 200 with its pull request null and one NOT_FOUND error, so other-org's commit count and the headline commit count are omitted. other-org keeps its row through the issue and the pull request opened there. The history requests still go out and complete mixed-org's commit count, so mixed-org keeps its row too. Both owners are known, so the list keeps its owner count, and with org-rollup-limit="1" it names the one row the cap cut. The warning leaves both numbers out.

{{< github-profile user="fixture-mixed" sections="headline,org-rollup" org-rollup-limit="1" avatar="none" >}}
