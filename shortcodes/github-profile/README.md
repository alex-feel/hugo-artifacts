# github-profile

Hugo shortcode module that renders a GitHub person-profile widget for presenting one's own GitHub activity and achievements: contribution totals, the contribution calendar, per-organization rollups, external-collaboration footprint, language depth, and optional identity and showcase sections. The module outputs style-agnostic semantic HTML with [BEM](https://getbem.com/) CSS class hooks and machine-readable `data-*` attributes, delegating all visual styling to the consuming site, plus a compact pure-Markdown rendering for markdown output formats (see [Markdown output variant](#markdown-output-variant)). It is built for self-presentation surfaces -- a portfolio, a team page, a speaker bio -- where the subject publishes their own public activity.

The widget aggregates composites GitHub itself never presents in one place: per-organization contribution rollups by type (commits, pull requests, issues, reviews), an external-vs-own collaboration split, review activity as a first-class number, and active days, and every number on the card counts one thing -- the person's own created work -- over the period the `history` parameter names: the last 12 months or every contribution year. Each section states its period in text and in data attributes, and facts that are current rather than over a period carry an "as of" label with the build date (see [Data Honesty and Limits](#data-honesty-and-limits)).

## Installation

Import the module in your site's Hugo configuration:

```toml
# hugo.toml

[[module.imports]]
path = 'github.com/alex-feel/hugo-artifacts/shortcodes/github-profile'
```

Then fetch it:

```bash
hugo mod get github.com/alex-feel/hugo-artifacts/shortcodes/github-profile
```

**Important -- template lookup precedence:** If your site already has a file at `layouts/_shortcodes/github-profile.html`, Hugo will use the local file instead of the module's shortcode. You must delete the local file for the module to take effect.

## Requirements

- Hugo v0.160.0+ (any edition)
- Go 1.22+
- A `HUGO_GITHUB_TOKEN` environment variable (see Authentication -- the GitHub GraphQL API has no anonymous tier, so without a token the widget renders only the identity chip)
- A site `timeout` of `'300s'` (Hugo's default is 60s): a card that shows commit numbers or the contributed list makes paged requests that take about a minute for an active profile (see [Interplay with Hugo's render timeout](#interplay-with-hugos-render-timeout))

## Usage

```go-html-template
{{</* github-profile user="octocat" */>}}
```

### Variants

The `variant` parameter selects a curated section preset. Default is `card`.

#### compact -- One-line metric strip

```go-html-template
{{</* github-profile user="octocat" variant="compact" */>}}
```

Renders only the `headline` section as a single metric strip that opens with its period (`last 12 months: 31 commits, 9 pull requests opened, ...`): commits, pull requests opened, the external footprint, and active days.

#### card -- Activity card (default)

```go-html-template
{{</* github-profile user="octocat" */>}}
{{</* github-profile user="octocat" variant="card" */>}}
```

Renders `headline`, `calendar`, `org-rollup`, `languages`, and `reviews` -- pure activity evidence with no identity fields. The default deliberately complements a page that already presents the person (photo, name, bio, social links): it shows only what such a page lacks. Identity, memberships, pinned repositories, and social links stay one `sections` token away.

#### full -- Complete dossier

```go-html-template
{{</* github-profile user="octocat" variant="full" */>}}
```

Renders all ten sections, including identity, for standalone use where the widget is the page's only presentation of the person.

### Sections

The `sections` parameter overrides the preset with a comma-separated token list, rendered in the given order:

| Token | Content |
| --- | --- |
| `identity` | Avatar, name, login, hireable badge, pronouns, bio, status, company, location, website, years on GitHub (a current fact, with the as-of label) |
| `headline` | Metric strip over the period, with the window stated: the person's own commits, pull requests opened (plus how many were merged, under `merged-prs`), external repositories and organizations, active days, the optional activity score |
| `calendar` | Contribution calendar (heatmap) of the last 12 months with per-day counts, weekdays and quartile levels, a visible locale-formatted summary (the period's total, unit, window statement), and a less-to-more legend, then the opt-in streaks on a line of their own that states their window; under `history="all"` the summary and the streaks cover every year and the grid states its own 12-month window |
| `org-rollup` | Per-organization rollup over the period: own commits, pull requests opened, issues opened and reviews per owner, each row led by the owner's avatar |
| `languages` | Byte-weighted language shares over the repository set `language-scope` selects (default: the person's own non-fork repositories, a current fact with the as-of label; under `worked-in`, weighted over the period) |
| `reviews` | Pull request reviews given over the period |
| `contributed` | Repositories the person contributed to in the period and does not own, by current stars (each star count with the as-of label) |
| `orgs` | Public organization memberships, each led by the organization's avatar (a current fact, with the as-of label) |
| `pinned` | The person's pinned repositories (their stars are current, with the as-of label) |
| `socials` | Verified social accounts, LinkedIn first |

```go-html-template
{{</* github-profile user="octocat" sections="headline,calendar,contributed" */>}}
```

### Language scope

The `languages` section reports byte-weighted language shares, and `language-scope` decides which repositories it counts. The heading changes with the scope, so the claim and the data always describe the same set.

| Value | Repositories counted | Heading |
| --- | --- | --- |
| `owned` (default) | The person's own non-fork repositories, whole | `Languages by code volume` |
| `worked-in` | Those, plus the repositories the person does not own and has own commits in, in the period, each scaled by the ratio of those own commits to the repository's default-branch commits by anyone over the period, at most 1 | `Languages in repositories worked in` |

```go-html-template
{{</* github-profile user="octocat" language-scope="worked-in" */>}}
```

**Why the default is the narrow one.** GitHub reports language byte counts per REPOSITORY, never per contributor. Over repositories a person owns, those counts approximate what they wrote. Over repositories they merely touched, they do not, and the gap is not marginal: a set that enrolls a repository on _any_ contribution would chart a 22 MB Go project as 22 MB of Go on the strength of one filed issue. On a real profile that mechanism supplied 90.5% of the charted bytes and published `Go 20.7%` for someone who had never written a line of Go. The distortion grows with how useful a person is in other people's projects, and nothing in the output hints at it.

**How `worked-in` weights what it counts.** Narrowing the set is not enough on its own, because membership says nothing about size. A repository enters the set only through the person's own commits in it in the period -- the same commits the headline counts -- so an issue-only or review-only repository contributes nothing under either scope. Each member is then scaled by `f = min(own / denominator, 1)`, where `own` is the person's own commits in the repository in the period and the denominator is the repository's default-branch commits by anyone over the same period (up to the build day under `history="all"`), so a repository's bytes enter the row as `bytes × f` rather than whole. Owned repositories keep weight 1, which is the same whole-repository basis the default scope documents. GraphQL exposes no per-LANGUAGE authorship (and the REST contributor-statistics endpoint returns per-contributor line counts with no language split), so the per-REPOSITORY commit ratio is the closest attribution the API sells; the languages and denominators come from one extra request per ten member repositories (see Rate limits).

Two consequences are worth knowing. The person's own count matches only commits whose **author email is linked** to the GitHub account, so an unlinked email undercounts it. And a member with **no usable denominator** -- an empty default branch -- is excluded from the row entirely, because a repository that cannot be weighted may not be counted whole. When the commit counts or the worked-in request are incomplete -- a request failed, or GitHub withheld a repository -- the row is not rendered at all; it is never replaced by a row built another way. The row states its period like every period section.

Machine consumers read the scope from `data-language-scope` and the attribution model from `data-language-attribution` (`repository` or `authorship-weighted`) on the list, so the numbers are never presented without the question they answer.

## Parameters

| Parameter | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `user` | string | yes | -- | GitHub login of the person to present |
| `variant` | string | no | `card` | Section preset: `compact`, `card`, `full` |
| `sections` | string | no | preset | Comma-separated section tokens overriding the preset, rendered in order |
| `history` | string | no | `year` | The period every number on the card follows: `year` (the 12 months of UTC days ending on the build day) or `all` (every contribution year, up to the build day). Each section states its period. A card whose yearly requests fail under `all` falls back to the last 12 months and says so -- see Data Honesty and Graceful Degradation |
| `language-scope` | string | no | `owned` | Which repositories the `languages` row measures: `owned` (the person's own non-fork repositories, whole) or `worked-in` (those plus the repositories they do not own and have own commits in, in the period, each scaled by the ratio of those own commits to the repository's default-branch commits by anyone over the period, at most 1). The section's heading changes with it -- see Language scope |
| `show-streak` | bool | no | `false` | Compute current/longest contribution streaks and show them in the calendar section, on a line that states the period they cover |
| `show-rank` | bool | no | `false` | Compute the transparent activity score (see Computed Metrics) |
| `merged-prs` | bool | no | `false` | Add how many of the pull requests opened in the period were merged, beside their count, in the headline and the Markdown sentence; no extra request |
| `as-of` | string | no | `date` | Display mode of the "as of <build date>" label on current facts: `relative`, `date`, `none` -- see [The as-of label](#the-as-of-label) |
| `org-rollup-limit` | int | no | `10` | How many rollup rows render, top-N by the sum of the numbers each row shows; `0` renders every row. A truncated list carries its pre-cap total in `data-total` and closes with a visible localized remainder note, except after a failed or withheld work request that leaves the commit count of an owner known only through the person's commits incomplete, when it carries neither (see [Graceful Degradation](#graceful-degradation)) |
| `org-rollup-owners` | string | no | `all` | Which owner types the rollup keeps: `all` (organizations and user accounts alike) or `organizations` (rows owned by individual user accounts are dropped before the cap, so `data-total` and the remainder note count only kept owners). The list names the selection in `data-owners` either way, and the warning of a failed or withheld work request names the list's owner count only when an owner the rollup keeps is known through the person's commits alone |
| `contributed-limit` | int | no | `12` | How many contributed repositories render, top-N by stars; `0` renders every one |
| `avatar` | string | no | `fetch` | Avatar handling for the identity avatar and the organization avatars in the rollup and membership lists: `fetch` (build-time copies, placeholder on failure), `hotlink`, `none` |
| `name` | string | no | API | Display-name override (also used by the degraded identity chip) |
| `attribution` | bool | no | `true` | Render the `@login on GitHub` source line |
| `class` | string | no | -- | Additional CSS class(es) appended to the root element |

Validation:

- Omitting `user`, or passing a value that is not a well-formed GitHub login (alphanumerics and inner hyphens, at most 39 characters), fails the build with an error message.
- Passing an invalid `variant`, `history`, `avatar`, `language-scope`, `org-rollup-owners`, or `as-of` value fails the build with an error message.
- Passing a non-integer or negative `org-rollup-limit` or `contributed-limit` fails the build with an error message; `0` is valid and means every row.
- Unknown `sections` tokens emit a warning and are ignored; if nothing valid remains, the variant preset applies.

## The as-of label

Stars, organization memberships, years on GitHub and owned language shares are current facts -- today's values, not numbers over the card's period -- so each carries `data-window="current"` on its own element and a visible localized label: `as of` followed by the build date inside a `<time>` element whose `datetime` attribute carries the build day (`YYYY-MM-DD`). The label follows the title in the `orgs`, `pinned` and owned `languages` sections, and sits after the text of the years-on-GitHub item and after each star count in the `contributed` list. Social links carry no number and no label. The `as-of` parameter chooses what a reader sees:

| Mode | Output | Staleness |
| --- | --- | --- |
| `date` (default) | `as of Dec 7, 2026` -- the localized date via Hugo's `:date_medium` token | Never stale, at any rebuild cadence |
| `relative` | `as of today` | Accurate while the site rebuilds at least daily |
| `none` | The label is not rendered; `data-window="current"` stays | -- |

The default is `date` rather than the `relative` default of the sibling modules' time labels: the date is the build day, so a site that rebuilds rarely would otherwise publish an "as of today" that ages with every day the page is served, while a date is a fact. The relative phrase counts calendar days between UTC dates, never hours, and the `datetime` attribute lets the consuming site's own script re-render the label on every page load from the machine-readable value -- the module ships no JavaScript. The localized prefix sits outside `<time>`, so such a script replacing the element's text keeps it.

CSS hooks: the label carries `github-profile__as-of` and the `<time>` element `github-profile__time`.

## Authentication

The module calls the GitHub GraphQL API, which requires authentication for every request -- there is no anonymous tier. Without a token the module makes no API request at all and degrades to the identity chip.

### Setting up a token

1. [Create a personal access token](https://github.com/settings/tokens). A classic token with **zero scopes** suffices: scopes gate access to private data, not the rate-limit tier, and the widget reads only public data. Prefer it over a fine-grained token: an organization can restrict which fine-grained tokens may reach its resources, and a restricted token gets that organization's repository data withheld from the response rather than returned as public -- the widget then renders without what that data feeds (see Graceful Degradation). A classic zero-scope token is not subject to those per-organization restrictions.
2. Set the environment variable before running Hugo:

```bash
export HUGO_GITHUB_TOKEN="ghp_your_token_here"
hugo
```

The variable **must** be prefixed with `HUGO_`. Hugo's default security policy restricts `os.Getenv` to variables matching `^HUGO_` and `^CI$`. A variable named `GITHUB_TOKEN` (without the `HUGO_` prefix) will silently return an empty string.

When `HUGO_GITHUB_TOKEN` is unset, the module emits a single warn-only preflight message per build (deduplicated via `hugo.Store`) and every widget renders the identity chip. The build always continues.

## Rate limits

The GraphQL primary limit is 5,000 points per hour for a personal access token and 1,000 per hour per repository for a GitHub Actions token. Which requests a profile costs depends on what it renders:

| Configuration | Requests per rendered profile |
| --- | --- |
| any | 1 GraphQL POST, the snapshot (1 point) |
| `history="all"` | + the yearly totals and the yearly lists, each in POSTs of at most four contribution years (1 point each) |
| a rendered `headline`, `org-rollup`, `contributed`, or `languages` under `language-scope="worked-in"`, or the Markdown output | + the work requests: one POST per 100 pull requests opened in the period (1 point, a few seconds each), a commit-page POST for the pull requests above 100 commits, and the default-branch history -- one POST per ten repositories per 100 of the person's commits in each (1 point per repository page) |
| `language-scope="worked-in"` | + 1 GraphQL POST per ten repositories the person worked in (1 point) |
| `merged-prs="true"` | nothing extra: the pull-request pages carry the merged flag |
| `avatar="fetch"` | +1 image GET to GitHub's avatar CDN per avatar rendered -- the identity avatar when `identity` is active, plus one per distinct organization in the rollup and membership lists (not the API budget; a distinct avatar is fetched once per build however many surfaces render it) |

A card showing only `identity`, `orgs`, `pinned` or `socials` under `history="year"` sends the snapshot alone. For a measured active profile -- 615 pull requests and 1,883 default-branch commits across 22 repositories in 12 months -- a cold-cache build of its full card took about a minute under `history="year"`, its work requests costing about 50 points, and about a minute and a half under `history="all"`, which pages through every contribution year; a GitHub Actions build of one such profile spends about 50 of its 1,000 hourly points under `history="year"`. The by-repository lists hold at most 100 repositories each per period or year, the API's ceiling.

Hugo caches remote responses (`caches.getresource`), and every cache key carries the build day, so a rebuild on the same UTC day reads the cache while the next day's build fetches every response fresh -- past years' pages included, so a pull request merged since counts as merged. The one exception within a day is a cached rate-limit refusal, which a rebuild fetches again once the limit has reset (see [Resilience and Retries](#resilience-and-retries)). Each day therefore adds one set of cached responses to a cache that persists between builds; a site whose cache persists should set `[caches.getresource] maxAge` (for example `'48h'`) so old sets expire.

## Resilience and Retries

Every API request runs through one shared retry loop (`fetch-retry.html`) with header-aware error classification as the sibling [`github-repo`](../github-repo/) module: 5 attempts per request, 30s per-attempt timeout, a 120s wall-clock budget per request, per-attempt cache keys so no attempt reads the response cached for an earlier one, early breaks on provably-useless error classes (`primary-rate-limit`, `auth`, `not-found`, and a `secondary-rate-limit` whose reset exceeds the remaining budget), and a host-down circuit breaker (`hugo.Store` sentinel) so a full API outage costs the build roughly one budget instead of one per request. The constants are baked into `fetch-retry.html` and are not exposed as parameters. See the `github-repo` README for the full class taxonomy and rationale; this module reuses the contract with `github-profile:`-namespaced store keys. The classification reads GitHub's rate-limit headers (`X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After`) under the spelling Hugo hands them to a template in, Go's canonical one (`X-Ratelimit-Remaining`, `X-Ratelimit-Reset`), so an HTTP 403 with no budget left classifies as `primary-rate-limit` rather than `auth`, and when the profile request fails that way its warning names the wait the reset implies.

One correctness rule is GraphQL-specific: the GraphQL endpoint reports failures as HTTP 200 with a `{data, errors}` envelope, and an unknown login arrives as a null user block, not a 404. The retry loop therefore handles only transport-level failures; after it succeeds, the envelope is inspected exactly once, and an envelope-level failure (unknown user, insufficient scopes, GraphQL rate limit) is classified and degraded without retrying -- it is an authoritative API answer that a retry within the same build cannot change. HTTP status alone is never trusted.

A rate-limit refusal is still an answer that HTTP calls a success, so Hugo caches it under the day's key, and without more a rebuild later that day would read the refusal back after the limit had reset. GitHub sends the time the limit resets with the refusal (`X-RateLimit-Reset`), so when a cached refusal names a reset that has already passed, the module sends the request again with that reset named inside it, as a GraphQL comment closing the query, which GitHub ignores: the first rebuild after the reset fetches fresh data, and later rebuilds that day read it from the cache. The request itself has to change, not only its cache key, because within one build Hugo answers a request it has already seen by its URL and options, whatever the key. While the reset is still ahead, the limit is spent and that request is not sent again. A refusal that names no reset is kept until the next UTC day's key.

The snapshot also isolates the blast radius of organization token policies structurally: it queries the user through two aliased `user()` blocks in the same POST, with the four per-repository contribution lists in their own block. Those lists are the only place where a repository object hangs off a fully non-null schema path (`ContributionsCollection!` to `[XContributionsByRepository!]!` to `repository: Repository!`), so a repository the token may not read cannot be nulled in isolation there -- the null propagates up to the whole user. Everywhere else, repositories and organizations arrive as items of nullable node lists, where a restricted entry nulls only itself. Isolating the lists behind their own alias therefore stops the propagation at that alias, and the widget still renders everything except what the lists feed. The yearly lists travel in requests of their own for the same reason.

The paged requests are bounded. A pull-request chain's length comes from its first page (`totalCount`), and each later page is requested only while the previous one said `hasNextPage`. A history request carries at most ten repositories, because 22 in one request were measured at 8.5 seconds against GitHub's 10-second server limit. After the first work request that fails after its retries -- a pull-request page, a commit page, or a history page -- the card sends no further work request, so a slow GitHub cannot hold one card for one budget per remaining request.

### Interplay with Hugo's render timeout

Hugo aborts any page whose render exceeds the site-level `timeout` setting (default `60s`), and that abort fails the build. Every second this module spends fetching counts toward the clock of the page being rendered, and a card that shows commit numbers or the contributed list makes paged requests that take about a minute on a cold cache for an active profile (about a minute and a half under `history="all"`), plus up to 120s per request that GitHub answers slowly. A consuming site that renders profile widgets **must** raise the timeout:

```toml
timeout = '300s'
```

## Graceful Degradation

When a request cannot run, exhausts its retries, or comes back refused as a whole (HTTP 200 with errors and no data, which is how GitHub answers once the GraphQL rate limit is spent), the module does not break the build. A refusal stays in Hugo's cache for the rest of the UTC day unless it names a rate-limit reset, in which case a rebuild after that reset fetches the request again (see [Resilience and Retries](#resilience-and-retries)). It logs one structured warning per failed request and omits exactly the numbers that depend on it; nothing stands in for an omitted number. The warning of a failed or withheld work request lists each of those numbers, the footprint and the rollup list's owner count and remainder note included exactly when the card omits them. The module decides that list from the period's data and the call's `org-rollup-owners`, never from the sections the call renders, so the HTML and Markdown renders of one call print the same line and Hugo prints it once:

- **No token, unknown user, rate limit, host down, or any snapshot failure:** the widget renders the zero-API identity chip (name or login, linked to the GitHub profile) with the `github-profile--degraded` modifier and a `data-state` attribute naming the reason.
- **A failed yearly request under `history="all"`:** no further yearly request is sent, and the card falls back to the 12-month numbers for everything -- totals, calendar summary, streaks, rollup, footprint and the commit work -- and says so: every window statement reads `last 12 months` and carries `data-window="year"`, and `data-history` reads `year`. Current facts keep their `data-window="current"`.
- **A failed pull-request page:** the card sends no further work request and omits every commit count (the headline's, every rollup row's), the merged count, the activity score and the worked-in language row. The rows keep the pull requests, issues and reviews they show. When an owner the rollup keeps is known only through the person's commits, the list omits its owner count (`data-total`) and its remainder note too: that owner drops out of the rows while its commit count is unknown, so neither number would be complete. An owner with pull requests, issues or reviews in the period keeps its row, so a card whose every owner has one keeps both. When a repository reaches the external footprint through the person's commits alone, the external repositories, the organizations and the contributed list go with them (see [Computed Metrics](#computed-metrics)). Pull requests opened, issues, reviews and everything else render.
- **A failed commit page or history page:** the same, except the merged count, which every pull-request page had already delivered.
- **An entry GitHub withholds inside an answered request** (a repository the token may not read, returned as null beside the rest): that owner's commits, the headline commit count, the activity score and the worked-in language row are omitted, and so are the rollup list's owner count and remainder note when that owner is known to the rollup only through the person's commits, and the external repositories, the organizations and the contributed list when the withheld repository reaches the footprint through the person's commits alone, while every other owner's commits render; the remaining requests still go out, because a retry would meet the same refusal. A response that carries no data at all is not a set of withheld entries: GitHub refused the whole request, so it is a failed request, and the card stops there as it does after any failed page.
- **A failed worked-in request (`language-scope="worked-in"`):** the language row is omitted; it is never replaced by an unweighted row or one built another way.
- **Avatar fetch failure:** the placeholder icon renders instead of the image -- the person glyph for the identity avatar, the organization glyph for an organization's -- with one warning per distinct avatar however many surfaces render it. An organization whose data carries no avatar URL at all gets the same placeholder silently, because that is an API answer rather than a fetch failure.
- **Organization-restricted token:** when an organization policy withholds the snapshot's per-repository contribution lists (their aliased query block arrives null), the widget warns once and omits what the lists feed: the per-organization rollup, the external repositories and organizations, the contributed list, and -- because the lists name the repositories whose default branches hold the person's commits outside their pull requests -- every commit count, the activity score and the worked-in language row. Pull requests opened, the merged count and everything else render. Under `history="all"` the yearly lists stand in for them when they resolve.
- **Partial GraphQL data:** a resolved user block with a non-empty `errors` array renders every section whose data resolved and warns once; a section whose data is missing -- including individual repository, organization, or pinned-item nodes the token cannot see, which the API returns as null entries -- is omitted or skipped, never broken. That rule deliberately covers a list whose EVERY node the token withheld: the whole section is omitted, remainder note included, rather than rendering an empty list under a note about rows that are not there.

## Published avatar copies and the URL manifest

Under `avatar="fetch"` each distinct avatar is copied at build time and published at the site root under a stable URL-derived name (`<name>_<hash-of-the-URL>.<ext>`; the name does not change when the image bytes do). Reading the copy's URL is what WRITES that file, and it is a Resource rather than a Page, so no walk of `.Site.Pages` reaches it. Where a site also imports [`url-retirement`](../../modules/url-retirement/README.md), this module registers each copy it publishes, and those URLs appear in that module's `/url-manifest.txt` with nothing configured for them -- so a deployment check covers them, and a copy that stops being published (an organization dropping off a list, a changed avatar URL upstream) surfaces as a retired URL instead of a silent 404. `hotlink` and `none` publish nothing and register nothing, and a site that does not import `url-retirement` is unaffected: the call sits behind `templates.Exists` and costs it nothing.

## Computed Metrics

Everything beyond raw API fields is computed at build time from data already fetched, over the period the `history` parameter names:

- **Commits** are the person's own: the commits they authored (by primary author, the commit's `author.user`) inside every pull request they opened in the period, whatever its state, plus their default-branch commits in the period that none of their pull requests contains -- direct pushes, commits landed through somebody else's pull request, merge commits they made on one. A commit counts once however many of their pull requests contain it (a branch opened from another pull request's branch carries that pull request's commits), and a commit one of their pull requests contains counts with it even when it reached the default branch through somebody else's; commits other authors added to their pull requests are not theirs.
- **Pull requests opened, issues opened, reviews submitted** in the period, in any state. A pull request belongs to the period it was opened in, with all its own commits. Under `merged-prs="true"` the headline adds how many of those pull requests were merged.
- **Per-organization rollup** groups the same work by repository owner (the person's own account excluded): own commits, pull requests opened, issues opened and reviews per owner, each row led by the owner's avatar. Capped to the top `org-rollup-limit` owners by the sum of the numbers each row shows (10 by default); the pre-cap owner count is published on the list and a visible note names how many rows the cap cut. An owner with pull requests, issues or reviews in the period keeps its row whatever its commits; an owner known only through the person's commits forms a row only once its commit count is known, so after a failed or withheld work request that leaves such an owner's count incomplete the list publishes neither number. `org-rollup-owners="organizations"` drops user-owned rows before any of that counting, so the total, the cap, and the note all describe only the owners the list actually shows.
- **External footprint** counts the repositories the person contributed to in the period and does not own -- their own commits there, an issue or pull request they opened, or a review they submitted -- and the distinct organizations among their owners. A repository GitHub lists only for a commit that landed in the period from a pull request opened before it holds none of the person's commits in the period, so it counts nowhere, the same rule the rollup's rows follow. When a failed work request or a withheld entry leaves the own commit count of a repository on the commit list alone incomplete, nobody can tell whether it belongs, so the external repositories, the organizations and the contributed list are omitted together and nothing stands in for them. A repository on the issue, pull-request or review lists needs no commit count, so a card whose commit-list repositories all appear on one of those lists keeps its footprint after any failure.
- **Active days, calendar total and streaks** run over the period's contribution calendar: the last 12 months, or every contribution year under `history="all"`, where the calendar grid itself stays on the last 12 months (GitHub's calendar spans at most one year) and states its own window, while the streaks state the period on their own line. The current streak is the consecutive run ending on the period's last day (or the day before when that day has no contribution yet); the longest streak is the longest run in the period, which under `history="all"` may cross a year boundary.
- **Language shares** aggregate per-repository language byte counts over the set `language-scope` selects -- the person's own non-fork repositories by default, plus the repositories worked in during the period, each weighted by the ratio of the person's own commits there in the period to the repository's default-branch commits by anyone over the period (at most 1), under `worked-in` -- normalized to percentages. See [Language scope](#language-scope) for what each set does and does not claim. Every share renders with **exactly one decimal place**, whatever the value: a whole-number share prints `44.0%`, never `44%`, so the row is one format for anything reading it as a set. The top eight languages by byte volume are listed; a language whose share rounds below `0.05%` renders `0.0%` and KEEPS its entry rather than being dropped, because the row is a measurement and its presence is itself the signal that the language is there at all -- a site that would rather hide those can select them exactly, on `[data-pct="0.0"]`, which is only possible because the format is uniform.
- **Activity score** (`show-rank="true"`) is the [github-readme-stats](https://github.com/anuraghazra/github-readme-stats) formula, computed transparently over the headline's numbers: commits, pull requests, issues, and reviews through `1 - 2^(-x/median)`; owned stars and followers (current values) through `x/(x+median)`; weights 2/3/1/1/4/1; medians 250 (1,000 for all-time commits), 50, 25, 2, 50, 10; the weighted percentile maps to levels S through C at thresholds 1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100. The commit medians were published for GitHub's count of commits that landed and here meet the module's own commit count. It is off by default because composite scores are gameable vanity; when you enable it, the formula above is the whole story -- no black box -- and it is omitted when the commit count is. The percentile reaches `data-rank-percentile` rendered to **one decimal place** whatever the value, for the same reason the language shares are: a bare float prints its shortest form, and a percentile landing on a whole number would publish `48` where every other profile publishes `47.4`.

## Data Honesty and Limits

- **Every total is a floor, not a ceiling.** Private contributions surface only as an aggregate count (`restrictedContributionsCount`), and only when the person opted into showing private activity; concealed organization memberships never appear; private-repository detail is invisible to any third-party token at any scope. A low number never proves low output.
- **One principle for every number.** Every number on the card is the person's own created work over the stated period: pull requests opened in any state, the commits they authored inside them, their default-branch commits outside them, issues opened and reviews submitted. Each section states its period (`last 12 months` or `all time`, and the dates in `data-window-from` / `data-window-to`).
- **The calendar is GitHub's.** The calendar total, active days and streaks are GitHub's contribution calendar -- commits that landed, issues and pull requests opened, reviews -- so their day counts follow GitHub's own rules rather than the commit principle above.
- **Current facts are current.** Stars, organization memberships, years on GitHub and owned language shares are today's values, not numbers over the period; each carries `data-window="current"` and the as-of label (see [The as-of label](#the-as-of-label)).
- **The commit count rests on linked emails.** A commit counts for the person only when its author email is linked to their GitHub account; a pull request the token cannot read is not counted; and a default-branch commit is matched to the person's pull requests by its object id among the commits of their pull requests in the period, or through its first five associated pull requests (more was never observed), so a commit of a pull request opened before the period, whose commits the card never walks, is recognized by that association alone. Direct pushes are found only in repositories GitHub lists with the person's commit contributions in the period, at most 100 per period or year, and commits on a fork's default branch never appear.
- **The headline's organizations metric and the rollup's row count answer different questions.** The metric counts distinct organizations among the repositories contributed to in the period; the rollup groups the period's work by owner -- organizations and user accounts alike under the default `org-rollup-owners="all"`, organization-owned rows only under `organizations` -- and keeps the top rows its limit allows, which the list's `data-total` and its visible remainder note account for, unless a failed or withheld work request leaves the commit count of an owner known only through the person's commits incomplete, when the owner count is unknown and the list publishes neither (see [Graceful Degradation](#graceful-degradation)).
- **Language bytes belong to repositories, not to people.** GitHub publishes no per-contributor language breakdown at all, so every share here is a repository's byte count standing in for a person's. The default scope keeps that substitution defensible by counting only repositories the person owns; `language-scope="worked-in"` widens the set, relabels the section, and scales each repository by the ratio of the person's own commits there in the period to its default-branch commits by anyone, at most 1 -- a per-repository ratio, not per-language authorship. Neither scope is a true measure of authorship, and the `contributed` section and external-footprint counts deliberately answer a different question -- they count every repository contributed to, an issue-only one included, which is why those numbers and the language row can disagree.
- **GitHub's native achievement badges (Pull Shark, Galaxy Brain, and the rest) are not exposed by any GitHub API.** The module does not scrape profile HTML and does not fake badges.
- **Counts are inflatable and deflatable.** Commit generators can fabricate activity, while squash merges, unlinked commit emails, and non-default-branch work make real activity undercount. The widget presents activity evidence, not a productivity score.
- **Logins are mutable.** A renamed account frees its old login for someone else. The widget records the immutable account id in `data-user-id`; update the `user` parameter promptly after a rename.
- **The output is a build-time snapshot** of public data the person already publishes on their GitHub profile; it refreshes when the site rebuilds.

## Localization

All UI strings resolve through i18n keys shipped in the module's `i18n/` directory (English and Russian included). Every lookup falls back to the English string, so a site language without translations still renders correctly. Override any key in the consuming site's own `i18n/<lang>.toml`.

Sentence-shaped plural-table keys receive a map with two entries: `count` selects the `one`/`few`/`many`/`other` form per the language's CLDR rules, and `formatted` carries the same number already grouped for the locale. **Interpolate `{{ .formatted }}`, never `{{ .count }}`**, in both the shipped tables and any site override. The bare unit-word tables are the exception: `github_profile_calendar_unit`, the seven `github_profile_metric_*` keys and the four `github_profile_org_stat_*` keys receive the count alone (it only selects the plural form), contain no interpolation, and render next to a number the template formats separately. That count is the number as the card prints it: beside a compact number such as `2.2k` the table receives `2200`, the value the reader sees, never the raw `2233`, because in a language whose plural rules read the last digits (Russian among them) the two select different forms; the day-ladder tables (`github_profile_days_ago`, `_months_ago`, `_years_ago`) are different again: their count is never compacted, so they receive it raw and interpolate it as `{{ .Count }}`. Hugo's translation templates have no function map -- a table cannot call `lang.FormatNumber` itself (the lookup fails and silently falls back to the module default) -- so the module preformats the number and passes it in.

| Key | English value | Used for |
| --- | --- | --- |
| `github_profile_attribution_suffix` | `on GitHub` | Source line suffix after the `@login` element |
| `github_profile_hireable` | `Open to opportunities` | Identity hireable badge |
| `github_profile_metric_commits` / `_prs` / `_merged_prs` / `_reviews` | `commits` / `pull requests opened` / `merged` / `pull request reviews given` (plural forms) | Metric unit words (the number renders separately, compact-formatted) |
| `github_profile_metric_external_repos` / `_external_orgs` / `_active_days` | `external repositories` / `organizations` / `active days` (plural forms) | Metric unit words |
| `github_profile_window_year` / `_all` | `last 12 months` / `all time` | Every section's window statement and the Markdown sentence |
| `github_profile_window_sep` | `": "` (colon plus space) | Text-layer separator between the window statement and the first metric |
| `github_profile_as_of` | `as of` | Prefix of the as-of label on current facts |
| `github_profile_today` / `_yesterday` / `_days_ago` / `_months_ago` / `_years_ago` | `today` / `yesterday` / `{{ .Count }} days ago` / `{{ .Count }} months ago` / `{{ .Count }} years ago` (plural forms) | The as-of label under `as-of="relative"` |
| `github_profile_sep` | `", "` (comma plus space) | Text-layer separator between headline metric groups and between org-rollup stats |
| `github_profile_note_sep` | `" — "` (spaced em dash) | Text-layer separator before the private-floor note |
| `github_profile_org_stat_commits` / `_prs` / `_issues` / `_reviews` | `commits` / `pull requests opened` / `issues opened` / `reviews` (plural forms) | Unit words on the org-rollup stats (the number renders separately, compact-formatted) |
| `github_profile_member_years` | `{{ .formatted }} years on GitHub` (plural forms) | Identity tenure line |
| `github_profile_calendar_label` | `{{ .formatted }} contributions` (plural forms) | Calendar `aria-label` |
| `github_profile_calendar_unit` | `contributions` (plural forms) | Unit word in the visible calendar summary (the number renders separately, locale-formatted) |
| `github_profile_calendar_less` / `_more` | `Less` / `More` | Calendar legend labels |
| `github_profile_restricted_note` | `plus {{ .formatted }} private contributions` (plural forms) | Private-floor note |
| `github_profile_more` | `and {{ .formatted }} more` (plural forms) | Visible remainder under a truncated list; deliberately unitless, because the list above it names the unit |
| `github_profile_streak_current` / `_longest` / `_days` | `current streak` / `longest streak` / `{{ .formatted }} days` (plural forms) | Streak labels |
| `github_profile_languages_label` / `_org_rollup_label` / `_contributed_label` / `_orgs_label` / `_pinned_label` / `_socials_label` | `Languages by code volume` / `Contributions by organization` / `Contributes to` / `Organizations` / `Pinned repositories` / `Elsewhere` | Section `aria-label`s |
| `github_profile_languages_worked_in_label` | `Languages in repositories worked in` | Replaces `_languages_label` under `language-scope="worked-in"`; an override must keep saying that the unit is the repository rather than the person's code |
| `github_profile_rank_label` | `activity score` | Activity score label |

## Styling

The module outputs unstyled semantic HTML. All visual presentation is the consuming site's responsibility.

### CSS hooks

Every element uses BEM naming under the `github-profile` block:

- **Block:** `github-profile` (root `<article>` element)
- **Modifiers:** `github-profile--compact`, `github-profile--card`, `github-profile--full`, `github-profile--degraded`
- **Section wrappers:** `github-profile__section` plus `github-profile__section--<token>` per section, and `github-profile__section-title` for the list sections' visible heading
- **Elements:** `github-profile__metric`, `github-profile__metric-value`, `github-profile__metric-label`, `github-profile__floor-note`, `github-profile__rank`, `github-profile__calendar`, `github-profile__calendar-summary`, `github-profile__calendar-total`, `github-profile__calendar-total-value`, `github-profile__calendar-total-unit`, `github-profile__calendar-grid-window`, `github-profile__calendar-week`, `github-profile__calendar-day` (plus `--legend`), `github-profile__calendar-legend`, `github-profile__calendar-legend-label`, `github-profile__streaks`, `github-profile__streaks-window`, `github-profile__streak`, `github-profile__languages`, `github-profile__lang`, `github-profile__lang-label`, `github-profile__lang-pct`, `github-profile__org-rollup`, `github-profile__org-roll`, `github-profile__org-roll-name`, `github-profile__org-roll-stat`, `github-profile__org-roll-stat-unit`, `github-profile__sep` (plus `--note`, `--window`), `github-profile__window`, `github-profile__as-of`, `github-profile__time`, `github-profile__contributed`, `github-profile__repo`, `github-profile__repo-name`, `github-profile__repo-stat`, `github-profile__repo-lang`, `github-profile__repo-description`, `github-profile__orgs`, `github-profile__org`, `github-profile__org-name`, `github-profile__org-avatar` (plus `--placeholder`), `github-profile__org-roll-avatar` (plus `--placeholder`), `github-profile__more`, `github-profile__pinned`, `github-profile__pinned-item`, `github-profile__socials`, `github-profile__social-item`, `github-profile__avatar` (plus `--placeholder`), `github-profile__identity-body`, `github-profile__name`, `github-profile__login`, `github-profile__badge`, `github-profile__bio`, `github-profile__status`, `github-profile__meta-item`, `github-profile__attribution`, `github-profile__attribution-icon`, `github-profile__attribution-login`, `github-profile__attribution-suffix`, `github-profile__degraded-chip`, `github-profile__icon`

Every section that shows numbers over the period states its window through one element, `github-profile__window`, carrying `data-window` (`year` or `all`), `data-window-from` and `data-window-to`: a `<span>` opening the headline strip and the reviews metric (followed by a `github-profile__sep--window` separator carrying `": "`) and inside the calendar summary, and a `<p>` after the title of the rollup, the contributed list and the worked-in language row. Under `history="all"` a second one, a `<p>` with the extra class `github-profile__calendar-grid-window`, precedes the calendar grid, because the grid stays on the last 12 months. The streaks (`show-streak="true"`) render as one `<p class="github-profile__streaks">` after the legend: the current and the longest streak, then a `<span>` statement with the extra class `github-profile__streaks-window` stating the period they cover, every year under `history="all"`. The statement is announced text and never sits inside a unit-word element, so a site that clip-hides unit words keeps it. The calendar summary renders the total, the pluralized unit word, and the window statement as separate child elements with no separator baked in, so the site composes them (for example, a `·` via a `::before` on the summary's `github-profile__window`) or hides any of them. Its value and unit carry their own classes rather than the headline strip's `github-profile__metric-value` and `github-profile__metric-label`, because headline numbers are abbreviated (`1.5k`) while the calendar total is written in full with locale grouping (`6,759`) -- one site rule should not have to style both formats. Hiding the summary is safe for assistive technology: the grid keeps a self-sufficient accessible name carrying its own formatted total. The grid's window starts on whatever weekday its first day falls on, so its first and last week are short: a site that lays each week out as a seven-row column places a cell by its `data-weekday` rather than by its position in the week. The legend cells reuse `github-profile__calendar-day` with the same custom-property indirection as the grid, so the site's palette applies to them automatically; the `--legend` modifier and `aria-hidden` container distinguish them from data cells. That inheritance covers color only, not size: both the grid cells and the legend swatches are `<span>` elements with no module-supplied box, and a grid cell gets its dimensions from whatever layout the site gives the week column, which the legend row does not share. Give the legend swatches their own box (for example `display: inline-block` plus the cell size) when styling them.

The headline strip and the org-rollup stats separate their groups in the text layer, not only visually: a `github-profile__sep` element carrying a real comma plus space renders between metric groups and between org-rollup stats, a `github-profile__sep--note` element carrying a real spaced em dash renders before the private-floor note, and every org-rollup stat carries its unit word as real text in `github-profile__org-roll-stat-unit`. Without them, an HTML-to-text extractor reads the strip as one glued run (`...63 active daysplus 7,934 private contributions...`) and the org stats as bare numbers (`langchain-ai 1 1 10`), and the unit words fix a WCAG 1.3.1 gap because the stat icons are `aria-hidden`. A site that draws its own dividers (flex gap plus `::before` rules) clip-hides the separator elements -- hide them with the visually-hidden clip pattern, never `display: none`, so the text layer keeps its boundaries; the unit words can be clip-hidden the same way when the visual design wants icon-only stats.

Each list section (`org-rollup`, `languages`, `contributed`, `orgs`, `pinned`, `socials`) opens with a `github-profile__section-title` paragraph carrying the section's localized label and a `data-section` token, so a site styles real text instead of fabricating a heading from the list's `aria-label` with `attr()`. It is a neutral `<p>`, not a heading element, because the module cannot know the host page's outline level. It is `aria-hidden` because it restates verbatim the accessible name the adjacent list already carries; that is the module's rule for pure restatements (this title, the calendar legend), while text adding information its neighbor does not convey stays announced (the calendar summary). Hide it with CSS if the site supplies its own heading. A truncated rollup (while its owner count is known), contributed, or membership list closes symmetrically with a `github-profile__more` paragraph carrying the visible localized remainder (`and N more`), its `data-section` token, and the machine-readable count in `data-raw`; it stays announced, because unlike the title it adds information the list does not carry.

Each rollup row and membership entry leads with the organization's avatar inside the name anchor: an `<img>` (`github-profile__org-roll-avatar` / `github-profile__org-avatar`, intrinsic 64x64, `loading="lazy" decoding="async"`, empty `alt` because the adjacent text carries the name) when the data names one, or the generic organization glyph inside a `--placeholder` span of the same class when it does not. Under `avatar="none"` the membership entry keeps the bare glyph and the rollup row keeps the bare name. The avatars are sized by the consuming site's CSS like everything else; the intrinsic attributes only reserve layout space. In the identity section, `github-profile__identity-body` wraps every non-avatar field, so an avatar-beside-text layout is a single flex rule. In the attribution line, the icon, the `@login`, and the localized suffix are separate elements inside one anchor, so a site can split them across the line (for example, `display: flex; justify-content: space-between` on the anchor) or hide the suffix for a bare handle.

### CSS custom properties

The calendar day cells and language items carry only custom-property indirections and measured values -- never color choices:

- `--github-profile-day-level` on each `github-profile__calendar-day` points at a site-defined `--github-profile-level-0` through `--github-profile-level-4` token, mapped from GitHub's quartile enum.
- `--github-profile-lang-share` on each `github-profile__lang` carries the measured percentage (e.g., `42.1%`) for bar-width styling. It is the same one-decimal string the item prints and the same one `data-pct` carries, formatted once where the share is derived, so the three can never disagree. It is deliberately locale-independent -- `lang.FormatPercent` would render a comma decimal separator in most locales, which is invalid in a CSS value and unparseable in a data attribute.

Example site-side calendar palette:

```css
.github-profile {
  --github-profile-level-0: #ebedf0;
  --github-profile-level-1: #9be9a8;
  --github-profile-level-2: #40c463;
  --github-profile-level-3: #30a14e;
  --github-profile-level-4: #216e39;
}

.github-profile__calendar-day {
  background-color: var(--github-profile-day-level, var(--github-profile-level-0));
}
```

Sites preferring attribute selectors can style `[data-level="FOURTH_QUARTILE"]` directly and ignore the custom properties.

### Data attributes

| Attribute | Element | Value |
| --- | --- | --- |
| `data-user` | root | GitHub login |
| `data-user-id` | root | Immutable numeric account id (rename-safe identification) |
| `data-variant` | root | `compact`, `card`, `full` |
| `data-sections` | root | Comma-separated active section tokens |
| `data-api-ok` | root | `true` or `false` |
| `data-history` | root | The period the numbers cover: `year` or `all` (`year` when `history="all"` fell back) |
| `data-state` | root (degraded only) | Degradation reason (`no-token`, `not-found`, `primary-rate-limit`, ...) |
| `data-metric`, `data-raw` | metrics | Metric token (`commits`, `prs`, `prs-merged`, `external-repos`, `external-orgs`, `active-days`, `reviews`, `restricted-count`) and unformatted integer |
| `data-total` | calendar, rollup, contributed and orgs lists | The grid's own 12-month total on the calendar / the list's true total before any cut (the rollup's pre-cap owner count, absent while a failed or withheld work request leaves the commit count of an owner known only through the person's commits incomplete; the distinct repositories contributed to in the period; the membership `totalCount`) |
| `data-window`, `data-window-from`, `data-window-to` | `github-profile__window` | The period a section's numbers cover: `year` or `all`, and its first and last day (`YYYY-MM-DD`) |
| `data-window` | tenure item, orgs and pinned lists, owned language list, contributed star stats | `current`: the fact is today's value, not a number over the period |
| `datetime` | `github-profile__time` inside `github-profile__as-of` | The build day (`YYYY-MM-DD`) |
| `data-raw` | calendar summary total | Unformatted integer total (the visible text is locale-formatted) |
| `data-raw` | remainder notes | How many entries the list did not render |
| `data-current-streak`, `data-longest-streak` | streaks line (opt-in) | Streak day counts over the card's period (every contribution year under `history="all"`), on the line whose `github-profile__streaks-window` statement states that period; the 12-month grid carries none |
| `data-date`, `data-weekday`, `data-count`, `data-level` | calendar days | ISO date, weekday (0-6, Sunday 0), raw count, quartile enum (`NONE` ... `FOURTH_QUARTILE`) |
| `data-level` | calendar legend cells | Quartile enum, one cell per level |
| `data-legend` | calendar legend labels | `less`, `more` |
| `data-section` | list-section titles, remainder notes | Section token: any of `org-rollup`, `languages`, `contributed`, `orgs`, `pinned`, `socials` on a title; only `org-rollup`, `contributed`, or `orgs` on a remainder note, because the other lists never truncate |
| `data-owners` | rollup list | Which owner types the rollup keeps: `all` or `organizations` (the `org-rollup-owners` parameter, echoed so the claim always matches the rows) |
| `data-language-scope` | language list | Which repositories the shares measure: `owned` or `worked-in` (see [Language scope](#language-scope)) |
| `data-language-attribution` | language list | How repository bytes are attributed to the person: `repository` (whole byte counts) or `authorship-weighted` (worked-in repositories scaled by the ratio of the person's own commits there in the period to their default-branch commits by anyone, at most 1) |
| `data-lang`, `data-pct` | language items | Language name and share; `data-pct` is the printed percentage without the sign, always one decimal place (`44.0`, `0.7`, `0.0`) |
| `data-org`, `data-owner-type`, `data-commits`, `data-issues`, `data-prs`, `data-reviews`, `data-total` | rollup items | Owner login, `Organization`/`User`, per-type and total counts; `data-commits` and `data-total` are present only when the owner's commit count is available |
| `data-repo`, `data-stars`, `data-lang` | contributed/pinned items | Repository identification and stats |
| `data-owner-type` | contributed items only | Owner type (`Organization`/`User`) |
| `data-avatar` | org and rollup items | Organization avatar URL, the CDN original -- under `avatar="fetch"` the rendered img's `src` names the build-time copy instead, so the two are deliberately distinct |
| `data-provider` | social items | Provider enum (`LINKEDIN`, `TWITTER`, ...) |
| `data-rank-level`, `data-rank-percentile` | rank (opt-in) | Score level and percentile; the percentile always carries one decimal place (`48.0`, `47.4`), so it is one format across every profile a consumer reads |
| `data-meta` | identity meta items | `company`, `location`, `website`, `tenure`, `pronouns`, `status` |
| `data-badge` | identity badge | `hireable` |
| `data-streak` | streak spans | `current`, `longest` |

### Icons

All icons are inline SVGs (GitHub Octicons, MIT license) using `fill="currentColor"` (inherits text color), `aria-hidden="true"`, `focusable="false"`, and `width="1em" height="1em"` (scales with font size). No external icon fonts are required.

## Markdown output variant

The module ships `layouts/_shortcodes/github-profile.markdown.md` alongside the HTML shortcode. Hugo's output-format-aware shortcode template lookup selects it automatically whenever a page renders in a markdown output format -- for example when a markdown-format page template calls `.RenderShortcodes` -- so Markdown surfaces receive a compact one-line citation instead of the widget HTML.

The rendering is pure Markdown with no HTML tags, BEM classes, or SVG: a profile link in the form `[github.com/octocat](https://github.com/octocat)`, followed -- only when the GraphQL fetch succeeded -- by the period and the headline metric sentence built from the same derive data, i18n labels, and separators as the HTML metric strip, for example `[github.com/octocat](https://github.com/octocat) (last 12 months): 1.9k commits, 615 pull requests opened, 22 external repositories, 11 organizations, 263 active days — plus 7,880 private contributions`. A number whose request failed is omitted, as in the strip. When the snapshot fetch failed or was rate-limited, the line degrades to the bare profile link, which derives from the `user` parameter alone.

The sentence always shows the commit count, so the variant sends the paged work requests; it builds the same request bodies as an HTML render of the same call, so the two share cached responses, and Hugo prints a repeated warning once. The variant reads `org-rollup-owners` as the HTML template does, because a failed work request's warning names the rollup's owner count from the owners that parameter keeps, and both renders must print the same line. The `variant`, `sections`, `avatar`, `attribution`, `class`, `language-scope`, `as-of`, `org-rollup-limit`, and `contributed-limit` parameters shape only the HTML widget and are accepted but ignored here -- this variant renders no language row, no rollup, no contributed list and no current fact; parameter validation lives in the HTML entry template, which renders the same page in the HTML output format and stops the build with `errorf` on a missing or malformed `user`.

## Validation

The module cannot build standalone -- Hugo builds require a consuming site -- so [`test/`](test/) ships a fixture site plus Node build-output assertions. The fixture answers every GitHub request offline: it shadows `github-profile/fetch-once.html`, the module's single network attempt, with canned responses per request, so `fetch.html` and its request partials -- the window, the page chains, the retries and every warning -- the derive partials, `render.html` and every section partial run for real with no network access and only a placeholder `HUGO_GITHUB_TOKEN`.

It is the only suite in this repository that builds with `--minify`, and that is the point of it. The strip's separators carry their punctuation and spacing as real text inside dedicated elements so an HTML-to-text extractor reads the metrics as sentences rather than as one glued run -- and a whitespace defect in that text layer is **invisible in an unminified build**, because Hugo's minifier is what relocates and deletes the spacing. The suite therefore builds the same fixture plainly and with `--minify` and asserts the published bytes of both, beside a plain build under a site time zone east of UTC (where a date parsed in the site's zone would start on the previous UTC day), an origin-backed build for the fetched avatar and a failure build whose pages make requests fail. Run it with Node.js 22+:

```bash
bash shortcodes/github-profile/test/run-tests.sh   # or run-tests.cmd on Windows
```

## Module Structure

```text
shortcodes/github-profile/
  go.mod
  hugo.toml
  i18n/
    en.toml                           # English UI strings (the fallback defaults)
    ru.toml                           # Russian UI strings
  layouts/
    _shortcodes/
      github-profile.html           # Main shortcode (parameter validation + dispatch)
      github-profile.markdown.md    # Markdown output variant: profile link + metric sentence
    _partials/
      github-profile/
        build-query.html            # GraphQL request bodies: snapshot, yearly totals and lists, pull-request pages and commit pages, history, worked-in repositories
        build-day.html              # The one UTC build day of the whole build
        lib/build-day-value.html    # Store-backed half of build-day.html (call build-day.html, never this)
        window.html                 # The 12-month window as a pure function of the build day
        fetch.html                  # Request orchestration, degradation and warnings; the fetch contract
        fetch-years.html            # Yearly totals and lists under history="all", four years per request
        year-chunks.html            # Validated contribution years in groups of four
        fetch-pull-requests.html    # Pull requests opened in the period, with the person's own commits
        pull-request-page.html      # One pull-request page: request, decode, warning
        fetch-history.html          # Default-branch commits outside the person's pull requests
        history-request.html        # One history request of up to ten repositories: request, decode, warnings
        fetch-languages.html        # Worked-in repositories' languages and period denominators
        own-commits.html            # Object ids of the commits of a list authored by the person
        commit-counts.html          # Distinct own commits per repository, their sum, the merged count
        batches.html                # Splits a list into requests of at most N entries
        graphql-request.html        # One request through the retry loop plus its envelope; refetches a cached refusal whose reset has passed
        fetch-retry.html            # The one retry loop every API request runs through
        graphql-envelope.html       # GraphQL {data, errors} envelope reading and error classification
        fetch-once.html             # Single-attempt fetch (normalized result dict)
        classify-error.html         # HTTP error -> (errorClass, waitHintSeconds, errorMessage)
        derive.html                 # Normalized data dict: parameters, identity, memberships, pinned, socials
        derive-period.html          # The period, its totals and its by-repository lists
        derive-calendar.html        # Calendar grid, the period's total, active days, streaks
        derive-commits.html         # Own commits, merged count, per-owner counts and availability
        derive-languages.html       # Language byte shares, owned stars
        derive-rollup.html          # Per-organization rollup
        derive-repos.html           # External repositories and organizations, contributed list
        commit-only-repos.html      # External repositories the footprint holds through commits alone
        rollup-owners.html          # Owners the period's rollup keeps under org-rollup-owners, and those known through commits alone
        work-omission.html          # What an incomplete commit count omits, for the card and the work-request warnings alike
        derive-rank.html            # Optional activity score
        window-statement.html       # The one element stating a section's period
        as-of.html                  # The "as of <build date>" label on current facts
        time-label.html             # Label of a date under the as-of display mode
        relative-time.html          # Calendar-day relative phrase counted from the build day
        render.html                 # Root element + section dispatch + degraded chip
        avatar.html                 # Shared avatar rendering: img or placeholder, fetch/hotlink; tells url-retirement about a fetched copy
        avatar-warn.html            # One deduplicated warning per failed avatar fetch
        more-note.html              # Visible remainder under a truncated list
        section-title.html          # Visible localized heading for the list sections
        section-identity.html       # Identity strip (avatar, name, meta)
        section-headline.html       # Metric strip
        section-calendar.html       # Contribution calendar
        section-org-rollup.html     # Per-organization rollup
        section-languages.html      # Language shares
        section-reviews.html        # Reviews given
        section-contributed.html    # Externally contributed repositories
        section-orgs.html           # Public organization memberships
        section-pinned.html         # Pinned repositories
        section-socials.html        # Verified social accounts
        to-int.html                 # Guarded integer cast for remote-derived values
        compact-number.html         # Number formatting (1500 -> "1.5k")
        compact-count.html          # A compact number with the unit word for the number it prints
        icon.html                   # Centralized SVG icon rendering
  test/                             # Validation suite: five builds of one offline fixture. See test/README.md.
```
