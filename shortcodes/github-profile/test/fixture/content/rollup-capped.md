---
title: 'A capped rollup with an owner known through commits alone'
description: "The rollup cap cuts two of three rows, one of them a user account known only through the person's commits."
---

fixture-capped's rollup forms three rows: capped-labs through a pull request, two issues and a commit, capped-pal, a user account, through two direct pushes alone, and capped-guild through a review. Under `org-rollup-limit="1"` the list keeps capped-labs, publishes its owner count of three and closes with `and 2 more`. The failure build's `capped-history/` page renders the same call after a failed history request, where the note must be absent, so this page is what shows the note would otherwise be there.

{{< github-profile user="fixture-capped" sections="headline,org-rollup" org-rollup-limit="1" avatar="none" >}}
