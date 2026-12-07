---
title: 'History, all time'
description: 'The card under history="all": every number over every contribution year.'
outputs:
  - 'html'
  - 'markdown'
---

Every number on this card covers the whole history: the yearly blocks are summed, the commit count walks the pull requests of every contribution year, and the calendar summary, the active days and both streaks run over every year while the grid itself stays on the last 12 months and says so. The as-of label is off (`as-of="none"`), so the current facts carry no visible date while their `data-window="current"` stays. The activity score is on, so it runs over the all-time numbers with the all-time commit median.

{{< github-profile user="fixture-dev" sections="headline,calendar,org-rollup,reviews,contributed" history="all" show-streak="true" merged-prs="true" show-rank="true" avatar="hotlink" as-of="none" >}}
