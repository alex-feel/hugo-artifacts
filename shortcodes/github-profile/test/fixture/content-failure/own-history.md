---
title: "A failed history request behind the person's own repository"
description: "The history request fails on a card whose only commit-list repository on no other list is the person's own."
github_profile_fixture_fail: 'GitHubProfileHistory:'
github_profile_fixture_forbid:
  - 'GitHubProfileCodeRepositories'
---

The history request for fixture-own/dotfiles and own-org/lib answers HTTP 502 on every attempt, so every commit count is omitted. fixture-own/dotfiles is on no list but the commit list, but it is the person's own repository, which never belongs to the external footprint, and own-org/lib belongs through the pull request opened there, so the footprint stays whole.

{{< github-profile user="fixture-own" sections="headline,contributed" avatar="none" >}}
