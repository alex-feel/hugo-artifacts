---
title: 'A refused snapshot'
description: 'GitHub refuses the profile request as a whole.'
github_profile_fixture_refuse: 'GitHubProfileSnapshot:'
github_profile_fixture_refuse_reset: 'future'
---

The profile request answers HTTP 200 with no data and a rate-limit error, so the widget degrades to the identity chip and names the rate limit as the reason. The refusal names a rate-limit reset that has not come yet, so the limit is still spent and the module does not send the request again.

{{< github-profile user="fixture-dev" sections="identity" avatar="none" >}}
