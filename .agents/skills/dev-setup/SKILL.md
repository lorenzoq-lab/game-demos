---
name: dev-setup
description: Set up a game-demos checkout on Windows, macOS or Linux, one step at a time, so the service, the hub and the games run and the checks pass, by installing the pinned packages, preparing the settings, starting the service on port 3300 and, where the user works on game files, getting the games' assets through DVC and rclone from the team's drive. Use when asked to set up, install, bootstrap or get the project running on a new machine or fresh clone.
---

# Set up a checkout

Setup needs no game scope and is neither game nor framework work (`docs/DEVELOPMENT.md`, section 1): say "Setup only:
no scope needed" and go ahead. What only a person runs, and what never to open, is in `AGENTS.md` ("Publishing,
spending and secrets"). The README is the person's version of these steps.

**Go one step at a time.** Do a step, run its check, and tell the user in a line what it showed before starting the
next. If a check fails, stop there: say what failed and what fixes it, and don't skip ahead. Where a step is the
user's to do, give them the command, wait until they say it's done, then run its check yourself.

Commands differ by platform only where a step says so. On Windows they are for PowerShell; on macOS and Linux, for a
POSIX shell. Run everything from the repository's root.

## Step 1. Know the platform

Find out the operating system and processor: `uname -sm` on macOS and Linux, `$env:PROCESSOR_ARCHITECTURE` on
Windows. Tell the user which one you're setting up for; the later steps use it.

**Check:** Windows, macOS or Linux, on x64 or arm64. Anything else: stop and say the project hasn't been set up there.

## Step 2. git and Node

Run `git --version` and `node --version`.

**Check:** git is there, and Node is 24 or later.

If Node is missing or older, it is the user's to install; don't install it yourself. Suggest, by platform:

- **Windows:** the installer from nodejs.org (24 or later), or `tools\bootstrap.ps1`, which fetches the portable Node
  pinned in `tools/tools.lock.json`, checks its SHA-256, and goes on into the asset setup (step 9).
- **macOS:** the installer from nodejs.org, Homebrew (`brew install node@24`), or a version manager (nvm, fnm).
- **Linux:** a version manager (nvm, fnm) or the distribution's NodeSource packages; many distributions' own `nodejs`
  package is older than 24.

Then run the check again. Last, the trunk: if the clone is on `main`, `git switch development`. Work branches start
from it (`AGENTS.md`, Git).

## Step 3. tech-core beside the checkout

tech-core is the team's shared guardrails, agent personas and guides (`AGENTS.md`, "Tech-Core"). The repository works
without it, but agents follow its guardrails and guides when it is there, for game panels as much as for the
framework. Recommend it, and clone it unless the user says no.

1. If `../tech-core` already exists, leave it as it is and tell the user its last commit
   (`git -C ../tech-core log -1 --oneline`).
2. Otherwise, from the repository's root: `git clone https://bitbucket.org/sovrun/tech-core.git ../tech-core`. It is
   the team's private repository, so git may ask for a Bitbucket sign-in: the user signs in themselves, in their
   credential manager's window or browser. Never type a password or token. If git asks in the terminal, where you
   can't answer, give the user the command to run themselves and wait.

**Check:** `../tech-core/guardrails.md` exists. Read it, with the persona and guide `AGENTS.md` names for the work,
before the next step: its guardrails apply from here on. On a Windows checkout without symlinks, its `CLAUDE.md` is a
one-line stub: read its `AGENTS.md` instead. Claude Code's prompt hook (`.claude/settings.json`) picks tech-core up in
the next session.

## Step 4. Port 3300

The service uses port 3300. Ports 3000, 3100, 3101 and 3200 belong to other projects: never use or stop them.

- **Windows:** `Get-NetTCPConnection -LocalPort 3300 -State Listen`
- **macOS:** `lsof -nP -iTCP:3300 -sTCP:LISTEN`
- **Linux:** `ss -ltnp 'sport = :3300'` (or `lsof` as on macOS)

**Check:** nothing listens there, or it is this repository's own service already running (then reuse it in step 7).
If something else holds it, ask the user; never stop it yourself.

## Step 5. Packages

Run `npm install`. It installs the pinned lockfile, with the native builds for this platform, and the git hooks.

**Check:** it ends without errors, and `git status --short` is empty. If npm rewrote `package-lock.json`, restore it
(`git checkout -- package-lock.json`), run `npm ci` instead, and report the npm version: a lockfile rewritten by
another npm is the user's to decide, never to commit.

## Step 6. Settings

The defaults work with no `.env`; skip this step unless the user wants other settings. Then copy the example and let
the user fill it in; never open or print `.env` afterwards.

- **Windows:** `Copy-Item .env.example .env`
- **macOS and Linux:** `cp .env.example .env`

**Check:** `npm run validate:env` passes. It names the variables that are set, never their values.

## Step 7. Run the service

Start `npm run dev` in the background (or the `game-demos` launcher in `.claude/launch.json`, where the agent has
one), and wait for the line `game-demos on http://127.0.0.1:3300 (dev), games: …`.

**Check:** <http://localhost:3300> shows the hub with every game, dev-only ones included, and one game opens. Before
step 9, a game other than hello shows a notice that its files can't load: that is expected.

## Step 8. The checks

Run `npm run check` once (several minutes: formatting, lint, types, tests, the repository's checks and the production
build).

**Check:** it ends with `check: all passed`. `git status --short` is still empty.

## Step 9. Assets: DVC and rclone

Only when the user works on game files or wants every game's art and sound; otherwise skip to step 11. A fresh clone
has only hello's files. The other games' sources are tracked by DVC (`games/<slug>/assets/*.dvc`) and stored in the
team's Google Drive folder, which DVC reaches through rclone (`docs/ARCHITECTURE.md`, section 9).

### 9a. What the user needs

**Check, one by one, and stop at the first missing:**

1. `tools/assets.drive.json` exists (test for the file; never open it). It holds the team folder, the rclone
   remote's name and the team's OAuth client. Missing: the user gets it from a lead.
2. `git config user.name` and `git config user.email` are set. Missing: the user sets them.
3. The user has a Google Workspace account that the team folder is shared with, able to add files. Ask them.
4. **Linux only:** `tar` is there (setup unpacks uv with it), and a desktop browser for the sign-in.

### 9b. The setup (the user runs it)

It downloads tools and signs in to Google in their browser, so it is the user's to run, never yours. Give them the
command:

- **Windows:** `npm run setup`, or `powershell -ExecutionPolicy Bypass -File tools\bootstrap.ps1` if they used it for
  Node in step 2 (it runs setup itself).
- **macOS and Linux:** `npm run setup`.

What it does, so you can read its output with them: into `.tools/`, uv and rclone (each download checked against its
SHA-256 in `tools/tools.lock.json`), the pinned Python through uv, and DVC with WebDAV support through uv; then the
drive's connection in `.tools/rclone.conf`; then rclone's sign-in in the browser with their own account (rclone
prints the link if no browser opens); then which account signed in (refused if it is outside the config's
`workspaceDomain`); then whether that account can open the team folder and add to it (a folder shared by link may need
opening once: setup prints and opens the link and waits for Enter); then DVC and the git identity. It is safe to run
again; `npm run setup -- --sign-in` signs in again, with another account for example. Setup has run on Windows only so
far: on macOS or Linux, tell the user it is a first run and report what it printed.

**Check:** `npm run doctor` (changes nothing) passes every line: the pinned tools, the shared config, the drive
connection, the signed-in account, the folder and whether it is writable, DVC, the git identity. Never open
`.tools/rclone.conf`: it holds the sign-in's tokens. Common failures:

- the config has no client: setup refuses; a lead fixes the shared config;
- the wrong account: `npm run setup -- --sign-in`;
- the folder not found or read-only: it must be shared with that account as an editor, or opened once from its link.

### 9c. Each game's sources

For each game the user wants, one at a time:

1. `npm run assets:status -- <slug>`. **Check:** it reaches the drive and lists what is missing here.
2. `npm run assets:pull -- <slug>`. **Check:** it ends without errors. A pull that fails part way (a network or socket
   error) is safe to run again: DVC fetches only what is missing.
3. `npm run assets:build -- <slug>`. **Check:** `git status --short` is still empty. Unchanged sources keep the game's
   pin; if the pin moved, the sources differ from what the repository was built from: restore the pin
   (`git checkout -- games/<slug>/assets.lock.json`) and report it.
4. Reload the game. **Check:** its art shows and the notice from step 7 is gone.

From now on `git push` runs the pre-push check, which refuses a push whose DVC-tracked sources aren't on the drive.
`assets:add` records new sources here and `assets:push` adds them to the drive, for the scope's games (`AGENTS.md`,
Publishing).

## Step 10. VCW beside this one (optional)

`../virtual-casino-world` (VCW) lets `npm run sdk:diff` compare `packages/sdk` with VCW's copy (or set `VCW_DIR`);
without it the comparison skips. `npm run check` doesn't run it; it runs only when the user asks. Clone VCW only if
the user asks, from the URL they give.

**Check:** if the user asks for the comparison, `npm run sdk:diff` reports whether `packages/sdk` matches VCW.

## Step 11. Hand-off

- The platform, and what each step showed: Node and npm versions, tech-core cloned or found, the install, the hub, the check's result, the
  assets pulled and built.
- What is left for the user: Node to install, tech-core if the clone needed their sign-in, `assets.drive.json`, the setup and its sign-in, settings to fill in.
- `git status --short`: empty. If it isn't, name each file and why.
- `npm run env:check`: `env:check: ok`, or only the tech-core warning if the user chose not to clone it. From then on
  it runs by itself (before `npm run dev`, in `npm run check`, after a pull, at a Claude Code session's start) and keeps
  the checkout in step.
