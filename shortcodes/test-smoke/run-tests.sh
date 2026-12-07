#!/usr/bin/env bash
# Builds the shortcode smoke fixture TWICE with hugo (BUILDS, not a server: no
# port binding, and a finite build exits by itself) and runs the Node
# build-output assertion suite against both trees. The live build fetches from
# the real APIs; the canned build layers fixture/canned.toml, which mounts a
# seam over the time-bearing modules' single network attempt and swaps in
# canned/content/, so its shortcode calls are answered offline from canned
# records.
#
# The five modules this covers ship no suite of their own. Before this existed
# nothing in the repository rendered their templates except a fixture belonging
# to another module, and nothing asserted a byte of their output.
#
# THE WARN GATE IS DELIBERATELY ABSENT, unlike every other runner here. All
# five modules fetch remote data at build time and degrade by warning, which is
# their documented contract, so failing on WARN would fail the live build on
# any runner without network -- an assertion about the environment, not the
# code. ERROR and deprecation are still hard failures in both builds, the suite
# asserts the one warning the live build must carry (an icon URL under the
# reserved .invalid TLD, which no runner can resolve), and it asserts that the
# canned build, which fetches nothing, carries none.
#
# Follows the repository's hugo process lifecycle rule with a pre-launch
# process check.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FIXTURE_DIR="$HERE/fixture"
LOG_FILE="$HERE/hugo-build.log"
LOG_FILE_CANNED="$HERE/hugo-build-canned.log"
CACHE_DIR="$HERE/.hugo-cache"

# The logs are retained after a successful run so the documented re-run recipe
# can read them; they are gitignored at the repo root. Only an interrupt
# discards them.
trap 'rm -f "$LOG_FILE" "$LOG_FILE_CANNED"' INT TERM

# `pgrep -x` matches the process NAME, the semantic twin of the tasklist
# IMAGENAME filter below. `-f` would match the whole command line, and this
# checkout is named hugo-artifacts, so a runner invoked by absolute path
# matches ITSELF and aborts.
if command -v pgrep >/dev/null 2>&1; then
  if pgrep -x hugo >/dev/null 2>&1; then
    echo "A hugo process is already running; stop it first (pkill hugo)." >&2
    exit 1
  fi
elif command -v tasklist >/dev/null 2>&1; then
  if tasklist //FI "IMAGENAME eq hugo.exe" 2>/dev/null | grep -qi "hugo.exe"; then
    echo "A hugo process is already running; stop it first: taskkill /F /IM hugo.exe" >&2
    exit 1
  fi
fi

# Fails the run on a build's deprecation or ERROR line.
gate_log() {
  local log="$1" label="$2"
  if grep -qi "deprecat" "$log"; then
    echo "Hugo reported deprecations (${label}):" >&2
    grep -i "deprecat" "$log" >&2
    exit 1
  fi
  if grep -q "ERROR" "$log"; then
    echo "Hugo reported errors (${label}):" >&2
    grep "ERROR" "$log" >&2
    exit 1
  fi
}

# A PRIVATE cache directory, emptied first, and --ignoreCache on top of it.
# Hugo caches remote responses, so a cache populated by any earlier build --
# this fixture's or another site's on the same machine -- would let a fetch
# "succeed" with no network at all and silently produce enriched markup. The
# suite tolerates either shape, but a run whose outcome depends on what a
# previous run left behind is not a run that means anything.
rm -rf "$FIXTURE_DIR/public" "$CACHE_DIR"
(cd "$FIXTURE_DIR" && hugo --logLevel info --cleanDestinationDir \
  --cacheDir "$CACHE_DIR" --ignoreCache --destination public) > "$LOG_FILE" 2>&1 || {
  echo "hugo build failed (shortcode smoke):" >&2
  cat "$LOG_FILE" >&2
  exit 1
}
gate_log "$LOG_FILE" "shortcode smoke"

# The canned build, into a directory of the live build's destination, so it
# runs second. github-repo and hf-space warn once per build when their API
# token is missing, and this build must stay silent, so it gets placeholders:
# the seam sends nothing, and a real token -- CI exports the workflow's own to
# every suite -- never reaches it.
(cd "$FIXTURE_DIR" && HUGO_GITHUB_TOKEN=offline-fixture-token HUGO_HF_TOKEN=offline-fixture-token \
  hugo --logLevel info --cleanDestinationDir --config hugo.toml,canned.toml \
  --cacheDir "$CACHE_DIR" --ignoreCache --destination public/canned) > "$LOG_FILE_CANNED" 2>&1 || {
  echo "hugo build failed (shortcode smoke, canned):" >&2
  cat "$LOG_FILE_CANNED" >&2
  exit 1
}
gate_log "$LOG_FILE_CANNED" "shortcode smoke, canned"

export FIXTURE_PUBLIC="$FIXTURE_DIR/public"
export FIXTURE_PUBLIC_CANNED="$FIXTURE_DIR/public/canned"
export HUGO_BUILD_LOG="$LOG_FILE"
export HUGO_BUILD_LOG_CANNED="$LOG_FILE_CANNED"

cd "$HERE"
npm test "$@"
