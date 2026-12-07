---
title: 'A refused snapshot'
description: 'GitHub refuses the profile request as a whole.'
github_profile_fixture_refuse: 'GitHubProfileSnapshot:'
---

The profile request answers HTTP 200 with no data and a rate-limit error, so the widget degrades to the identity chip and names the rate limit as the reason.

{{< github-profile user="fixture-dev" sections="identity" avatar="none" >}}
