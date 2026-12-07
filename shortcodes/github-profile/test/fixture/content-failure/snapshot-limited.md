---
title: 'A rate-limited snapshot'
description: 'GitHub answers the profile request with HTTP 403 and a spent rate limit.'
github_profile_fixture_limit: 'GitHubProfileSnapshot:'
---

The profile request answers HTTP 403 with no rate-limit budget left and a reset three days ahead. The module reads both headers, classifies the answer as the rate limit rather than an authorization failure, stops after the first attempt and names the wait in its warning, and the widget degrades to the identity chip that names the rate limit as the reason.

{{< github-profile user="fixture-dev" sections="identity" avatar="none" >}}
