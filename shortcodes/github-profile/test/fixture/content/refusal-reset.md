---
title: 'A cached refusal whose limit has reset'
description: 'A rate-limit refusal an earlier build cached is fetched again once its reset has passed.'
github_profile_fixture_refuse: 'GitHubProfilePullRequests:pr-w-1'
github_profile_fixture_refuse_reset: 'past'
---

The second pull-request page answers with the refusal GitHub sends once the GraphQL rate limit is spent, naming a reset an hour before the build day began: the answer an earlier build of the same day cached before the limit reset. The module sends that page again with the reset named in a comment closing its query, the seam answers it, and the card renders every number with nothing omitted and nothing logged.

{{< github-profile user="fixture-dev" sections="headline" merged-prs="true" avatar="none" >}}
