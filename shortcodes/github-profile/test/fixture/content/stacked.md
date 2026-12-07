---
title: 'A commit in two pull requests'
description: "Two of the person's pull requests carry the same commits, as a branch opened from another pull request's branch does."
outputs:
  - 'html'
  - 'markdown'
---

The person opened #21 in stack-org/engine with two of their commits, then opened #22 from #21's branch, so #22 carries the same two commits and a third. Each commit counts once however many of their pull requests contain it: the headline, the Markdown sentence, stack-org's row and the worked-in weight of stack-org/engine all count three commits, where adding up each pull request's own count would give five.

{{< github-profile user="fixture-stacked" sections="headline,org-rollup,languages" language-scope="worked-in" avatar="none" >}}
