---
title: 'A refused worked-in request'
description: 'GitHub refuses the worked-in language request as a whole.'
github_profile_fixture_refuse: 'GitHubProfileCodeRepositories:'
---

The worked-in language request answers HTTP 200 with no data and a rate-limit error. The language row is omitted, and the warning names the refusal rather than seven withheld repositories. The refusal names no rate-limit reset at all, so the module cannot tell when the limit ends and does not send the request again.

{{< github-profile user="fixture-dev" sections="headline,languages" language-scope="worked-in" avatar="none" >}}
