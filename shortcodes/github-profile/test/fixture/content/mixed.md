---
title: 'A footprint resting on commit counts'
description: "Two repositories reach the footprint through the person's own commits alone, a third through an issue."
outputs:
  - 'html'
  - 'markdown'
---

GitHub lists mixed-org/kept and mixed-org/paged for the person's commits in the period and names them on no other list, so each belongs to the footprint because the person's own commits there in the period are above zero: one direct push in mixed-org/kept, and 101 in mixed-org/paged over two history pages. GitHub lists mixed-org/relic for their commits too, but its one commit that landed in the period belongs to a pull request they opened before it, so it belongs nowhere. other-org/tracker belongs through an issue and a pull request the person opened. The failure build's `mixed-` pages leave one of those commit counts incomplete, and this page is what the card shows when every count is complete.

{{< github-profile user="fixture-mixed" sections="headline,contributed" avatar="none" >}}
