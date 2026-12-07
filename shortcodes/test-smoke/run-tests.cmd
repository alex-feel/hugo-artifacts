@echo off
rem Builds the shortcode smoke fixture TWICE with hugo (BUILDS, not a server:
rem no port binding, and a finite build exits by itself) and runs the Node
rem build-output assertion suite against both trees. The live build fetches
rem from the real APIs; the canned build layers fixture\canned.toml, which
rem mounts a seam over the time-bearing modules' single network attempt and
rem swaps in canned\content\, so its shortcode calls are answered offline from
rem canned records. Windows mirror of run-tests.sh.
rem
rem The five modules this covers ship no suite of their own. Before this
rem existed nothing in the repository rendered their templates except a
rem fixture belonging to another module, and nothing asserted a byte of their
rem output.
rem
rem THE WARN GATE IS DELIBERATELY ABSENT, unlike every other runner here. All
rem five modules fetch remote data at build time and degrade by warning, which
rem is their documented contract, so failing on WARN would fail the live build
rem on any runner without network. ERROR and deprecation remain hard failures
rem in both builds, and the suite asserts that the canned build, which fetches
rem nothing, carries no warning.
setlocal

rem findstr, not find: a caller inheriting Git Bash's PATH resolves find to
rem GNU find (usr\bin precedes System32), which rejects /I and exits 1 -- a
rem find-based check silently passes over a live hugo, and the builds then run
rem beside the process the check exists to keep them clear of.
tasklist /FI "IMAGENAME eq hugo.exe" | findstr /I "hugo.exe" >nul
if not errorlevel 1 (
  echo A hugo process is already running; stop it first: taskkill /F /IM hugo.exe
  exit /b 1
)

set LOG_FILE=%~dp0hugo-build.log
set LOG_FILE_CANNED=%~dp0hugo-build-canned.log
set CACHE_DIR=%~dp0.hugo-cache

rem A PRIVATE cache directory, emptied first, and --ignoreCache on top of it.
rem Hugo caches remote responses, so a cache populated by an earlier build
rem would let a fetch "succeed" with no network and silently produce enriched
rem markup. The suite tolerates either shape, but a run whose outcome depends
rem on what a previous run left behind is not a run that means anything.
if exist "%~dp0fixture\public" rd /s /q "%~dp0fixture\public"
if exist "%CACHE_DIR%" rd /s /q "%CACHE_DIR%"

pushd "%~dp0fixture"
hugo --logLevel info --cleanDestinationDir --cacheDir "%CACHE_DIR%" --ignoreCache --destination public > "%LOG_FILE%" 2>&1
if errorlevel 1 (
  echo hugo build failed ^(shortcode smoke^):
  type "%LOG_FILE%"
  popd
  exit /b 1
)
popd
call :gate_log "%LOG_FILE%"
if errorlevel 1 exit /b 1

rem The canned build, into a directory of the live build's destination, so it
rem runs second. github-repo and hf-space warn once per build when their API
rem token is missing, and this build must stay silent, so it gets
rem placeholders: the seam sends nothing, and a real token -- CI exports the
rem workflow's own to every suite -- never reaches it.
set HUGO_GITHUB_TOKEN=offline-fixture-token
set HUGO_HF_TOKEN=offline-fixture-token
pushd "%~dp0fixture"
hugo --logLevel info --cleanDestinationDir --config hugo.toml,canned.toml --cacheDir "%CACHE_DIR%" --ignoreCache --destination public\canned > "%LOG_FILE_CANNED%" 2>&1
if errorlevel 1 (
  echo hugo build failed ^(shortcode smoke, canned^):
  type "%LOG_FILE_CANNED%"
  popd
  exit /b 1
)
popd
call :gate_log "%LOG_FILE_CANNED%"
if errorlevel 1 exit /b 1

set FIXTURE_PUBLIC=%~dp0fixture\public
set FIXTURE_PUBLIC_CANNED=%~dp0fixture\public\canned
set HUGO_BUILD_LOG=%LOG_FILE%
set HUGO_BUILD_LOG_CANNED=%LOG_FILE_CANNED%

pushd "%~dp0"
call npm test %*
exit /b %errorlevel%

rem Fails the run on a build's deprecation or ERROR line.
:gate_log
findstr /I "deprecat" "%~1" >nul 2>&1
if not errorlevel 1 (
  echo Hugo reported deprecations in %~1:
  findstr /I "deprecat" "%~1"
  exit /b 1
)
findstr /C:"ERROR" "%~1" >nul 2>&1
if not errorlevel 1 (
  echo Hugo reported errors in %~1:
  findstr /C:"ERROR" "%~1"
  exit /b 1
)
exit /b 0
