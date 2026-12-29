# Decisions

### Application shell and terminal stack
- Scope and goal: Desktop app that runs the Claude and Codex CLIs in real terminals, with low memory use and code the owner can read quickly.
- Choice and authority: Electron, React, TypeScript, `@xterm/xterm` with `@lydell/node-pty`, CodeMirror 6, Zustand; user-selected (Electron, xterm, no vim-style editor, memory friendly) with the remaining libraries agent-selected within that direction.
- Evidence: Conversation requirements. Dependencies resolved and installed. `npm audit` reported 13 findings on the first versions (electron 33, vite 5, vitest 2, electron-vite 2); every automatic fix required a major bump (`--force`), so the direct dependencies were raised by hand to a compatible set: electron 44, electron-vite 5, vite 7, @vitejs/plugin-react 5, vitest 5. vite 8 and plugin-react 6 were not used because electron-vite 5 supports vite up to 7. `npm audit` now reports 0 vulnerabilities.
- Alternatives and sacrifice: Tauri (smaller, but different webviews and a Rust PTY layer) and Monaco (richer, but heavier). Accepted a larger baseline memory for one Chromium and a simpler editor without IntelliSense.
- Residual risk/debt: `@lydell/node-pty` prebuilt compatibility with the chosen Electron version is unverified. Packaging (`electron-builder`, native module unpacking) is not set up.
- Mitigation and revisit trigger: Run `npm install` and a first launch before building more. Reopen if the prebuilt binary fails for the installed Electron.
- Recovery and ownership: Swap the PTY package behind `src/main/services/ptyManager.ts`; owner not assigned.
- Implementation / validation / outcome: Written / after the upgrade: `npm run typecheck` clean, `npm test` 26 passed, `npm run build` succeeded, `npm audit` 0 vulnerabilities. The app has not been launched and the PTY prebuilt has not been exercised at runtime / not observed.
- Result acceptance: Pending user feedback.
- Update 2026-10-21: every package raised to its latest version on user request, never downgraded: electron 45, electron-vite 6, vite 8, @vitejs/plugin-react 6, TypeScript 7 (the native compiler), lucide-react 1. `@lydell/node-pty` stays on 1.1.0 (`^1.1.0`, which never resolves to a prerelease): its `latest` tag points at 1.2.0-beta.15, and with it Electron 45 froze on quit in 3 of 9 runs when a terminal was killed while starting (killed in ~15 ms, then the main process blocked inside the library, so even a forced `app.exit` timer never ran); 1.1.0 quit cleanly in 9 of 9 on the same Electron. Move to 1.2 once a stable release quits cleanly in that test. `react-resizable-panels` removed as unused. `npm audit` showed 8 moderate findings from `sprintf-js` via electron-builder → `@electron/get` 3 → `global-agent` 3 → `roarr` 2, with no fixed electron-builder; the `overrides` entry `global-agent: ^4.1.3` (still CommonJS, same `bootstrap()`) removes it, and `npm audit` reports 0 vulnerabilities. TypeScript 7 no longer ships `lib/*.d.ts` or `tsserver.js`, so `tsc` works but editors set to the workspace TypeScript need TypeScript 7 support (for example the TypeScript Native Preview extension). Reopen if electron-builder moves to `@electron/get` 4 or later (drop the override).
- Learning: Native modules must ship prebuilds because the user has no Python.

### Provider accounts are read-only
- Scope and goal: Show accounts and usage for Claude and Codex without handling credentials.
- Choice and authority: Detect config folders in the home directory (`~/.claude*`, `~/.codex*`); select an account with `CLAUDE_CONFIG_DIR` or `CODEX_HOME`; the system default account gets no override. User-selected.
- Evidence: `src/main/services/accountScanner.ts`, `accountEnvironment.ts`. The location of the email in `~/.claude.json` (`oauthAccount.emailAddress`) is an assumption and falls back to the folder name.
- Alternatives and sacrifice: A sign-in flow inside o-bros was rejected. Accounts that live outside the home directory are not detected.
- Residual risk/debt: Codex accounts show the folder name only. A folder named `.claude-*` that is not an account would be listed.
- Mitigation and revisit trigger: Reopen when a real account layout contradicts the scanner.
- Recovery and ownership: Scanner is isolated in one file; owner not assigned.
- Implementation / validation / outcome: Written / not run / not observed.
- Result acceptance: Pending user feedback.
- Learning: Never set a config-dir variable for the system default account, or the CLI looks for its settings in the wrong file.

### Usage windows (5 hours and weekly)
- Scope and goal: Show percent used and time until reset for both windows.
- Choice and authority: Read the access token each CLI already saved (`<config folder>/.credentials.json` for Claude, `<config folder>/auth.json` for Codex) and query the provider's own usage endpoint (`api.anthropic.com/api/oauth/usage`, `chatgpt.com/backend-api/wham/usage`). User-selected after asking for the same behaviour as Orca; implementation approach taken from Orca's open source (MIT) `src/main/rate-limits`.
- Evidence: Real calls from this machine returned Claude 5h 49% / weekly 7% and Codex weekly 16% (Codex has no 5 hour window on this plan). The endpoints answered with the honest `o-bros/0.1.0` User-Agent; Orca's `claude-code` / `Codex Desktop` impersonation was not needed.
- Alternatives and sacrifice: Parsing local session files gives token counts, not plan limits. Spawning the CLIs gives no usage numbers. Chosen path depends on undocumented endpoints.
- Residual risk/debt: Both endpoints are undocumented and may change or be restricted by the providers' terms. Tokens are read-only, used only against the provider's own host, never sent to the renderer, never refreshed. macOS keychain logins are not read. Not verified for managed `.claude-*` accounts.
- Mitigation and revisit trigger: Failures surface as a visible message, not a number. Reopen if a provider changes the response or blocks non-official clients.
- Recovery and ownership: Isolated in `src/main/services/usage/`; owner not assigned.
- Implementation / validation / outcome: Written and checked with real calls / parsers covered by 7 tests / usage displayed in the app not yet observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Never send a stored token anywhere except the provider that issued it, and never log it.

### Scope kept out of the first version
- Scope and goal: Keep the first implementation small and readable.
- Choice and authority: Agent-selected within the user's request to implement the Framer design.
- Evidence: Not built: runtime schema validation of IPC input (`zod`), file watching, MessagePort transport for PTY output, Codex history, persistence of the selected account, back/forward navigation arrows, extra settings pages (Agents, Usage, General, Keybindings).
- Alternatives and sacrifice: Fewer dependencies and less code against missing live updates and weaker input validation.
- Residual risk/debt: IPC handlers trust the typed contract; path checks exist only for file and git access. The file tree and Changes panel refresh on demand only.
- Mitigation and revisit trigger: Add `zod` when an IPC input becomes complex; add a watcher when stale file lists become a complaint; move PTY output to MessagePort if large output freezes the UI.
- Recovery and ownership: Each item is independent; owner not assigned.
- Implementation / validation / outcome: Not started / not applicable / not observed.
- Result acceptance: Pending user feedback.
- Learning: User prefers fewer moving parts over speculative infrastructure.

### Editor languages, snippets, Oxc linter and formatter
- Scope and goal: Choose editor languages, add snippets, and lint and format JavaScript and TypeScript with Oxc.
- Choice and authority: User-requested. `oxlint` and `oxfmt` run as bundled CLIs from the main process through `ELECTRON_RUN_AS_NODE`; the renderer calls them over `tools:lint` and `tools:format`. Snippets are a CodeMirror completion source fed from a renderer settings store.
- Evidence: Run on this machine through electron-as-node: oxlint 1.87.0 returned JSON diagnostics with line and column; oxfmt 0.72.0 formatted from stdin. oxlint has no stdin mode, so unsaved text is linted from a temporary copy that is always deleted. oxfmt cannot format C++ or Python, so those languages show no formatter.
- Alternatives and sacrifice: The Oxc npm bindings or a WASM build were not used because they are less documented than the CLIs. A process per lint costs start-up time (about a second) and CPU in exchange for no resident memory.
- Residual risk/debt: oxfmt is pre-1.0 and its output may change. Packaging needs `asarUnpack` for `node_modules/oxlint` and `node_modules/oxfmt`; it is not set up. Language, linter, formatter and snippet settings are read when a file opens, except lint mode and format-on-save, which are read at action time.
- Mitigation and revisit trigger: Reopen when oxfmt reaches 1.0 or when packaging is added.
- Recovery and ownership: Isolated in `src/main/services/tools/` and `src/renderer/features/editor/`; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 74 tests, build, audit clean; both tools exercised through electron-as-node / editor behaviour not yet observed by the user.
- Result acceptance: Pending user feedback.
- Learning: A tool without stdin support needs a temporary file; always clean it in `finally`.

### Memory behaviour
- Scope and goal: Keep o-bros light while many terminals are open.
- Choice and authority: User-requested. Terminals mount only after their tab is first shown; the WebGL renderer is released while a terminal is hidden; scrollback defaults to 2000 lines and is a setting; the code editor and each language pack load on demand; no file index is kept (quick open searches on demand).
- Evidence: Reasoned from the code paths. Not measured: no before and after numbers exist.
- Alternatives and sacrifice: Smaller scrollback loses old output. Releasing WebGL costs a short redraw when returning to a terminal. Terminals restored from a saved session start only when opened.
- Residual risk/debt: Every started terminal still holds an xterm instance and a shell process. Hidden terminals keep their text buffers.
- Mitigation and revisit trigger: Compare the Resource Manager before and after on a real workload; reopen if a started terminal costs more than expected.
- Recovery and ownership: Each change is local to `TerminalView.tsx`, `TerminalWorkspace.tsx` and `terminalSettingsStore.ts`; owner not assigned.
- Implementation / validation / outcome: Written / typecheck and build clean / memory effect not measured.
- Result acceptance: Pending user feedback.
- Learning: Report memory gains as unmeasured until the Resource Manager shows numbers.

### Tabs, session restore, quick open, terminal search, finished notifications
- Scope and goal: Close tabs safely, reorder and find tabs, restore the last session, jump to files, search a terminal, and learn when a long command stops.
- Choice and authority: User-requested ("all" of the suggested list). `@xterm/addon-search` and `@codemirror/autocomplete` were added with that request.
- Evidence: Session snapshot, tab order, activity classification, editor settings and lint position mapping are covered by unit tests (74 total). The interface itself has not been run.
- Alternatives and sacrifice: Unsaved-changes prompt uses `window.confirm` (plain, blocking) instead of a styled dialog. Closing the whole window does not prompt. Restored terminals open as plain shells in the same folder; they never re-run `claude` or `codex`. Finished-command detection is a heuristic (8 s of output then 4 s of silence), not knowledge of the process. Ctrl+P and Ctrl+F are captured by o-bros and no longer reach the shell.
- Residual risk/debt: Session is stored in localStorage and saved 0.5 s after the last change. Notifications depend on the operating system allowing them.
- Mitigation and revisit trigger: Replace the heuristic with a shell integration marker if false alarms appear; replace `confirm` with a dialog when the look matters.
- Recovery and ownership: Files under `src/renderer/features/terminal/` and `src/renderer/state/`; owner not assigned.
- Implementation / validation / outcome: Written / unit tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Features that capture a shortcut must say which shell shortcut they take over.

### Duplicate project folders and Add account
- Scope and goal: Adding a folder that is already in the sidebar must not duplicate it, and the accounts page gets an Add account button.
- Choice and authority: User-requested. The main process compares the chosen folder with saved roots (case-insensitive on Windows and macOS, trailing separators ignored). The same folder selects the existing entry and shows a notice; a folder inside an existing root shows a notice and is not added; a parent of an existing root is added. Add account creates the next free `~/.claude-N` or `~/.codex-N` folder and opens a terminal with `CLAUDE_CONFIG_DIR` or `CODEX_HOME` set, running the CLI's own sign-in command.
- Evidence: Folder comparison covered by 5 unit tests. The sign-in terminal flow was not run; `claude auth login` and `codex login` behaviour inside a fresh folder is assumed.
- Alternatives and sacrifice: A sign-in form inside o-bros was rejected to keep credentials with the official CLIs. The empty folder is created before sign-in succeeds, so an abandoned attempt leaves an empty folder that shows as an account.
- Residual risk/debt: Empty folders are never cleaned up. The files panel button now shows only on the Projects page.
- Mitigation and revisit trigger: Add removal of empty account folders if abandoned attempts become common.
- Recovery and ownership: `src/main/services/accountScanner.ts`, `src/main/ipc/projectsIpc.ts`; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 79 tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Say what an action writes to disk before the user clicks it.

### History date filter and delete
- Scope and goal: Pick a day in History and delete sessions.
- Choice and authority: User-requested. A native date input filters by local calendar day in the main process, before titles are read, so older days are reachable despite the 50-session limit. Delete moves the transcript file to the Recycle Bin or Trash (shell.trashItem), so it can be restored.
- Evidence: Day range logic covered by unit tests; the main process only trashes .jsonl files inside a known Claude projects folder, and checks every path before trashing any.
- Alternatives and sacrifice: Permanent delete was rejected as unrecoverable. Only Claude sessions are listed, so Codex history cannot be browsed or deleted here.
- Residual risk/debt: Deleting a session that is still running in a terminal is not blocked.
- Mitigation and revisit trigger: Add Codex history when its transcript layout is verified.
- Recovery and ownership: Restore from the Recycle Bin or Trash; code in src/main/services/sessionHistory.ts; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 85 tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Destructive actions go to the system trash and need a confirmation that says where the item goes.

### Close confirmation and one search box
- Scope and goal: Warn before closing while terminals still run work; simplify the files search.
- Choice and authority: User-requested. Closing the window is held in the main process; the renderer shows a modal listing each terminal and its running commands (read from the OS process table, ignoring the shell and console helpers) plus unsaved files. Confirm stops those processes and every terminal, then closes; Cancel keeps the app open. The Names/Contents toggle is replaced by one search that shows name matches first, then content-only matches tagged in text.
- Evidence: Background-process filtering and hit merging covered by unit tests (92 total). The modal and the real process kill were not run.
- Alternatives and sacrifice: Listing every open terminal was rejected because an idle shell is not running work. Content search now runs with every query, which costs more disk reads than names alone.
- Residual risk/debt: Closing waits about a second on Windows while the process table is read. Killing uses a plain process kill; a program that ignores it may linger. Unix process listing is untested.
- Mitigation and revisit trigger: Reopen if a stopped task keeps running or the content search feels slow on large folders.
- Recovery and ownership: src/main/closeGuard.ts, src/main/services/resources/runningTasks.ts; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 92 tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Say exactly what will be stopped before asking the user to confirm.

### Toasts, friendly errors and file tree actions
- Scope and goal: Tell the user what happened (success, warning, error) without raw system text, and add a right-click menu to the files panel.
- Choice and authority: User-requested. One toast store with three kinds; messages pass through a lookup of known system codes and otherwise show a written fallback, never the raw text. Right-click on a file or folder offers New File, New Folder, Copy Path, Copy Relative Path, Open in Terminal, Collapse Folder, Find in Folder, Reveal in File Explorer, Rename (F2) and Delete (Del). Blank space offers the folder-level actions.
- Evidence: Error translation, name validation and path helpers covered by unit tests (103 total). The menu and dialogs were not run.
- Alternatives and sacrifice: The file-clipboard Copy item from the reference image was left out because Electron has no portable way to put a file on the clipboard. Rename and delete refuse while an affected file has unsaved changes, and close the open tab afterwards instead of following the new path.
- Residual risk/debt: The fallback hides the real cause from the screen; it is not logged anywhere. Delete goes to the Recycle Bin or Trash, so it is recoverable. Project roots cannot be renamed or deleted from the tree.
- Mitigation and revisit trigger: Add a log file when a fallback message makes a problem hard to diagnose.
- Recovery and ownership: src/main/services/entryService.ts, src/shared/friendlyError.ts; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 103 tests, build and audit pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Never put a raw system message on screen; translate it or replace it.

### Development helpers: git actions, branches, scripts, problems, ports, recent files, terminal paths
- Scope and goal: Seven low-memory helpers requested together, all on demand with no background index.
- Choice and authority: User-requested. Stage, unstage, discard and commit run the git CLI from the main process on click. Discarding a new file moves it to the Recycle Bin or Trash instead of git clean. The branch switcher only offers branches that git lists. Scripts come from the active project package.json and run in a new terminal, with the package manager picked by lock file. The Problems list keeps only line, column and message per open file, filled by the existing lint run. Ports come from netstat on Windows and lsof elsewhere and only show processes started inside o-bros terminals; Stop kills one process. Recent files are the last 12 opened, stored in localStorage. A file or folder can be dropped on a terminal, or sent from the tree menu, to paste its quoted path.
- Evidence: Parsers and helpers covered by unit tests (121 total). Git actions, the port list and drag and drop were not run against real data.
- Alternatives and sacrifice: No language server and no file watcher, which keeps memory flat but means Problems only covers open files and refreshes on the lint schedule. Committing needs a configured git name and email; the error is translated rather than solved. Dropping files from outside the app depends on Electron webUtils.
- Residual risk/debt: lsof output was never exercised on this machine. A script name with unusual characters is shown disabled rather than run. Quoting assumes PowerShell or a POSIX shell.
- Mitigation and revisit trigger: Reopen if a git action behaves differently from the git CLI or the ports list is empty for a running server.
- Recovery and ownership: src/main/services/gitActions.ts, scriptService.ts, resources/listeningPorts.ts; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 121 tests, build and audit pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Prefer reading a small file or running a CLI on click over keeping an index in memory.

### Auto save and project documentation
- Scope and goal: Let the user save files automatically after a chosen delay, and explain the project to people who visit the repository.
- Choice and authority: User-requested. Auto save is off by default, with a delay from 100 ms to 60 s (presets 200 ms, 500 ms, 1 s, 2 s, 5 s, or a typed value). It writes without formatting, because reformatting while typing moves the cursor. A pending save is flushed when the editor is left. Documentation is split into a README plus guides for getting started, features, architecture, development, privacy and security, and contributing.
- Evidence: Setting normalisation and delay clamping covered by unit tests (123 total). The save timing was not observed in the running app. Documentation statements were checked against the code and earlier decision entries.
- Alternatives and sacrifice: Saving on every keystroke or on focus loss were not offered. A very short delay writes the file often, which can trigger tools that watch the folder.
- Residual risk/debt: Documentation will drift unless it is updated with features. No license is chosen, which the README states.
- Mitigation and revisit trigger: Update docs/FEATURES.md in the same change as any new feature.
- Recovery and ownership: src/renderer/features/editor/autoSaveExtension.ts and docs/; owner not assigned.
- Implementation / validation / outcome: Written / typecheck and 123 tests pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Say what a setting deliberately does not do (auto save does not format) in the setting itself.

### Storage and memory cleanup page
- Scope and goal: Give the user one place in Settings to see and clear what is safe to delete, without leaving the app.
- Choice and authority: User-requested. Four items only: the Electron web and code cache (session.clearCache and clearCodeCaches), old o-bros-lint-* folders in the system temp folder, the terminal scrollback held in memory (written as the erase-scrollback escape, so running programs are untouched), and the recent files list. Each has its own button plus one that runs all four. No confirmation dialog, because every item is rebuilt on demand.
- Evidence: Directory size helper covered by unit tests (125 total). The page, the cache sizes and the freed amounts were not run in the app.
- Alternatives and sacrifice: Not offered: deleting Claude or Codex data (conversations, snapshots, logs), because o-bros treats provider folders as read-only and those hold user data; deleting localStorage wholesale, because that holds settings and open tabs. Session history stays in the History panel, which already moves items to the Recycle Bin.
- Residual risk/debt: getCacheSize reports only the web cache, so the app cache number can be small while the user-data folder holds more (GPU and shader caches). Temp folders newer than a minute are skipped so a running lint is not broken.
- Mitigation and revisit trigger: Add the user-data folder size if users report the number does not match what Windows shows.
- Recovery and ownership: src/main/services/storage, src/renderer/features/settings/StoragePage.tsx; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 125 tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Only offer a delete button for data o-bros itself created; link to the owning panel for anything else.

### Resume and saved conversation control (Claude and Codex)
- Scope and goal: Let the user resume a Claude or Codex conversation from inside o-bros and see and control what saved conversations cost, because Codex alone held 3.2 GB (451 files, the largest 344 MB) on the development machine.
- Choice and authority: User-requested. History now reads both providers through one TranscriptFormat per provider (where the files live, how deep, how to read the header and messages). Resume opens a terminal in the session folder with the session account and runs claude --resume or codex resume with the id taken from the file name (Claude) or session_meta (Codex). Storage and memory lists count, size and age per provider with a Delete button per age bucket, each showing what it removes, and a confirmation that states the trade-off. The Recycle Bin is the default; permanent delete is an explicit checkbox because trash does not free disk until emptied.
- Evidence: Parsers run against fixtures in unit tests, and the Codex reader was run against the real 344 MB file (streamed, 162 messages in about 2 s). Age buckets and messages covered by unit tests (139 total). The buttons, confirmations and resume were not run in the app.
- Alternatives and sacrifice: Not offered: deleting the per-project memory notes Claude keeps (user-curated, not a cache) or Codex memories and logs. Messages are now streamed instead of loaded whole, which keeps memory flat but the replay still renders every message.
- Residual risk/debt: Resume depends on the CLI finding the session; a moved project folder breaks it and the terminal then fails to start in a missing folder. The Codex file layout is not documented by OpenAI and may change. Deleting thousands of sessions to the Recycle Bin runs one operating-system call per file.
- Mitigation and revisit trigger: Reopen if Codex changes its session_meta or message shape, or if trash deletes feel slow.
- Recovery and ownership: src/main/services/sessions, src/shared/sessionStorage.ts, src/renderer/features/settings/SavedSessionsSection.tsx; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 139 tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Say what a delete costs in the user's terms (what you lose, what is freed, when) before the confirm button.

### Packaging and updater
- Scope and goal: Let people download installers from GitHub and let the app update itself, with a manual build step the user will run later.
- Choice and authority: User-requested. electron-builder for installers and electron-updater for updates, both reading GitHub Releases, because that needs no server. Updates are never automatic: check, download and install are each a button, and a downloaded update installs on close through the existing close confirmation. asar is off so oxlint, oxfmt and node-pty stay real files at the paths the app already uses. Renderer-only packages moved to devDependencies so the installer carries only four runtime packages.
- Evidence: electron-builder --dir --win built an unpacked app that contains only the Windows node-pty, oxlint and oxfmt bindings. The packaged app was not launched, the updater was not exercised, and the macOS and Linux targets were not built.
- Alternatives and sacrifice: Squirrel, a custom update server and silent background updates were not chosen. No code signing: Windows shows SmartScreen and macOS cannot auto-update. Automatic update checks were left out to match the privacy statement that nothing is contacted without a button.
- Residual risk/debt: The release workflow has never run. npm audit reports 15 moderate findings inside electron-builder 26.18.0 (its parts @electron/asar, @electron/universal, glob 7 and filelist use minimatch 3, 5 and 9, which have a denial-of-service bug fixed in 11.0.1), build-time only: npm audit --omit=dev finds 0. Forcing minimatch 11 with an npm override breaks packaging, because those parts call require("minimatch") as a function and minimatch 10 and later export an object. Wait for electron-builder to update them. The logo is a white-background square used as the icon on every platform.
- Mitigation and revisit trigger: Run the workflow on a test tag before announcing. Add signing when the app is shared widely, and a transparent icon.
- Recovery and ownership: electron-builder.yml, .github/workflows/release.yml, src/main/services/updater; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 139 tests, build and a Windows unpacked package pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: Keep every network call behind a visible button and say so in the privacy document in the same change.

### Production hardening pass
- Scope and goal: Close the cheap gaps from the production-readiness review: hidden errors, window navigation, IPC trust, CI coverage, dependency updates and a changelog.
- Choice and authority: User-approved list. A local log file records crashes, helper-process exits and every error that friendlyErrorMessage replaces with a fallback, which resolves the earlier risk that the real cause is invisible. The window now denies new windows and any navigation away from the app, so a file dropped outside a terminal cannot replace the interface. The CSP adds object-src, base-uri and form-action as none. The usage lookup only accepts accounts the scanner detected. Dependabot, macOS in CI and a changelog were added.
- Evidence: Audit of every IPC handler found the project path guard on files, git, scripts, tools and reveal, ports limited to terminal-owned pids and history paths limited to known session folders. Unit tests cover the log line format (142 total). Navigation blocking, the log file and the CSP change were not observed in the running app.
- Alternatives and sacrifice: Not done: validating the sender frame on every handler (one window, no remote content), a permission request handler (could break notifications or clipboard and cannot be checked without running the app), and any telemetry. The terminal can still be started in any folder by design.
- Residual risk/debt: style-src keeps unsafe-inline because xterm and CodeMirror set inline styles. The hidden-error reporter is module state in the shared friendlyError file. The log may contain file paths.
- Mitigation and revisit trigger: Reopen the permission handler when someone can run the app and test notifications and paste. Reopen the sender check if the app ever loads remote content.
- Recovery and ownership: src/main/services/logging, src/main/window.ts, src/renderer/diagnostics.ts; owner not assigned.
- Implementation / validation / outcome: Written / typecheck, 142 tests and build pass / not observed by the user.
- Result acceptance: Pending user feedback.
- Learning: When a friendly message replaces a real error, record the real one somewhere the user can find.

### End-to-end smoke tests
- Scope and goal: Cover the interface, which unit tests do not, with the smallest set that proves the app starts and the main paths work.
- Choice and authority: User-approved. Playwright with its Electron support, four tests, a temporary user-data folder seeded with settings.json so the native folder dialog is never needed, and a file written by the shell as proof that the terminal works.
- Evidence: The tests list correctly and typecheck. They have not been run, because running them opens a window and the app has never been launched in this session.
- Alternatives and sacrifice: Reading terminal text was rejected because the WebGL renderer draws to a canvas. Testing the real folder dialog and Claude or Codex sessions was left out. Tests use Control or Meta plus P and S and were only written with Windows in mind.
- Residual risk/debt: Selectors rely on button titles and the CodeMirror class names, so a UI rename breaks them. The CI job is allowed to fail until it has passed a few times.
- Mitigation and revisit trigger: Run npm run test:e2e once locally, fix the first failures, then remove continue-on-error.
- Recovery and ownership: e2e/, playwright.config.ts; owner not assigned.
- Implementation / validation / outcome: Written / typecheck and test listing pass / not run.
- Result acceptance: Pending user feedback.
- Learning: Prove terminal behaviour through a side effect on disk, not through pixels.

### Tabs follow the selected project
- Scope and goal: Switching from folder A to folder B must not show A's terminals, in the tab bar or in Open sessions.
- Choice and authority: User-requested. A tab belongs to the selected project when its folder (terminal) or path (file) is inside it. Hidden terminals stay mounted and running, only hidden from lists. Selecting a project restores the tab last used in it. Opening, resuming or activating a tab outside the selected project selects its closest project first, so a tab is never opened invisibly.
- Evidence: projectTabs.test.ts, closestProject.test.ts and groupTerminals.test.ts pass; typecheck passes. The interface was not launched.
- Alternatives and sacrifice: Closing A's terminals on switch was rejected because it kills running work. One tab list per project in the store was rejected because it changes persistence and every consumer. The Resource Manager still lists every terminal, since hidden ones use memory.
- Residual risk/debt: A terminal with no folder shows in every project. Project matching compares path text, so a different drive-letter case would count as another project.
- Mitigation and revisit trigger: Revisit if users want terminals pinned to all projects, or if path case causes surprises on Windows.
- Recovery and ownership: src/renderer/features/terminal/projectTabs.ts, src/renderer/state/projectTabSync.ts, src/renderer/state/activeProjectTabs.ts.
- Implementation / validation / outcome: Written / unit tests and typecheck / not yet seen running.
- Result acceptance: Pending user feedback.
- Learning: Filter at the view and keep the data global, so switching projects never destroys state.

### Clickable file:line references in terminals
- Scope and goal: Open a file at a line straight from compiler errors, stack traces and agent output.
- Choice and authority: User-requested. A pure parser (src/shared/fileReference.ts) splits each terminal line into words and reads path:line:column or path(line,column), without regular expressions. A link provider registers it with xterm. Ctrl or Cmd plus click opens it through the existing editor navigation.
- Evidence: fileReference.test.ts and the new paths tests pass; typecheck passes. The terminal was not launched.
- Alternatives and sacrifice: Plain click was rejected because it fights text selection. A new "file exists" IPC call was rejected; the existing directory listing proves existence and keeps the project-folder guard. Links that wrap across two screen lines and paths with spaces are not detected.
- Residual risk/debt: Relative paths resolve from the folder the terminal started in, not from where the shell has since moved. Words that look like a file with a number, such as notes.txt:5 in prose, become links.
- Mitigation and revisit trigger: Revisit if users report wrong files opening; the fix would be reading the shell working directory.
- Recovery and ownership: src/shared/fileReference.ts, src/renderer/features/terminal/fileLinkProvider.ts and openFileReference.ts.
- Implementation / validation / outcome: Written / unit tests and typecheck / not yet seen running.
- Result acceptance: Pending user feedback.
- Learning: A parser with no UI dependency can carry all the edge cases and be tested without a terminal.

### Configurable agent buttons
- Scope and goal: The Projects panel had Claude and Codex hard-coded, but people use other agents (OpenCode and more) and different ones per machine.
- Choice and authority: User-requested. A list of launchers (name and command) saved in local storage, defaulting to Claude and Codex. Each button runs its command in a new terminal in the selected folder. A command that starts with claude or codex still picks the active account. Settings, Agents lets the user add, rename, edit, remove and reset, and lists known agents found in PATH.
- Evidence: agentLaunchers.test.ts and agentDetector.test.ts pass; typecheck passes. The interface was not launched.
- Alternatives and sacrifice: Detecting and showing only installed agents automatically was rejected because it hides a button when PATH differs inside the app. Accounts and usage stay limited to Claude and Codex because only those two have account folders and usage data.
- Residual risk/debt: PATH is read from the app process, so an agent installed after launch, or a shell-only alias, is not found until restart or added by hand. The detection list of known agents is hard-coded.
- Mitigation and revisit trigger: Add agents by hand in Settings. Revisit the known list when a new agent CLI becomes common.
- Recovery and ownership: src/shared/agentLaunchers.ts, src/main/services/agents/agentDetector.ts, src/renderer/state/agentLaunchersStore.ts, AgentsPage.tsx.
- Implementation / validation / outcome: Written / unit tests and typecheck / not yet seen running.
- Result acceptance: Pending user feedback.
- Learning: A launcher is just a name and a command; only the two providers with accounts need special handling.

### Agents: two buttons, none by default, any CLI from PATH
- Scope and goal: The Projects row broke the layout with four buttons, and the machine-specific agents should not be assumed.
- Choice and authority: User-requested. At most two agent buttons, chosen with a Show checkbox; none until the user picks. The main process lists every runnable program in PATH, so o-bros can suggest well-known agents and search for any other command. Known agents show their logo (paths copied from the lobehub icons package, saved in src/renderer/ui/agentMarks.ts); others show a generic icon.
- Evidence: agentLaunchers.test.ts and agentDetector.test.ts pass; typecheck passes. The interface was not launched.
- Alternatives and sacrifice: Guessing which programs are agents by name was rejected as unreliable, so the user confirms by adding. Adding the icon package as a dependency was rejected; only 19 icons are embedded.
- Residual risk/debt: Some names collide with other tools (goose is also a database migration tool, vibe and amp are generic). PATH comes from the app process, so a new install needs a restart. Logos are trademarks of their owners.
- Mitigation and revisit trigger: Suggestions are only added when the user clicks Add. Revisit the logo set when new agents become common.
- Recovery and ownership: src/main/services/agents/agentDetector.ts, src/shared/agentLaunchers.ts, src/renderer/ui/organisms/AgentIcon.tsx and agentMarks.ts, AgentsPage.tsx.
- Implementation / validation / outcome: Written / unit tests and typecheck / not yet seen running.
- Result acceptance: Pending user feedback.
- Learning: Let the user confirm what is an agent; the app only needs to make every installed command findable.

### ACP Registry as the default agent catalog
- Scope and goal: Suggest the agent CLIs a user has without hand-maintaining the list of agents.
- Choice and authority: User-directed: use the Agent Client Protocol registry by default, not as an option. The main process fetches the public registry JSON when Settings, Agents opens (cached for an hour, 8 second timeout) and the page suggests every registry agent whose command is found in PATH. Registry entries describe how to launch the ACP server, not the terminal command, so a small id-to-command table plus names taken from the launch method turn them into command candidates.
- Evidence: acpRegistry.test.ts passes. The real registry (42 agents) was parsed with no malformed or generic command names. The page was not launched.
- Alternatives and sacrifice: Spawning every program in PATH to ask whether it speaks ACP was rejected as slow and unsafe. Using ACP itself to run agents in a chat view was not done because the app is terminal-first. Registry icons are not shown, because loading them from the network would need a looser content security policy.
- Residual risk/debt: One new outbound request to cdn.agentclientprotocol.com. The registry lists ACP adapters, so an agent whose terminal command differs from its ACP name is missed until added to the alias table or by hand. The registry has only agents with ACP support, so the built-in list stays as a fallback.
- Mitigation and revisit trigger: Offline or blocked networks fall back to the built-in list, and the search covers any command. Revisit if the registry schema changes or a chat view over ACP is wanted.
- Recovery and ownership: src/shared/acpRegistry.ts, src/main/services/agents/acpRegistryClient.ts.
- Implementation / validation / outcome: Written / unit tests, typecheck and a parse of the live registry / not yet seen running.
- Result acceptance: Pending user feedback.
- Learning: A registry says what exists, the PATH says what is installed; the useful answer needs both.

### Product name O-BROS, data folder stays o-bros
- Scope and goal: Show the app as O-BROS in the header bar, installer, Start menu and file names.
- Choice and authority: User-requested. productName is O-BROS; the installer file name is fixed by artifactName so GitHub does not rewrite it. The data folder is pinned to %APPDATA%\o-bros in code, unless a user-data-dir switch is given, so a name change can never move the settings.
- Evidence: Typecheck and tests pass. The packaged app was not rebuilt or launched.
- Alternatives and sacrifice: Renaming the data folder too was rejected because users would lose settings and tabs. appId stays com.lio3307.obros so upgrades keep working.
- Residual risk/debt: The program folder and shortcut will be named O-BROS, so anyone who installed an earlier test build may get a second entry until the old one is removed.
- Mitigation and revisit trigger: Not released yet, so no real installs exist.
- Recovery and ownership: electron-builder.yml and src/main/index.ts.
- Implementation / validation / outcome: Written / typecheck and tests / not packaged.
- Result acceptance: Pending user feedback.
- Learning: Pin where data lives separately from what the app is called.

### Team of agents (wot)
- Scope and goal: Let the agent the user talks to summon other installed agent CLIs, watch them in the app, and refuse to work outside O-BROS.
- Choice and authority: User-requested feature and name. Agent-selected design: the main process runs an HTTP server on 127.0.0.1 with a random port and a random token; every O-BROS terminal gets O_BROS_WOT_URL, O_BROS_WOT_TOKEN, O_BROS_WOT_PANE and a PATH entry for resources/wot/bin. The `wot` command runs resources/wot/wot-cli.cjs with Electron's own Node (ELECTRON_RUN_AS_NODE), so users do not need Node. Members are hidden terminals rendered by the Team view with the normal TerminalView; the main process asks the window for agent launchers and for a member's screen text. Tasks are typed with bracketed paste when the agent enabled it, then Enter.
- Evidence: e2e/team.e2e.ts drives a fake agent through spawn, task delivery, read and stop, and checks the unknown-agent answer; unit tests cover agent matching, member names and member states. Checked by hand that wot without O-BROS (no variables, or a closed app) exits with code 2 and a WOT_UNAVAILABLE message, and that Git Bash, PowerShell and cmd each pick the right wrapper.
- Alternatives and sacrifice: A named pipe or file queue was rejected as harder to use from every shell. @xterm/headless in the main process was not added (new dependency); the window's xterm is used instead, so reading a member's screen needs the window open. Writing the skill into the provider folder bends the read-only rule, so it happens only on an explicit Install press and Remove only deletes a skill O-BROS wrote.
- Residual risk/debt: "Finished its turn" means the member printed nothing for 5 seconds, and "waiting" is found by phrases, so both are heuristics. A task is typed once the agent has been quiet for 2.5 seconds after a 5 second start, which can be too early for a very slow agent. The Codex sandbox may block 127.0.0.1 until the user allows it. Member terminals do not survive a reload of the window.
- Mitigation and revisit trigger: The skill tells agents to always read the screen and to retry wait. Revisit if real agents miss tasks or if a provider offers a proper agent-to-agent API.
- Recovery and ownership: src/main/services/wot/*, src/renderer/features/team/*, resources/wot/*.
- Implementation / validation / outcome: Written / unit tests, e2e with a fake agent / not yet tried with real Claude and Codex by the user.
- Result acceptance: Pending user feedback.
- Learning: Electron can run plain Node scripts for helper commands, so no runtime has to be installed.

### Agents need the user's yes for commits, pushes and branches
- Scope and goal: User-requested. Agents must not commit, push or create a branch on their own.
- Choice and authority: Agent-selected mechanism. Terminals that run an agent (an agent button, a resume, or a wot member) get a `git` wrapper first on PATH (resources/wot/guard). On macOS and Linux a shell script passes read-only git commands straight to the real git; otherwise resources/wot/git-guard.cjs asks the main process (/git-check). src/shared/gitGuard.ts decides which commands need a yes; the window shows a confirmation with the command and folder; no answer in 100 seconds is a no. Members are always guarded; the user can turn the guard off for their own agent terminals.
- Evidence: gitGuard.test.ts; e2e/gitGuard.e2e.ts allows one commit and refuses another in an agent terminal and checks the log; the Git Bash wrapper was checked by hand.
- Alternatives and sacrifice: A git hook (pre-commit, pre-push) was rejected: it does not cover branch creation and can be skipped with --no-verify. Guarding every terminal was rejected because the user would be asked about their own commands. On Windows every git call from an agent's shell starts Electron as Node, which adds a short delay.
- Residual risk/debt: Not a sandbox. An agent can call git by its full path or unset PATH. Agents started by typing their name in a plain terminal are not guarded.
- Mitigation and revisit trigger: The skill forbids getting around GIT_BLOCKED. Revisit if an agent is seen bypassing it.
- Recovery and ownership: src/shared/gitGuard.ts, src/main/services/wot/realGit.ts, wotRoutes.ts, resources/wot/guard/*, resources/wot/git-guard.cjs.
- Implementation / validation / outcome: Written / unit and e2e tests / not yet tried with real agents.
- Result acceptance: Pending user feedback.
- Learning: Put the guard in front of the command the agent actually runs, not in the repository.

### Commits by agents use the user's chosen identity
- Scope and goal: User-requested. Commits that agents make must show as the user's GitHub account, not the global git config, and agents must not become co-authors unless the user allows it.
- Choice and authority: Agent-selected mechanism. The name and email live in O-BROS (localStorage); agent terminals get GIT_AUTHOR_* and GIT_COMMITTER_* in their environment, and the git guard sets them again for each allowed commit. If none is saved, O-BROS asks the first time. After an allowed commit, the main process removes "Co-Authored-By" and "Generated with" lines by amending the message (no hooks rerun) unless the user allows co-authors.
- Evidence: commitIdentity.test.ts; e2e/gitGuard.e2e.ts checks author and committer against a different -c user.name, the removed co-author line, and the first-time prompt.
- Alternatives and sacrifice: Changing the repository's git config was rejected because it would also change the user's own commits. A commit-msg hook was rejected because core.hooksPath would replace the project's hooks.
- Residual risk/debt: Only commits made with `git commit` through the guard are cleaned. An agent passing --author overrides the author (not the committer). Commits created by merge, rebase or cherry-pick get the identity from the environment but are not cleaned.
- Recovery and ownership: src/shared/commitIdentity.ts, src/main/services/wot/commitCredits.ts, resources/wot/git-guard.cjs, src/renderer/features/team/commitIdentityPrompt.ts.
- Implementation / validation / outcome: Written / unit and e2e tests / not yet tried with real agents.
- Result acceptance: Pending user feedback.
- Learning: Environment variables beat git config, so identity can be set per terminal without touching any config file.

### git.cmd hands every command to the guard
- Scope and goal: Bug found while testing the gh guard. From PowerShell or cmd, a git command with an odd number of quotes skipped the git guard: the batch `for %%a in (%*)` loop ran zero times, so `git.cmd` fell through to the real git. Every multi-line `git commit -m` hits this, because Windows cuts the command at the line break inside the quotes, and the commit also lost its later lines.
- Choice and authority: Agent-selected fix. `git.cmd` no longer parses anything; it saves `%CMDCMDLINE%` with delayed expansion and runs `git-guard.cjs`, which checks the words with real argument parsing (the same list as `guard/git`), runs the rest straight away without asking O-BROS, and refuses a command Windows cut.
- Evidence: e2e/gitGuard.e2e.ts sends a multi-line commit and a commit with an odd quote from an agent with Never allow; both are refused. Before the fix the multi-line commit was made.
- Alternatives and sacrifice: Detecting odd quotes or line breaks in batch was rejected as fragile. Every git command in PowerShell and cmd now starts Electron as Node first, about 100 ms. Git Bash, macOS and Linux keep the shell wrapper and stay fast.
- Residual risk/debt: A carriage return without a line feed is dropped by cmd.exe and cannot be seen afterwards.
- Recovery and ownership: resources/wot/guard/git.cmd, resources/wot/git-guard.cjs.
- Implementation / validation / outcome: Written / e2e / fixed.
- Result acceptance: Pending user feedback.
- Learning: Never let a batch file decide on security from `%*`; quotes in the arguments change how cmd.exe parses the decision itself.

### Guard gh and glab like git
- Scope and goal: User-requested ("it depends the user, what they want so it will be optional"). The Integrations page invites installing gh and glab, which act on GitHub and GitLab as the user and were not covered by the git guard.
- Choice and authority: Agent-selected mechanism, user-chosen to be optional. Wrappers in `resources/wot/host-guard` send every gh and glab call to `host-guard.cjs`; main classifies it (`src/shared/hostGuard.ts`), finds the caller, and the renderer applies a separate policy with the git choices (Never allow, Ask me, Allow). Default Ask me, because Never allow would break agents that already open pull requests, and Allow would keep the gap. Credit lines follow the existing co-author switch.
- Evidence: hostGuard.test.ts, agentGitPolicy.test.ts; e2e/hostGuard.e2e.ts runs a compiled fake gh.exe through the wrappers from an agent and a plain terminal, and checks asking, refusing, credit removal from a body file, the Never allow setting and the line-break refusal.
- Alternatives and sacrifice: Checking the words in the wrapper like git was rejected; gh commands need the group and verb, so every call costs one start of Electron as Node (about 100 ms). A `.ps1` wrapper would keep multi-line text in PowerShell but fails under the default execution policy, and setting `PSExecutionPolicyPreference` would weaken the user's PowerShell. Running a real `.cmd` gh was rejected because its arguments would pass through cmd.exe.
- Residual risk/debt: Not a sandbox: gh by full path, curl with a token, or a gh alias the user made earlier get around it. The wrapper is on PATH even when gh is missing, so `where gh` finds it; running it says gh is not installed. In PowerShell and cmd, text with a line break must go through a file. A `--body-file -` (standard input) is not cleaned.
- Recovery and ownership: src/shared/hostGuard.ts, src/main/services/wot/hostDecision.ts, src/renderer/features/team/confirmAgentHost.ts, resources/wot/host-guard/*, resources/wot/host-guard.cjs.
- Implementation / validation / outcome: Written / unit and e2e tests / not yet tried with real agents.
- Result acceptance: Pending user feedback.
- Learning: A `.cmd` wrapper silently cuts arguments at the first line break; `%CMDCMDLINE%` still has the whole line, so the cut can be detected.

### Keep agents out of the GitHub history
- Scope and goal: User-requested. No agent may appear as author, committer, co-author or branch name in what reaches GitHub.
- Choice and authority: Agent-selected mechanism. The git guard is now on PATH in every O-BROS terminal. The wrappers only hand commit-related commands to the guard (commit, push, branch, checkout, switch, worktree, merge, cherry-pick, revert, rebase, am, pull); everything else goes straight to git. For those, the main process walks the parent processes of the guard and treats the command as an agent's if one of them is a known agent program (agent buttons, the built-in list and the ACP registry; runtimes such as node are ignored, and only the program and script path are looked at, never later arguments). Agent commands get the user's identity and lose --author; single-commit commands lose agent credit lines. Before any push, the commits that would be pushed are scanned (src/shared/agentTraces.ts) and the user is asked if one mentions an agent; the Push button does the same.
- Evidence: agentTraces.test.ts, agentCaller.test.ts, gitGuard.test.ts; e2e/agentHistory.e2e.ts starts a fake claude-code script by hand in a plain terminal, checks its commit is asked about and rewritten, checks the user's own commit is untouched, and checks that a push with an agent co-author is stopped.
- Alternatives and sacrifice: A pre-push hook was rejected because it changes repository configuration and only works for pushes. Reading the process table costs about a second on Windows, so it happens only for the commands above.
- Residual risk/debt: Still not a sandbox (git by full path). Pushes made outside O-BROS are not checked. Rebased or cherry-picked commits keep their old messages, but the push check catches leftover credits. Detecting an agent depends on its program or script path containing the agent's name.
- Recovery and ownership: src/main/services/wot/{agentCaller,agentCatalog,gitDecision,pushTraces}.ts, src/shared/agentTraces.ts, resources/wot/guard/*.
- Implementation / validation / outcome: Written / unit and e2e tests / not yet tried with real agents.
- Result acceptance: Pending user feedback.
- Learning: Ask "which program started this command?" instead of "which terminal is it in?".

### Agents come from data, not code
- Scope and goal: User-requested. No hardcoded agent list; production-ready behaviour offline and online.
- Choice and authority: Agent-selected. The ACP registry is the source of agents (names, descriptions, launch commands, icons). It is fetched at most once an hour, saved to the user-data folder, and a snapshot ships in resources/agents for a first start without network. resources/agents/cli-commands.json maps registry ids to terminal commands where the registry only describes an ACP adapter, and resources/agents/skill-folders.json says where agents read skills. Icons are fetched only from cdn.agentclientprotocol.com over HTTPS, limited to 64 KB, cached on disk and shown as a CSS mask, so they follow the theme and no SVG code runs.
- Evidence: acpRegistry.test.ts, skillFolders.test.ts, teamAgents.test.ts; the Settings pages were checked against the live registry.
- Alternatives and sacrifice: Inline SVG would allow coloured icons but needs a sanitizer; a mask keeps them single-colour, which matches the design.
- Residual risk/debt: The two data files still need an edit when an agent changes its command name or skill folder. Agent names that are also people's names are only treated as an agent when the whole author name matches.
- Recovery and ownership: src/main/services/agents/*, resources/agents/*, src/shared/acpRegistry.ts, src/shared/skillFolders.ts.
- Implementation / validation / outcome: Written / unit tests and screenshots / not yet released.
- Result acceptance: Pending user feedback.
- Learning: Keep facts about other products in data files that can change without a code change.

### Memory: terminals drawn without the GPU by default
- Scope and goal: User-requested. Lower memory use.
- Choice and authority: Agent-selected after measuring with app.getAppMetrics(): idle 378 MB; four terminals 546 MB with WebGL (GPU process 105 → 197 MB) and 432 MB without it. WebGL is now a setting, off by default. electron-updater loads on first use, the process table is polled every 60 seconds and not while hidden, and spell checking is off.
- Evidence: Measurements above, taken with the e2e harness on this machine.
- Alternatives and sacrifice: Running the network service in the main process was not done (unsupported flag). The DOM renderer is slower for very heavy output, which is why the setting exists.
- Residual risk/debt: The main process (about 120 MB) is mostly Electron's own baseline.
- Recovery and ownership: src/renderer/features/terminal/TerminalView.tsx, src/main/services/updater/appUpdater.ts.
- Implementation / validation / outcome: Written / measured / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Measure per process before optimising; the GPU process was the one that grew.

### Terminals drawn with the GPU by default again
- Scope and goal: User-reported. Agent screens looked broken: horizontal rules were dashed and block-character logos (Claude Code's) had gaps and colour fringes.
- Choice and authority: User-directed (the user asked for a smooth terminal), replacing "Memory: terminals drawn without the GPU by default". The WebGL renderer is on unless the user turned it off; a saved "false" is kept.
- Evidence: xterm.js documents that customGlyphs (box-drawing and block characters drawn to fill the cell) "doesn't work with the DOM renderer". Screenshots of the same text: DOM renderer ragged with gaps, WebGL clean. Private memory with one terminal on screen: GPU process 68 to 102 MB, window 62 to 69 MB. WebGL is already disposed for terminals that are not on screen.
- Alternatives and sacrifice: Keeping the DOM renderer with a line height of 1 would close vertical gaps but not the dashed lines or fringes. About 40 MB more for each terminal on screen.
- Residual risk/debt: Machines without WebGL keep the DOM renderer and its gaps; the creation of the WebGL addon already falls back.
- Recovery and ownership: src/renderer/state/terminalSettingsStore.ts, src/renderer/features/terminal/TerminalView.tsx.
- Implementation / validation / outcome: Written / screenshots and memory measured / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Check what a renderer cannot draw before trading it for memory.

### One PowerShell kept open for process scans
- Scope and goal: User-requested performance pass. Lower the CPU cost of reading the process table on Windows.
- Choice and authority: Agent-selected after measuring. readProcessTable sends its query to one PowerShell started with -Command - and reads until an end mark (src/main/services/resources/warmPowerShell.ts). Queries are queued one at a time, time out after 20 seconds (the shell is then restarted), and the shell closes 15 seconds after the last query and when O-BROS quits.
- Evidence: With the Activity monitor open and two terminals, O-BROS started 8 PowerShell processes in 30 seconds, each about 640 ms of CPU and 1.2 seconds of wall time. A kept-open shell answers in about 100 ms and used 500 ms of CPU in the same 30 seconds; no PowerShell was started during the window, and the shell was gone 20 seconds after leaving the page.
- Alternatives and sacrifice: A native process-list package needs node-gyp (not allowed here); wmic is no longer installed by default; tasklist and Get-Process lack the parent process. The open shell holds about 86 MB of private memory while views are refreshing.
- Residual risk/debt: Scans that run less often than every 15 seconds (agent watch every 20 seconds) still start a new shell each time.
- Recovery and ownership: src/main/services/resources/warmPowerShell.ts, src/main/services/resources/processTable.ts.
- Implementation / validation / outcome: Written / measured with an e2e harness / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Starting a runtime costs far more than the query it runs; keep it warm only while something polls.

### Agent logos ship as a data pack
- Scope and goal: User-requested. Show each detected agent with its original logo and colours.
- Choice and authority: Agent-selected. Colored SVG logos from @lobehub/icons-static-svg 1.95.1 (MIT) are stored in resources/agents/logos with an index.json that maps the typed command to a file and a style (color or mono). Colour logos render as images; single-colour logos render as a CSS mask in the interface colour so they stay visible on the dark background. Agents missing from the pack fall back to the ACP registry icon, then a generic icon.
- Evidence: agentLogos.test.ts; every agent installed on this machine resolved to a logo (claude, codex, gemini, opencode, cline, kilo, cursor-agent, and droid through the registry); screenshots of Projects and Settings.
- Alternatives and sacrifice: Fetching favicons from agent websites was rejected after testing: openai.com and chatgpt.com answer 403, others have no favicon at the usual path, and it would add requests to many websites. The ACP registry icons are single-colour by design.
- Residual risk/debt: The logos are trademarks of their owners, used only to identify each tool. New agents need a file and an index line to get a colour logo.
- Recovery and ownership: resources/agents/logos/*, src/main/services/agents/agentLogos.ts, src/renderer/ui/organisms/AgentIcon.tsx.
- Implementation / validation / outcome: Written / unit test, probe and screenshots / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Do not reuse a class name for two different elements; the wrapper picked up the mask styles.

### Team member conversations are tracked by session ID
- Scope and goal: User-requested. Let the user find and delete the conversations wot team members had, and explain other agents' history folders.
- Choice and authority: Agent-selected. A Claude member is started with `claude --session-id <uuid>`, so its conversation is known exactly. Codex has no such flag, so a Codex member is matched by folder, a start time after the summon, and the first 30 characters of the task wot typed in; a matched session is claimed so it is never counted twice. Records live in team-sessions.json. Other agents' history folders come from resources/agents/history-folders.json and are only opened, never deleted.
- Evidence: teamSessions.test.ts, historyFolders.test.ts, teamChats.e2e.ts with a fake codex that writes a real rollout file; `claude --help` lists --session-id; the folders were checked on this machine (OpenCode 1.3 GB, auth.json next to its database).
- Alternatives and sacrifice: Deleting other agents' history was rejected: OpenCode and Kilo keep logins next to their databases and the formats are not documented. A Codex member summoned without a task is not marked.
- Residual risk/debt: A Codex session the user starts in the same folder, after the summon, with the same first 30 characters would be claimed by the member. Records older than a day stop being matched.
- Recovery and ownership: src/main/services/wot/teamSessions.ts, src/shared/teamSessions.ts, src/main/services/storage/dataLocations.ts.
- Implementation / validation / outcome: Written / unit and e2e / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: A CLI flag that fixes the ID beats any matching rule; check --help first.

### Memory: measured, no leak, most of it is Electron itself
- Scope and goal: User-requested. Find leaks and lower memory.
- Choice and authority: Agent-selected. A soak test (e2e/memory.e2e.ts) opens and closes six terminals four times with garbage collection forced and fails if the renderer or main heap keeps growing. Settings, Changes, History, the Activity monitor and the WebGL addon load on demand.
- Evidence: Ten cycles: app RAM steady at about 410 MB, renderer heap flat at 9.0 MB, main heap at 7.6 MB. Startup bundle 1,649 KB to 1,260 KB. Idle by process: main 125 MB (88 private), GPU 104 (60), window 98 (43), network 46 (12); total working set about 370 MB, private about 203 MB. Lazy loading lowered the renderer heap at start from 6.4 to 5.9 MB and did not change RAM measurably.
- Alternatives and sacrifice: Turning off hardware acceleration would shrink the GPU process but make scrolling and animation slower; not done without the user deciding.
- Residual risk/debt: The status bar shows working set, which counts shared Chromium libraries once per process and so overstates real use.
- Recovery and ownership: e2e/memory.e2e.ts, src/renderer/shell/MainArea.tsx, src/renderer/shell/SidePanel.tsx, src/renderer/features/terminal/TerminalView.tsx.
- Implementation / validation / outcome: Written / soak test and bundle map / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Measure per process before optimising code; in Electron most memory belongs to the runtime.

### Memory shown as private bytes, graphics card optional
- Scope and goal: User-requested follow-up to the memory measurement.
- Choice and authority: User-approved. Every memory figure shows private bytes, the memory a process uses by itself, instead of the working set, which counts shared Chromium libraries once per process. Hardware acceleration can be turned off in Settings → Storage and memory; it is read from settings.json before the app starts and needs a restart.
- Evidence: hardwareAcceleration.e2e.ts: private memory at rest 202 MB with the graphics card (GPU process 60 MB) and 167 MB without it (GPU process 23 MB).
- Alternatives and sacrifice: Hardware acceleration stays on by default because scrolling and animations are smoother.
- Residual risk/debt: Private bytes on macOS and Linux come from the resident size, which still includes some shared pages.
- Recovery and ownership: src/main/settings.ts, src/main/index.ts, src/renderer/features/settings/HardwareAccelerationSetting.tsx.
- Implementation / validation / outcome: Written / e2e with measurement / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Quote a saving only after measuring it; the guess of 40 to 60 MB was 37 MB in practice.

### Code intelligence through language servers the user already has
- Scope and goal: User-requested. Real IntelliSense, detected automatically, with the option to give an own command; snippets removed.
- Choice and authority: User-directed approach, agent-selected design. @codemirror/lsp-client in the editor; servers run in the main process (one per server and workspace folder, found in node_modules/.bin or on the PATH, from resources/agents/language-servers.json) and talk to the editor over IPC with LSP framing. The workspace folder is the nearest folder with a project marker, never above the opened project folder. Server diagnostics and oxlint share one diagnostics board so neither overwrites the other. Hover HTML from servers goes through an allowlist sanitizer. F2 stays "select all occurrences", so rename is not bound. Custom commands are not part of settings backups.
- Evidence: languageServer.e2e.ts with the real typescript-language-server: type error after about 3 s, hover signature, member completion (toUpperCase), running list; unit tests for framing, file URIs, server choice and the HTML rules.
- Alternatives and sacrifice: Bundling servers was rejected (size, and the user's own versions match their projects). Rename symbol is left unbound until a free shortcut is chosen.
- Residual risk/debt: If O-BROS is killed without quitting, a server may outlive it until its input pipe closes. Server memory is not yet counted in the Resource Manager.
- Recovery and ownership: src/main/services/languageServers/*, src/renderer/features/editor/languageServer/*, src/renderer/features/settings/LanguageServersPage.tsx.
- Implementation / validation / outcome: Written / unit and e2e / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Two features that both call setDiagnostics replace each other's results; keep one owner.

### Custom providers with an encrypted key
- Scope and goal: User-requested. Save own model endpoints (name, protocol, URL, model ID, context and output tokens, API key), export them with the settings, and start agents with them.
- Choice and authority: User-directed (asked: start agents with it; key encrypted, never exported). Provider details live in localStorage (`o-bros.customProviders`, part of the backup); keys live in `provider-keys.json`, encrypted with Electron safeStorage, readable only by the main process. An agent button carries a providerId; when its terminal starts, the main process adds the environment variables for the provider's protocol.
- Evidence: customProviders.e2e.ts starts a shell agent with a provider and checks the variables it receives, that the key file and localStorage hold no plain key, and that the window never shows it; unit tests for parsing, validation and the variables.
- Alternatives and sacrifice: Writing each agent's own config file was rejected (it edits files that belong to the agents). Only environment variables are used, so agents that read neither the Anthropic nor the OpenAI variables are not affected. The context window has no standard variable and is kept for reference.
- Residual risk/debt: The key is visible to any program the agent itself starts, as any environment variable is.
- Recovery and ownership: src/shared/customProviders.ts, src/main/services/customProviders/providerKeys.ts, src/renderer/state/customProvidersStore.ts, src/renderer/features/settings/providers/*.
- Implementation / validation / outcome: Written / unit and e2e / pending user feedback.
- Result acceptance: Pending user feedback.
- Learning: Keep secrets on the side that uses them; the window only needs to know that a key exists.

### The Git page keeps its own repository
- Scope and goal: Let the user look at any repository from the Changes panel. Before, it only showed the selected project, which follows the active terminal, and opening a repository from its list moved the Projects selection and hid that project's terminal tabs.
- Choice and authority: User-requested ("it only open the directory/folder that user currently work on terminal"). The design was delegated to the agent. `gitRepositoryStore.ts` holds a pinned repository; when nothing is pinned, the page follows the selected project as before. A switcher at the top of the side panel lists the repositories of every project folder plus **Follow project**. The Changes views and the command palette's git commands read the same path. The old `repositoryOriginStore.ts` was merged into it.
- Evidence: e2e/git.e2e.ts "switches the Git page to any repository without changing the selected project" checks the title bar keeps the project while the page shows another repository, and that Follow project returns. All git, conflict and palette e2e tests and `npm run check` pass. Screenshots were reviewed.
- Alternatives and sacrifice: Only filling the empty side panel was rejected because picking a repository would still move the Projects selection and hide tabs. Once a repository is picked, the page stays on it when you switch terminals; Follow project undoes that.
- Residual risk/debt: The switcher lists only repositories inside project folders, up to three levels deep and 100 per folder (`repositoryFinder.ts`), and scans each project folder in the background each time the Changes page opens (a whole drive such as C: took about 5 seconds for 25,000 folders); the menu waits only if that scan has not finished. The pin is not saved across restarts.
- Mitigation and revisit trigger: Revisit if users expect the pin to survive a restart, if opening the switcher feels slow on a large drive, or if users expect the page to jump back to the project when they switch terminals.
- Recovery and ownership: src/renderer/state/gitRepositoryStore.ts, src/renderer/features/changes/RepositorySwitcher.tsx.
- Implementation / validation / outcome: Written / e2e and unit tests pass / not yet used by the user.
- Result acceptance: Pending user feedback.
- Learning: A page that browses things should own its selection instead of borrowing a global one.

### Users choose where agent conversations are saved
- Scope and goal: Agent conversations filled the user's system drive (C: had 6 GB free; Codex sessions alone were 2.75 GB). The user asked for a built-in way to control where conversations are saved.
- Choice and authority: User-selected from three options (move to a folder, copy into an O-BROS archive, not now). Settings → Storage and memory → Where conversations are saved keeps a chosen folder in `settings.json`. Move puts a conversation-only folder into `<chosen>/<agent>` and leaves a junction (Windows) or symlink, so agents, History and resume keep their paths. This adds an exception to the read-only rule in AGENTS.md.
- Evidence: folderMove.test.ts covers move, writing through the link, move back, and refusals that leave files untouched (target with files, target inside the source, already moved, never moved). e2e/conversationFolder.e2e.ts moves a Cline folder through the real UI and back and checks OpenCode stays unmovable. A manual junction test across C: and E: worked. `npm run check` passes.
- Alternatives and sacrifice: An O-BROS archive was rejected because agents would still write to the full drive, so it doubles space instead of freeing it. Setting CLAUDE_CONFIG_DIR or CODEX_HOME was rejected because it moves logins and is how O-BROS switches accounts. OpenCode and Kilo cannot be moved because their login shares the folder.
- Residual risk/debt: The "agent is running" check matches process names, so an agent started under another name is missed; the rename step only catches files held open at that moment. A network drive cannot hold a junction, which makes the move fail and roll back. Codex sessions are moved per account folder, not Orca's private Codex home.
- Mitigation and revisit trigger: Revisit if a user reports an agent losing a conversation during a move, if an agent changes where it saves conversations, or if users want a whole agent folder moved.
- Recovery and ownership: src/main/services/storage/folderMove.ts, src/main/services/storage/conversationFolders.ts, src/renderer/features/settings/ConversationFolderSection.tsx. Move back undoes a move.
- Implementation / validation / outcome: Written / unit and e2e tests pass / not yet used on the user's real folders.
- Result acceptance: Pending user feedback.
- Learning: Freeing a drive means moving the data the tools write, not copying it; a link keeps every tool's path working.

### Panels refresh themselves without file watchers
- Scope and goal: The user asked for the app to be dynamic. The Git page, the file tree and the Projects list loaded once and missed what agents and terminals changed until the user navigated away or restarted. Repositories deeper than 3 levels were never found.
- Choice and authority: The user picked which parts update (Git page and repository list, file tree and Projects, deeper search; not History). `useLiveRefresh` re-reads the panel on screen every 4 seconds and on window focus, and pauses while the window is hidden. Stores skip the update when the result is unchanged, so nothing re-renders or flickers and selections stay. History and the graph reload on a key of current commit, branch, upstream and ahead and behind (`refsKey.ts`), using the `# branch.oid` line git status already returns. Repository scans run on focus only and share a running scan. Search depth is a setting from 1 to 6 (default 3) with a 20-second limit per search.
- Evidence: e2e/liveRefresh.e2e.ts changes files, commits, creates folders and switches branches outside the app and sees each appear without navigation; it also finds a 5-level-deep repository after raising the depth. repositoryFinder.test.ts covers the depth; gitStatusParser.test.ts covers the commit hash. `npm run check` passes.
- Alternatives and sacrifice: File system watchers would update instantly but hold handles and memory per folder, and a watched drive root such as C: is expensive; the earlier "no file watcher" choice for low memory stays. Polling means a change appears up to 4 seconds late. Rescanning repositories on a timer was rejected because a whole drive takes about 5 seconds per scan.
- Residual risk/debt: Each refresh of the Git page runs git status and two git diff --numstat calls every 4 seconds while it is open; on a very large repository that is noticeable CPU. A diff whose file changed without changing its line counts is not reloaded until the selection changes.
- Mitigation and revisit trigger: Revisit if users report CPU use on large repositories (make the interval adaptive or skip numstat when status is unchanged), or ask for History to update live.
- Recovery and ownership: src/renderer/ui/helpers/useLiveRefresh.ts and its callers in ChangesPanel, FilesPanel and ProjectsPanel; src/renderer/features/changes/refsKey.ts; src/shared/repositorySearch.ts.
- Implementation / validation / outcome: Written / unit and e2e tests pass / not yet used day to day.
- Result acceptance: Pending user feedback.
- Learning: Polling only what is on screen, and skipping identical results, gives live panels at almost no cost.

### Keep development and the installed app apart, and harden the installed app
- Scope and goal: The user asked that the development session never reaches production and that the app and its architecture are safe in both.
- Choice and authority: User-requested; design delegated. `src/main/runMode.ts` decides "running from source" with `app.isPackaged` only. From source, O-BROS uses the `o-bros-dev` data folder, may load the dev server URL, and has DevTools, Reload and "Dev:" toasts. The installed app uses `o-bros`, always loads its built page, has `devTools: false`, and ships with fuses that ignore `NODE_OPTIONS` and `--inspect` and encrypt cookies. Every `ipcMain.handle` refuses senders other than the O-BROS page.
- Evidence: Audit of `window.ts`, `index.ts`, `applicationMenu.ts`, `handlerErrors.ts`, `electron-builder.yml`: the installed app honoured `ELECTRON_RENDERER_URL`, shared `%APPDATA%/o-bros` with `npm run dev`, and kept DevTools and Reload shortcuts. trustedSender.test.ts covers the sender check; the full e2e suite passes with the check on.
- Alternatives and sacrifice: Turning off the `runAsNode` fuse was rejected because wot, the git guard and the lint tools run `O-BROS.exe` as Node; replacing that with a bundled Node or utility processes is a larger change. Packing the app into an asar archive with integrity checks was left out because the wot scripts and the terminal module must stay real files; it needs its own packaging test. The first `npm run dev` after this change starts with an empty `o-bros-dev` folder.
- Residual risk/debt: `runAsNode` stays on, so the installed executable can be used as a Node interpreter by a program that already runs on the computer. `asar: false` means the installed files are not integrity-checked. The wot temp folder is shared between dev and the installed app.
- Mitigation and revisit trigger: Revisit when the app is code-signed (asar integrity becomes meaningful) or if wot moves to utility processes, then turn `runAsNode` off.
- Recovery and ownership: src/main/runMode.ts, src/main/ipc/trustedSender.ts, src/main/ipc/handlerErrors.ts, electron-builder.yml.
- Implementation / validation / outcome: Written / unit tests and the full e2e suite pass; the same fuses applied to a copy of Electron with @electron/fuses still run the wot CLI and git guard as Node, ignore NODE_OPTIONS, and the app ignores --inspect. Local packaging failed on this machine before the fuse step (antivirus locked default_app.asar, with or without fuses), so the installer itself was not built here / not yet released.
- Result acceptance: Pending user feedback.
- Learning: Decide dev versus production in one place, from a value the user's environment cannot change.

### Team members under their lead, agents run as the member's own process
- Scope and goal: The user found wot bugs while Claude led a Codex member (task typed into a bare shell and reported OK, unknown options ignored, long messages not submitted, Codex unable to start or write files) and asked for members to live on the Projects page, nested under the terminal that summoned them, with a confirmation before Stop.
- Choice and authority: User-requested; the user chose the member view in the main area under the tab bar and keeping the rail icon as a shortcut. Member terminals run the agent as the shell's single command; terminals start from a cleaned environment; `wot spawn` takes `--cwd` and `-- <agent options>` and refuses unknown options; typing waits for the pasted text to settle and presses Enter again only when the agent shows no continuous output and no question; a drive-root folder triggers a warning.
- Evidence: Reproduced with real Codex 0.163.0 in an O-BROS copy started from an Orca terminal: "failed to open daemon process: Access is denied" and the task typed into PowerShell, in both E:\ and E:\PersonalRepo; `codex doctor` showed CODEX_HOME pointing at Orca's folder. After the fixes Codex answered READY in both folders. A 3,389-character message stayed as "[Pasted Content]" with one Enter; output sampling showed 1 of 30 ticks after the first Enter and 22 after the second, which answered LONGOK. `codex sandbox` wrote a file in a subfolder but failed in E:\ ("setup refresh had errors"). e2e/teamFailures.e2e.ts fails without the direct-start change and passes with it; the full suite passes.
- Alternatives and sacrifice: Checking the process tree for the agent instead of running it directly was rejected as slower and agent-specific. Refusing drive roots was rejected because Claude works there. A user who typed a different agent into a member's shell after a failure can no longer do that; the lead passes options with `--` instead. Removing CODEX_HOME and CLAUDE_CONFIG_DIR means a value set globally by the user is ignored in O-BROS terminals; O-BROS already treats ~/.codex and ~/.claude as the default account everywhere else.
- Residual risk/debt: The second Enter assumes a working agent keeps drawing for 3 seconds; an agent that answers silently and instantly gets one extra empty Enter, which Codex and Claude ignore. `wot read` output shows box-drawing characters wrongly when a lead runs it through Windows PowerShell 5.1, which decodes it with the old console code page. Only `ORCA_` is listed as another terminal app's prefix.
- Mitigation and revisit trigger: Revisit if an agent reacts to an empty Enter, if another terminal app leaks agent homes into O-BROS, or if users want members as tabs.
- Recovery and ownership: src/main/services/ptyManager.ts, src/shared/terminalEnvironment.ts, src/shared/shellCommand.ts, src/main/services/wot/teamMembers.ts, src/main/services/wot/memberSpawn.ts, resources/wot/wot-cli.cjs, resources/wot/SKILL.md, src/renderer/features/projects/SessionMembers.tsx, src/renderer/features/team/TeamMemberViews.tsx.
- Implementation / validation / outcome: Written / unit tests, full e2e and real Codex runs pass / not yet used by the user.
- Result acceptance: Pending user feedback.
- Learning: Reproduce agent bugs with the real agent before fixing; two of the four bugs the lead reported had different causes than it guessed.

### Universal history step 1 and a self-explaining Storage page
- Scope and goal: The user wants conversations from any agent kept in one O-BROS folder they control (`<agent>-resume` folders), as the base for continuing a chat with another agent, and asked for the Storage and memory page to say what each action does and what it costs, because even they found it confusing.
- Choice and authority: User-requested; the user delegated design. O-BROS saves a compact JSON copy (user and assistant text only) of each Claude and Codex transcript into `o-bros-history/<agent>-resume`, re-reading only transcripts whose modified time changed, every minute and on Save now. The folder defaults to the user-data folder and has a single Move… action (copy, verify, switch, remove old); a separate "Change folder" was left out because it would split the history in two places. Keep periods (30, 90, 365 days) delete only O-BROS copies and ask first. The page is ordered overview → safe cleanup → conversations → memory → reference, and every action shows a Safe, Can undo or Permanent label plus an "If you press …" line.
- Evidence: historySync.test.ts covers saving per agent folder, skipping unchanged and empty conversations, keep periods, pruning and measuring. e2e/universalHistory.e2e.ts saves fake Codex conversations, moves the folder and keeps 30 days through the real page. On the user's real data the first save of 176 conversations took 16 seconds and produced 9.4 MB from about 3 GB of transcripts; the next save took under a second. Existing storage e2e tests pass with the new page.
- Alternatives and sacrifice: Copying full transcripts was rejected because it would double several GB on a nearly full drive. Recording other agents from the terminal screen and the Continue with… handoff are later steps; today only Claude and Codex are saved, and the page says so.
- Residual risk/debt: The copies can contain secrets the user typed; they stay local and the privacy page says so. A first save over thousands of very large transcripts can take minutes of background reading. The disk overview measures folder sizes each time the page is measured, which can take a few seconds on large agent folders.
- Mitigation and revisit trigger: Revisit when building Continue with… (thread links in the records), if the first save is slow for a user, or if users want the copy to include tool output.
- Recovery and ownership: src/main/services/universalHistory/, src/shared/universalHistory.ts, src/main/services/storage/diskOverview.ts, src/main/services/storage/driveSpace.ts, src/renderer/features/settings/StoragePage.tsx and its sections, src/renderer/features/settings/SafetyLabel.tsx.
- Implementation / validation / outcome: Written / unit, e2e and a real-data run / not yet used day to day.
- Result acceptance: Pending user feedback.
- Learning: A settings page that can delete things should say the consequence on the button's own row, not in a paragraph above it.
- Update 2026-10-24: The user still found the page confusing. It now opens with four overview tiles (fullest drive, kept by O-BROS and agents, safe to free, memory), the "If you press …" lines moved into each button's tooltip, conversation deletes became one row per agent with an age picker (90+ days chosen first), the copy was cut by about half, and the folder reference list is folded. Sacrifice: the consequence is no longer visible without hovering; every Can undo and Permanent action still explains itself in its confirmation, and the Safe, Can undo and Permanent chips stay on the rows. Revisit if users delete something by surprise.

### Colors for any language from CodeMirror's language list

- Scope and goal: The user wants syntax colors to work for any framework or language, not a fixed list.
- Choice and authority: User-requested. An earlier attempt with downloadable executable packs was reverted at the user's choice, because it removed the built-in colors and let a pack run code with the app bridge. Built-in languages stay first (they carry lint and format). Then `@codemirror/language-data` (official, pure JavaScript, no install scripts) matches about 140 more by file name or extension and loads each parser only when a file opens. Then the first line: a `#!` line names its interpreter, and a file starting with `<` opens as HTML. Svelte and Astro use the HTML parser, with TypeScript scripts and SCSS, Less and PostCSS styles read as CSS. One "Every other language" switch covers the catalog.
- Evidence: languageRegistry.test.ts covers Vue, Shell, TOML, Dockerfile, Kotlin, shebang lines and markup; a real Svelte file was opened in the built app and its markup, TypeScript and SCSS were colored. npm audit reports 0 vulnerabilities after adding the package. The full unit (520) and e2e (64) suites pass.
- Alternatives and sacrifice: Downloadable packs (reverted, see above). A separate switch for each of 140 languages was left out; one switch covers them. Template blocks of frameworks without their own parser, such as Svelte's `{#if}`, stay plain inside the markup.
- Residual risk/debt: The package depends on every official CodeMirror language package, so `node_modules` grows; parsers are separate chunks, so the window only loads what it opens.
- Recovery and ownership: src/renderer/features/editor/languageRegistry.ts, languageFromContent.ts, src/renderer/features/settings/EditorSettingsPage.tsx.
- Result acceptance: Pending user feedback.

### Continue a conversation in another agent (universal history step 2)
- Scope and goal: When an agent hits its limit, the user wants another agent to continue without starting from zero, and the conversations to be tracked as one thread across agents.
- Choice and authority: User-requested; design delegated ("you as the agent ... know what is best"). Agents cannot share memory, so O-BROS gives the new agent a handoff as its first message, built without a model from the universal history: marker line, agents, folder, paths of the full copies, conversation (goal with its heading, newest 60% of the budget, then the user's older requests), uncommitted git changes, and the next step, within about 24,000 characters. Threads live in `threads.json`; Claude parts are linked exactly with `--session-id`, Codex parts by folder, start time and the marker (reusing the team-session matcher). Entry points: History row and conversation view (Continue with…) and the tab menu of a Claude or Codex terminal (Continue in another agent…). Typing reuses the wot submit logic, moved to `terminalTyping.ts`.
- Evidence: handoff.test.ts and historyThreads.test.ts; e2e/continueConversation.e2e.ts continues from History into a fake agent, links a continued Codex conversation into the thread by its marker, and continues a running Codex tab from its tab menu. A real 1,500-line conversation first gave a 24,130-character handoff with one user request (newest-first filled it with agent progress lines and dropped the goal's heading); after reserving room for notes and adding the user's older requests it gave 17,668 characters with 35 requests and the heading.
- Alternatives and sacrifice: Writing the handoff to a file and asking the agent to read it was rejected because agents ask permission to read outside the project, and a sandbox may refuse. Summarising with a model was rejected because it would not work after a limit and costs usage. The new agent gets what was said, not the old agent's tool results; it re-reads files itself. Other agents can continue but cannot yet be a source.
- Residual risk/debt: The handoff carries whatever the user typed, including pasted secrets. An agent tab started by typing the agent's name in a plain terminal has no tab menu entry; use History. Matching a Codex part depends on the marker being the first user message.
- Mitigation and revisit trigger: Revisit with step 3 (readers for more agents, a history command agents can call), if users want secrets masked in handoffs, or if an agent rewrites the first message.
- Recovery and ownership: src/shared/handoff.ts, src/shared/historyThreads.ts, src/main/services/universalHistory/continuation.ts, src/main/services/terminalTyping.ts, src/renderer/features/history/continueWithAgent.ts, ContinueButton.tsx, ThreadChip.tsx, continueFromTab.ts.
- Implementation / validation / outcome: Written / unit, e2e and a real-data run / not yet used day to day.
- Result acceptance: Pending user feedback.
- Learning: Test a summariser on a real long conversation; a newest-first budget silently drops the user's requests when agents talk in many short lines.
### Team members run task by task instead of on a typed-into screen

- Scope and goal: The user kept hitting wot bugs and asked what the best practice is. Tasks left unsent, false "finished", and answers scraped from a screen all came from driving each agent's interactive interface by typing and guessing from its output.
- Choice and authority: Agent-recommended, user-approved. For agents with a non-interactive mode (`src/shared/headlessAgents.ts`: Claude, Codex, Gemini CLI, OpenCode), O-BROS starts one process per task with the prompt on stdin (`src/main/services/wot/memberRuns.ts`). The process ending means finished, its JSON output gives the answer and the session id, and the next task resumes that session. Readable progress is shown in the member's normal terminal view. Access is chosen at summon: read (default) or edit. The wot commands stay; this is still a skill plus CLI.
- Evidence: Real Codex 0.166.0 through the app on Windows: answered in 10 seconds, remembered the previous task on a follow-up, was refused a write with read access, created a file with edit access, ran git, and got GIT_BLOCKED from the guard on a commit inside its sandbox. Gemini CLI (not signed in) returned its real sign-in error as FAILED. PowerShell passes UTF-8 prompts on stdin to the child unchanged.
- Alternatives and sacrifice: Patching the screen heuristics was rejected because each fix covers one case and agents change their screens. ACP was left for later: it brings permission questions back, but not every agent has it natively. The user can no longer type into a running member or approve single actions; Ctrl+C stops the task and a follow-up continues the conversation.
- Residual risk/debt: Gemini's and OpenCode's successful output and Gemini's resume were written from documentation and help text, not from a successful real run, because they were not signed in or could not reach their provider. Real Claude Code 2.1.316 passed through the app: read, follow-up, refused write with read access, write with edit access, and no commit. Claude with edit access has no Bash, since it has no sandbox and nobody can answer a prompt. Gemini in a folder it does not trust overrides the approval mode. Cline refuses piped stdin, so it stays interactive.
- Mitigation and revisit trigger: Unknown output falls back to the progress log, `--interactive` is an escape hatch, and other agents keep the screen mode. Add an agent by adding an entry with a test. Revisit ACP if users want approvals during a task.
- Recovery and ownership: src/shared/headlessAgents.ts, src/main/services/wot/memberRuns.ts, src/main/services/wot/teamMembers.ts, src/main/services/wot/memberSpawn.ts, src/main/services/ptyManager.ts, resources/wot/wot-cli.cjs, resources/wot/SKILL.md, e2e/teamRuns.e2e.ts.
- Implementation / validation / outcome: Written / unit tests, e2e with a fake agent and real Codex runs pass / not yet used by the user.

### Ask before a folder's own settings can run programs

- Scope and goal: A break test showed that opening a folder ran code from it: git settings in `.git/config` (core.fsmonitor, diff.external, filters) through the automatic `git status`, and a language server in `node_modules/.bin`, which a plain `git clone` can carry.
- Choice and authority: User-approved. `runGit` refuses to run in a folder with risky git settings or hooks until the user trusts it, and the language server catalog ignores a project's own server until then. `src/main/services/folderTrust.ts` reads the files without running git, including worktree links and a folder that is itself a bare repository. Trust is kept in `settings.json` as `trustedFolders` and covers the folder and everything inside it.
- Evidence: e2e/folderTrust.e2e.ts plants the traps: nothing runs after "Keep it off", the Git panel works after "Trust this folder", and a normal repository is never asked about.
- Alternatives and sacrifice: Passing `-c core.fsmonitor=false` was rejected because filters and textconv cannot be listed in advance and Git LFS needs them. Never using a project's own language server was rejected because it leaves the git route open. Folders with hooks or Husky get one extra question.
- Residual risk/debt: Terminals and agents are not limited: an agent or a command the user runs can still run the same code. Only `.git` is read, so settings that a global git config points at are the user's own.
- Mitigation and revisit trigger: Trust is taken back under Settings → Project folders → Trusted folders; a language server already running stays until it next restarts. Add new risky keys to `src/shared/gitConfigRisk.ts`.
- Recovery and ownership: src/shared/gitConfigRisk.ts, src/main/services/folderTrust.ts, src/main/services/gitRunner.ts, src/main/services/languageServers/languageServerCatalog.ts, src/renderer/features/trust/folderTrustPrompt.ts.
- Implementation / validation / outcome: Written / unit tests, e2e / not yet used by the user.

### The wot instructions come from the wot command, not the skill file

- Scope and goal: The development build and the installed 0.1.8 behaved completely differently with wot. Both install the skill into the same folders (`~/.agents/skills/wot`, `~/.claude/skills/wot`), so agents in the installed app read the 2.0.0 instructions written by the development build and called the 0.1.8 command, which refuses `--access` and has no task runs. This broke the rule that development and the installed app never share behaviour.
- Choice and authority: Agent-recommended, user-approved. `SKILL.md` (3.0.0) is a short stub that changes rarely: when to use wot, the three hard rules, what to do when wot is not available, and "run `wot guide`". `wot guide` prints `resources/wot/GUIDE.md`, which ships next to that copy of the command, so the instructions always match the wot in the terminal. If `wot guide` answers `Unknown command` (O-BROS 0.1.8 or older), the stub gives a basic flow made only of commands every version has. It stays a skill plus CLI.
- Evidence: The installed 0.1.8 in E:O-Bros ships skill 1.10.0 and a CLI without `--access`, `--interactive` or task runs; both skill folders held 2.0.0 written by the development build on 2026-11-01. The 0.1.8 CLI answers `ERROR: Unknown command "guide".`. `src/main/services/wot/wotGuide.test.ts` runs the command.
- Alternatives and sacrifice: A separate skill folder per build is impossible, because agent CLIs read only their own fixed skill folders. Keeping both versions in step by hand breaks on every release. The cost is one more command before the first summon, and the guide is printed into the agent's conversation instead of read as a file.
- Residual risk/debt: An agent that skips the stub's step 2 works from memory. The guide is plain ASCII because shells with an old code page garble other characters in printed output.
- Mitigation and revisit trigger: `wot status` reminds the lead to run `wot guide`. Revisit if agents ignore the step in practice.
- Recovery and ownership: resources/wot/SKILL.md, resources/wot/GUIDE.md, resources/wot/wot-cli.cjs, src/main/services/wot/wotGuide.test.ts.
- Implementation / validation / outcome: Written / unit tests and the old CLI checked by hand / not yet used by the user.

### Each terminal keeps its agent conversation, without agent hooks

- Scope and goal: After a restart, a terminal that ran an agent should come back to the conversation it had, as Orca does. Guessing "the newest conversation in this folder" picks the wrong one when two terminals use the same agent in one folder.
- Choice and authority: Agent-recommended, user-approved, with the user asking that agent flags are not hardcoded. `resources/agents/agent-sessions.json` lists per agent `startWithId`, `resume`, `continueLast` and the readable `transcripts` format. O-BROS starts an agent with an id it chooses when the agent supports it (Claude `--session-id`), and otherwise notes the conversation after each finished reply (`src/renderer/features/terminal/conversationPinning.ts`), keeping the one modified during that reply. The id is saved with the pane. Settings → Terminal → Agents after a restart: Ask (curtain), Resume automatically, or Plain terminal.
- Evidence: Orca on this computer writes hooks into ~/.claude/settings.json (15 entries), ~/.codex/hooks.json and ~/.gemini/settings.json, and receives each pane's session id over a local HTTP port. Flags checked with --help: Claude 2.1.318 (--session-id, --resume, --continue), Codex 0.166.0 (resume <id>, resume --last), Gemini 0.49.0 (--resume takes only "latest" or a number), OpenCode 2.1.3 (--continue). e2e/restoreCurtain.e2e.ts covers the saved id, Continue latest, automatic resume and the chosen id at launch.
- Alternatives and sacrifice: Hooks like Orca were rejected because O-BROS never edits agent CLI config (AGENTS.md) and would have to follow every agent's hook format. Agents with only continueLast continue their latest conversation, so two such terminals in one folder continue the same one.
- Residual risk/debt: Noting the conversation after a reply depends on the agent status reaching "done" and on the transcript file time; it is not covered by an end-to-end test with a real agent. OpenCode --session may take a chosen id, but its id format was not checked, so it is left out.
- Mitigation and revisit trigger: Add or fix an agent by editing the JSON after checking its --help. Revisit hooks if users ask for exact resume with agents O-BROS cannot read.
- Recovery and ownership: resources/agents/agent-sessions.json, src/shared/agentSessions.ts, src/renderer/state/restoreOffersStore.ts, src/renderer/features/terminal/RestoreCurtain.tsx, src/renderer/features/terminal/conversationPinning.ts, src/renderer/state/openTerminal.ts.
- Implementation / validation / outcome: Written / unit tests and e2e with fake agents / not yet used by the user.

## When the guard loses track of who ran a command, an agent in that terminal counts as the caller

Git Bash on Windows often ends a parent process before the guard runs, so the walk from the guard up to the agent stops early. The guard then took the agent's command for the user's.

- **Choice:** if the walk does not reach the terminal's own shell, look for an agent among that terminal's processes. If there is one, the command counts as its command; if not, it is the user's. Treating every broken walk as an agent was rejected, because it would stop the user's own Git Bash commands.
- **Evidence:** a throwaway test ran each command without the guard, as an agent and as the user. `e2e/gitGuard.e2e.ts` covers Git Bash, and `agentCaller.test.ts` covers the rule.
- **Risk:** a user's own Git Bash command counts as the agent's while an agent runs in the background of the same terminal. A command that outlives its agent is still taken for the user's.
- **Not solved:** the real git started directly never reaches the guard, including from Git for Windows' `bin\bash.exe`, which puts its own git first. A quick test of git hooks set through `GIT_CONFIG_*` stopped most of these, but not `push --no-verify` or `-c core.hooksPath`. Hooks must also keep the project's own hooks working, so this waits for the user's choice.

## OpenCode conversations are read from its database, read-only

OpenCode 2.x keeps every conversation in one SQLite database, `~/.local/share/opencode/opencode.db` (tables `session_v2` and `session_message`). Its older JSON folders under `storage/` and the older `session`, `message` and `part` tables stop being written after its migrations, so reading them would show only old conversations.

- **Choice:** read `session_v2` and `session_message` with `node:sqlite`, which ships with Electron's Node, so no package is added. The database is opened read-only for each read and closed again. Sizes and titles are cached per conversation by its update time, and long reads give the event loop a turn every few conversations, because `node:sqlite` is synchronous.
- **Not done:** O-BROS does not delete OpenCode conversations, copy them into the universal history, or continue them in another agent. Deleting would mean writing into another program's database; `opencode session delete` exists and could be offered later.
- **Risk:** OpenCode can change its tables again. Every read falls back to an empty result, so History then shows no OpenCode conversations rather than failing. Reconsider when OpenCode changes its storage or offers an export command for this.

## History reads agents through one reader interface, and each conversation says what it supports

History used to branch on agent names (`provider === 'opencode'`) in the main process and the UI. With Kilo, Pi, omp and Freebuff added that would spread further.

- **Choice:** every source implements `HistoryReader` (`src/main/services/sessions/historyReader.ts`): list candidates, read, search, and whether it owns a key. Transcript files (Claude, Codex, Pi, omp, Freebuff) share one reader built on `TranscriptFormat`, where each format declares its files, whether they only grow (`isAppendOnly`, used by the universal history) and whether O-BROS may delete them. OpenCode and Kilo share one database reader that understands both OpenCode table layouts. Each `SessionSummary` carries `abilities` (resume command from `agent-sessions.json`, can delete, can continue), and the renderer shows buttons from those instead of agent names.
- **Evidence:** Kilo's layout and path from kilo.ai's session-history docs; Pi's from its session-format docs and README; omp's path and `--session` from cmux's oh-my-pi docs; Freebuff's from its source (`config-dir.ts`, `project-files.ts`, `types/chat.ts`). None of these four were installed when this was written, so they are covered by tests with fake data only.
- **Risk:** a format change in one of these agents makes its rows disappear (readers fail quietly), not History fail. Reconsider a reader when a user reports missing conversations for that agent.

## Linting and formatting use the project's own tools

This replaces the bundled `oxlint` and `oxfmt`.

- **Choice:** user-directed. O-BROS runs ESLint, oxlint, Prettier or oxfmt only when a `package.json` between the file and the project folder lists it, it is installed there, and the folder is trusted. It ships none. The tool's own script runs through Electron as Node, so no `.cmd` file and no shell is involved.
- **Sacrifice:** projects without these tools get no linting or formatting. Errors from language servers still show.
- **Risk:** ESLint can be slow to start on every save. Reconsider a long-lived process if users notice it.

## Freezes are recorded before they are explained

The user sees freezes of a few seconds, likely when coming back to O-BROS while memory is low and the app is installed on a USB hard disk. That was not proven.

- **Choice:** a timer in the main process and one in the window write a line to the log when they stand still for more than a second. Little processor time during a long stop points to waiting for the disk or memory; a lot points to O-BROS itself.
- **Limit:** stops longer than a minute count as the computer sleeping and are not written.
