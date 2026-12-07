---
title: 'Shortcode Smoke Fixture, Canned Answers'
---

Every variant that shows a time label is called three times against one canned record: without its display parameter, with `relative`, and with `none`. That is the `github-repo` card and hero and the `hf-space` and `arxiv-paper` heroes. The record is the same for all three calls, so the call without the parameter is the positive control for the other two. Only the canned build reads this directory, and its seam answers every request, so these calls fetch nothing.

## github-repo default

{{< github-repo url="https://github.com/canned-owner/canned-repo" >}}

## github-repo relative

{{< github-repo url="https://github.com/canned-owner/canned-repo" updated="relative" >}}

## github-repo none

{{< github-repo url="https://github.com/canned-owner/canned-repo" updated="none" >}}

## github-repo hero default

{{< github-repo url="https://github.com/canned-owner/canned-repo" variant="hero" >}}

## github-repo hero relative

{{< github-repo url="https://github.com/canned-owner/canned-repo" variant="hero" updated="relative" >}}

## github-repo hero none

{{< github-repo url="https://github.com/canned-owner/canned-repo" variant="hero" updated="none" >}}

## hf-space default

{{< hf-space id="canned-owner/canned-space" variant="hero" >}}

## hf-space relative

{{< hf-space id="canned-owner/canned-space" variant="hero" updated="relative" >}}

## hf-space none

{{< hf-space id="canned-owner/canned-space" variant="hero" updated="none" >}}

## arxiv-paper default

{{< arxiv-paper id="2301.00001" variant="hero" >}}

## arxiv-paper relative

{{< arxiv-paper id="2301.00001" variant="hero" revised="relative" >}}

## arxiv-paper none

{{< arxiv-paper id="2301.00001" variant="hero" revised="none" >}}
