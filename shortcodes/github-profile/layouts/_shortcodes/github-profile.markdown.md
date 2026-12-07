{{/*
  Compact Markdown variant of the github-profile shortcode. Hugo's output-
  format-aware shortcode lookup selects this template instead of
  github-profile.html whenever a page renders in a markdown output format --
  for example when a markdown-format page template calls .RenderShortcodes --
  so Markdown surfaces receive a one-line metric citation instead of the
  widget HTML.

  Emits pure Markdown (no HTML tags, no BEM classes, no SVG): a profile link
  as [github.com/login](https://github.com/login), enriched -- only when the
  GraphQL fetch succeeded -- with the period the numbers cover and the
  headline metric sentence, in the same shape and the same i18n vocabulary as
  the HTML metric strip: "(last 12 months): 31 commits, 9 pull requests
  opened, 5 merged, 8 external repositories, 5 organizations, 63 active days
  — plus 7,934 private contributions". A number whose request failed is
  omitted, as in the strip. The baseline link derives from the user parameter
  alone, so it renders even when the API fetch failed or was rate-limited
  (the module's graceful-degradation contract). The data comes through the
  same fetch/derive partials as the HTML entry template, and the sentence
  always shows the commit count, so this variant sends the paged work
  requests; with the same window and bodies as the HTML render of the same
  call, it shares their cached responses, and Hugo prints a repeated warning
  once.

  Parameters: identical to github-profile.html. user, history, merged-prs,
  show-streak, show-rank, and name feed the shared fetch/derive layer, and
  org-rollup-owners reaches the fetch layer too, because a failed work
  request's warning names the rollup's owner count from the owners it keeps
  through the person's commits alone, and both renders must print the same
  line; variant, sections, avatar, attribution, class, language-scope, as-of,
  org-rollup-limit, and contributed-limit shape only the HTML widget and are
  accepted here for call-site compatibility and ignored -- this variant
  renders no language row, no rollup, no contributed list and no current
  fact. Parameter
  validation (missing or malformed user, invalid enums) lives in the HTML
  entry template, which renders the same page in the HTML output format and
  already stops the build with errorf; this template does not duplicate those
  checks and renders nothing when the user parameter is absent or malformed,
  and it normalizes an invalid history or org-rollup-owners to the default so
  no malformed API request or warning is issued while the HTML side is
  failing the build.

  Usage (identical calls; the output format picks the template):
    github-profile user="alex-feel"
    -> [github.com/alex-feel](https://github.com/alex-feel) (last 12 months): 1.9k commits, ...
*/}}

{{- $user := .Get "user" | default "" -}}
{{- $history := .Get "history" | default "year" -}}
{{- if not (in (slice "year" "all") $history) -}}
  {{- $history = "year" -}}
{{- end -}}
{{- $showStreak := eq (lower (printf "%v" (.Get "show-streak" | default false))) "true" -}}
{{- $showRank := eq (lower (printf "%v" (.Get "show-rank" | default false))) "true" -}}
{{- $mergedPrs := eq (lower (printf "%v" (.Get "merged-prs" | default false))) "true" -}}
{{- $name := .Get "name" | default "" -}}
{{/* Resolved exactly as the HTML entry template resolves it, so a failed work
     request's warning names the rollup's owner count from the same owners in
     both renders and Hugo prints it once. */}}
{{- $orgRollupOwners := .Get "org-rollup-owners" | default "all" -}}
{{- if not (in (slice "all" "organizations") $orgRollupOwners) -}}
  {{- $orgRollupOwners = "all" -}}
{{- end -}}

{{- $out := "" -}}
{{- if findRE `^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$` $user -}}
  {{- $raw := partial "github-profile/fetch.html" (dict
    "user" $user
    "history" $history
    "needsWork" true
    "orgRollupOwners" $orgRollupOwners
    "position" .Position
  ) -}}
  {{- $d := partial "github-profile/derive.html" (dict
    "raw" $raw
    "requestedLogin" $user
    "history" $history
    "showStreak" $showStreak
    "showRank" $showRank
    "nameOverride" $name
  ) -}}

  {{/* Baseline citation: the profile link derives from the validated login
       alone (alphanumerics and inner hyphens, so no Markdown escaping is
       needed). */}}
  {{- $out = printf "[github.com/%s](%s)" $d.login $d.identity.profileUrl -}}

  {{/* Metric-sentence enrichment, only when the API fetch succeeded: the
       same window, groups, conditions, i18n labels, and separators as the
       HTML headline strip, as plain text. */}}
  {{- if $d.apiOk -}}
    {{- $window := T "github_profile_window_year" | default "last 12 months" -}}
    {{- if eq $d.historyEffective "all" -}}
      {{- $window = T "github_profile_window_all" | default "all time" -}}
    {{- end -}}
    {{- $parts := slice -}}
    {{- if $d.commits.available -}}
      {{- $commits := partial "github-profile/compact-count.html" (dict "count" $d.commits.value "key" "github_profile_metric_commits" "one" "commit" "other" "commits") -}}
      {{- $parts = $parts | append (printf "%s %s" $commits.value $commits.unit) -}}
    {{- end -}}
    {{- $prs := partial "github-profile/compact-count.html" (dict "count" $d.totals.prs "key" "github_profile_metric_prs" "one" "pull request opened" "other" "pull requests opened") -}}
    {{- $parts = $parts | append (printf "%s %s" $prs.value $prs.unit) -}}
    {{- if and $mergedPrs $d.commits.mergedAvailable -}}
      {{- $merged := partial "github-profile/compact-count.html" (dict "count" $d.commits.merged "key" "github_profile_metric_merged_prs" "one" "merged" "other" "merged") -}}
      {{- $parts = $parts | append (printf "%s %s" $merged.value $merged.unit) -}}
    {{- end -}}
    {{- if and $d.footprintAvailable (gt $d.externalRepos 0) -}}
      {{- $repos := partial "github-profile/compact-count.html" (dict "count" $d.externalRepos "key" "github_profile_metric_external_repos" "one" "external repository" "other" "external repositories") -}}
      {{- $parts = $parts | append (printf "%s %s" $repos.value $repos.unit) -}}
    {{- end -}}
    {{- if and $d.footprintAvailable (gt $d.externalOrgs 0) -}}
      {{- $orgs := partial "github-profile/compact-count.html" (dict "count" $d.externalOrgs "key" "github_profile_metric_external_orgs" "one" "organization" "other" "organizations") -}}
      {{- $parts = $parts | append (printf "%s %s" $orgs.value $orgs.unit) -}}
    {{- end -}}
    {{- $parts = $parts | append (printf "%d %s" $d.activeDays (T "github_profile_metric_active_days" $d.activeDays | default (cond (eq $d.activeDays 1) "active day" "active days"))) -}}
    {{- with $d.rankLevel -}}
      {{- $parts = $parts | append (printf "%s %s" . (T "github_profile_rank_label" | default "activity score")) -}}
    {{- end -}}
    {{- $sentence := delimit $parts (T "github_profile_sep" | default ", ") -}}
    {{- if gt $d.totals.restricted 0 -}}
      {{- $restrictedFormatted := lang.FormatNumber 0 $d.totals.restricted -}}
      {{- $note := T "github_profile_restricted_note" (dict "count" $d.totals.restricted "formatted" $restrictedFormatted) | default (printf "plus %s private contributions" $restrictedFormatted) -}}
      {{- $sentence = printf "%s%s%s" $sentence (T "github_profile_note_sep" | default " — ") $note -}}
    {{- end -}}
    {{- $out = printf "%s (%s)%s%s" $out $window (T "github_profile_window_sep" | default ": ") $sentence -}}
  {{- end -}}
{{- end -}}
{{- $out | safeHTML -}}
