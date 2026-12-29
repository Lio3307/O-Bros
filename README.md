<p align="center">
  <img src="resources/logo.png" alt="O-BROS logo" width="140">
</p>

<h1 align="center">O-BROS</h1>

[![CI](https://github.com/Lio3307/O-Bros/actions/workflows/ci.yml/badge.svg)](https://github.com/Lio3307/O-Bros/actions/workflows/ci.yml)

A terminal-first desktop workspace for the **Claude** and **Codex** command-line tools.

o-bros puts real terminals, a code editor, git changes, session history and your usage limits in one window, and it keeps memory use low by doing most work only when you ask for it.

> **Status:** early version. Built and tested on Windows 11. macOS and Linux code paths exist but have not been tested. Installers are built by a release workflow once a version is published; until then you run it from source.

## Screenshots

![A lead agent with two team members nested under it in Projects](docs/images/workspace.png)

| Team member view | Continue in another agent |
|---|---|
| ![A team member showing its progress and finishing a task](docs/images/team.png) | ![A Codex conversation continued in Claude](docs/images/history.png) |

| Git changes, side by side | Storage you control |
|---|---|
| ![The Changes panel with a side-by-side diff](docs/images/changes.png) | ![Universal history in Storage and memory](docs/images/storage.png) |

| Editor with linting | Provider accounts |
|---|---|
| ![The code editor with indent guides and a type error](docs/images/editor.png) | ![Provider accounts settings](docs/images/settings.png) |

**Your picture:** your own image behind the app

![The editor over your own picture](docs/images/appearance.png)

## What you get

- **Real terminals** with tabs and splits (xterm.js and node-pty). Start `claude`, `codex` or a plain shell in any project folder.
- **Accounts and usage.** Shows every agent CLI you have installed and how it signs in (account or API key). Claude and Codex accounts can be switched, and their 5-hour and weekly usage shows in the status bar, along with Grok and ClinePass limits (see [which agents have a usage meter](#usage-meter-which-agents-show-plan-limits)).
- **Files and editor.** A file tree with a right-click menu, name and text search, quick open (`Ctrl+P`) and a CodeMirror editor with code intelligence from the language servers you have installed (completions, hover, errors, go to definition), linting and formatting for JavaScript and TypeScript, auto save and 14 languages.
- **Git changes.** Stage, unstage, discard and commit, switch branches, fetch, and read diffs.
- **Team of agents (wot).** Ask your agent to bring in another one by name ("ask gemini to review this"). It summons any agent CLI installed on your computer; members show under the terminal that summoned them in Projects, where you can watch and stop them.
- **Session history and Resume.** Browse, search and resume your Claude, Codex, Gemini CLI, OpenCode, Kilo, Pi, omp and Freebuff conversations, with only the actions each agent supports (other agents keep their own history).
- **Development helpers.** Run `package.json` scripts, see problems from the linter, see and stop listening ports, and see a dot on the tab when a long command finishes.
- **Resource Manager.** See how much memory and CPU each terminal and the app use.
- **Storage and memory.** One settings page that shows what is safe to clear (app cache, leftover temp files, terminal history, recent files) and clears it with a button.

## Which agents each feature supports

**In short:** terminals, the team of agents (wot), the agent monitor and the working / done / asking signs work with **any** agent CLI. **History, Resume, Delete, Continue in another agent and the universal history copy** work only with the agents in the first table below. **Switching between several accounts** works only with **Claude Code and Codex**. **Plan usage limits** are shown for **Claude Code, Codex, Grok and ClinePass (Cline)**. Every other agent shows only which login it uses (Settings → Provider accounts).

**Signs and notifications.** O-BROS reads the last lines of each agent's screen. The tab icon spins while the agent works, shows a check when it is done, and shows a **?** when it asks you something, such as approving a command or an edit. When you are not looking at that tab you also get a Windows notification (Settings → Terminal → Notify when finished). The notification says which agent, which terminal and which folder. Plain terminals never notify; their tab gets a dot when a command ran for 8 seconds or more or asks a yes / no question.

| Agent | Approval questions it recognises |
|---|---|
| Claude Code | `Do you want to proceed?`, `Do you want to make this edit…`, `Do you want to allow…`, `Esc to cancel` |
| Codex | `Would you like to run the following command?`, `…make the following edits?`, `…grant these permissions?`, `Yes, proceed` |
| Gemini CLI | `Apply this change?`, `Allow execution of…`, `Allow once`, also while its "Waiting for user confirmation" spinner moves |
| OpenCode, Kilo | `Permission required`, `Allow once` |
| Cline | `Approve tool call?`, `Waiting for approval` |
| Any other agent or command | `(y/n)`, `[y/n]`, `(yes/no)`, `Press Enter to continue` and the phrases above |

If your agent asks in other words, the tab shows a check instead of **?**; please open an issue with the exact text. The phrases are in `src/shared/waitingPrompt.ts`.

**History and more** need to read an agent's own files, so they work only with these agents:

| Agent | History: read and search | Resume | Delete from History | Continue in another agent | Universal history copy | Account switching |
|---|---|---|---|---|---|---|
| Claude Code | yes | yes | yes | yes | yes | yes |
| Codex | yes | yes | yes | yes | yes | yes |
| OpenCode | yes | yes | no, delete it in OpenCode | no | no | no |
| Kilo | yes | yes | no, delete it in Kilo | no | no | no |
| Pi | yes | yes | yes | yes | yes | no |
| oh-my-pi (omp) | yes | yes | yes | yes | yes | no |
| Freebuff | yes | no, use `/history` in Freebuff | no | yes | yes | no |
| Gemini CLI | yes | yes | yes | yes | yes | no |
| Any other agent | no, it keeps its own history | no | no | no | no | no |

Where each agent saves its conversations:

| Agent | Folder or file |
|---|---|
| Claude Code | `~/.claude/projects` (and `~/.claude-N` for extra accounts) |
| Codex | `~/.codex/sessions` (and `~/.codex-N`) |
| OpenCode | `~/.local/share/opencode/opencode.db` |
| Kilo | `~/.local/share/kilo/kilo.db`, or `KILO_DB` |
| Pi | `~/.pi/agent/sessions`, or `PI_CODING_AGENT_DIR` |
| oh-my-pi (omp) | `~/.omp/agent/sessions` |
| Freebuff | `~/.config/manicode/projects/<folder>/chats`, or `FREEBUFF_CONFIG_DIR` |
| Gemini CLI | `~/.gemini/tmp/<project>/chats`, or `GEMINI_CLI_HOME` in place of your home folder |

O-BROS only reads these. It never changes an agent's database, and Delete moves a conversation file to the Recycle Bin or Trash. Kilo, Pi, omp and Freebuff were added from their documentation and source, and Gemini CLI from the code of version 0.49.0; if one of them saves somewhere else on your computer, please open an issue.

To add an agent, see the `TranscriptFormat` and `HistoryReader` files in `src/main/services/sessions` and its flags in `resources/agents/agent-sessions.json`.

### Usage meter: which agents show plan limits

The meter at the bottom of the window shows how much of your plan you have used and when it resets. It works only for these agents:

| Agent | Limits shown | What you need |
|---|---|---|
| Claude Code | 5-hour and weekly | Signed in with a Pro, Max, Team or Enterprise plan. A login kept in the macOS Keychain cannot be read |
| Codex | 5-hour and weekly | Signed in with a ChatGPT plan, not an API key |
| Grok | The current period | Signed in with SuperGrok or X Premium (`grok login`) |
| Cline | 5-hour, weekly and monthly | Signed in to an account with ClinePass (`cline auth`) |

**No meter:** every other agent, including Gemini CLI, OpenCode, Kilo, Pi, omp and Freebuff. They still work normally in O-BROS. **API keys and custom providers** have no meter either, whichever agent uses them.

Settings → Agents → **Usage meter** turns each meter on or off. Open **Which agents are supported?** there to see this list, and why your other installed agents have no meter. Only the numbers the provider reports are shown, never an estimate, and they refresh every 5 minutes.

## Download

Installers for Windows, macOS and Linux are attached to each version on the [Releases page](https://github.com/Lio3307/O-Bros/releases). Updates are checked only when you press the button in Settings → About and updates, and **Restart and install** reopens the app by itself; anything still running in a terminal stops, and your tabs come back in the same folders. Uninstalling removes the program but keeps your settings, so a reinstall keeps your setup. Settings → Storage and memory shows every folder o-bros uses.

### Opening it the first time

O-BROS does not have a code-signing certificate. The app is the same as the one built from this repository, but Windows and macOS cannot check who published it, so they warn you the first time:

- **Windows:** SmartScreen shows "Windows protected your PC". Click **More info**, then **Run anyway**.
- **macOS:** the first open is blocked. Open **System Settings → Privacy & Security**, scroll down to the message about O-BROS and click **Open Anyway**, then confirm. macOS also cannot update an unsigned app by itself, so download each new version from the Releases page.
- **Linux:** no warning. Make the AppImage runnable once with `chmod +x O-BROS-*.AppImage`.

If you would rather not trust a download, build the app yourself with the steps below.

## Quick start

You need [Node.js](https://nodejs.org) and [git](https://git-scm.com). Any agent CLI you use (Claude Code, Codex, Gemini CLI, OpenCode, Kilo, Cline and others) is optional but is the point of the app.

```
git clone https://github.com/Lio3307/O-Bros.git
cd O-Bros
npm install
npm run dev
```

Then choose **Open a folder** in the Projects panel and press **Claude**, **Codex** or the terminal button.

If `npm install` leaves Electron without its binary, run `node node_modules/electron/install.js`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with hot reload |
| `npm run build` | Builds the main, preload and renderer bundles into `out/` |
| `npm run typecheck` | Type-checks the main side and the renderer |
| `npm test` | Runs the unit tests |
| `npm run lint` | Lints the code and the end-to-end tests with oxlint |
| `npm run check` | Type check, lint, unit tests and build in one go |
| `npm run package` | Builds installers into `release/` |

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `Ctrl+P` | Quick open a file by name (shows recent files when empty) |
| `Ctrl+F` | Search inside the focused terminal |
| `Ctrl` `+` / `-` / `0` | Zoom terminal text in, out, reset |
| `Ctrl+S` | Save the open file (formats first if enabled) |
| `Shift+Alt+F` | Format the open file |
| `Ctrl+Shift+D` / `Ctrl+Shift+E` | Split the focused terminal right / down (change them in Settings, Shortcuts) |
| `Ctrl+Shift+W` / `Ctrl+Shift+T` | Close the focused pane / open a new terminal |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab in the selected folder |
| `Alt` + arrow keys | Move to the pane on that side in a split tab |
| `Ctrl+Shift+L` | List every open terminal in every folder and jump to one |
| `Ctrl+1` to `Ctrl+4` / `Ctrl+,` | Go to Projects, History, Changes, Activity / Settings |
| `Ctrl+Shift+B` / `Ctrl+Alt+B` | Show or hide the left side panel / the files panel on the right |
| `Ctrl+Shift+P` | Command palette: search and run any action |
| `F2` / `Del` | Rename / delete the selected item in the file tree |

**In the code editor** (like VS Code; they win over the shortcuts above while you type in a file, and you can change them in Settings, Shortcuts, Code editor):

| Keys | Action |
|---|---|
| `Ctrl+Shift+D` | Select every match of the word under the cursor, to change them all at once |
| `Ctrl+D` | Add the next match to the selection |
| `F2` | Rename the name everywhere it is used (with a language server), otherwise select every match |
| `F12` / `Shift+F12` | Go to definition / find all uses (with a language server) |
| `Ctrl+F` / `Ctrl+G` | Find and replace / go to line |
| `Ctrl+L` / `Ctrl+/` / `Ctrl+Shift+K` | Select line / comment line / delete line |
| `Alt+Up` / `Alt+Down` | Move the line up / down (`Shift+Alt` copies it) |
| `Ctrl+Alt+Up` / `Ctrl+Alt+Down` | Add a cursor above / below |

## Documentation

| Document | For |
|---|---|
| [Getting started](docs/GETTING-STARTED.md) | First run, step by step |
| [Features](docs/FEATURES.md) | Every feature and every setting |
| [Architecture](docs/ARCHITECTURE.md) | How the app is built |
| [Development](docs/DEVELOPMENT.md) | Working on the code |
| [Privacy and security](docs/PRIVACY-AND-SECURITY.md) | What o-bros reads, writes and sends |
| [Decisions](docs/decisions.md) | Why things are the way they are, and known risks |
| [Contributing](CONTRIBUTING.md) | How to propose a change |

## Privacy

O-BROS has no account, no analytics, no crash reporting and no server of its own. Nothing about you, your projects or your conversations is sent to the people who make O-BROS.

- **What leaves your computer**, and only to the service it belongs to: your own Claude, Codex, Grok and Cline logins (the ones you have) each go to their own provider to read your plan usage, a custom provider's key goes to the address you entered when you press **Test connection**, `git` talks to your own remotes, and O-BROS asks GitHub whether a new version exists and downloads the public list of agents and their logos.
- **What stays on your computer**: your settings, open tabs and window size, a short activity log, copies of your Claude, Codex, Gemini CLI, Pi, omp and Freebuff conversations (the universal history, so they can be resumed), images you paste into a terminal (deleted after 7 days), the app log, and API keys you paste for custom providers, which are encrypted with your system's protection.
- **What O-BROS never does**: it never asks for or stores your password, never copies or rewrites your agents' login files, never sends a login anywhere except the provider that issued it, and never logs one.

Uninstalling leaves O-BROS's data folder in place, so your settings come back if you reinstall. Delete it yourself to remove everything. Every file and every connection is listed in [Privacy and security](docs/PRIVACY-AND-SECURITY.md).

## Known limits

- Usage numbers come from endpoints the providers do not document. They may change or stop working.
- Linting and formatting use the ESLint, oxlint, Prettier or oxfmt of the open project; O-BROS ships none. Formatting supports JavaScript, TypeScript, JSON, CSS, HTML, Markdown and YAML only.
- Resume starts `claude --resume` or `codex resume` in a terminal and relies on the CLI finding the session; if the project folder was moved or deleted, resume will not work.
- Installers are not code-signed. macOS cannot auto-update an unsigned app (download manually). See [Development](docs/DEVELOPMENT.md).

## License

MIT. See [LICENSE](LICENSE). The built-in theme colors include color schemes from iTerm2-Color-Schemes; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
