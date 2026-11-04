---
name: wot
description: wot (work of teams) lets you summon other AI coding agents (Claude, Codex, Gemini, OpenCode and any other agent CLI installed on this computer) as team members inside the O-BROS app, give them tasks and get their answers. Use it when the user asks you to "use codex", "ask claude", "get a second opinion from another agent", "summon an agent", "make a team", "work in parallel with other agents", "wot", or names another agent CLI to help. It only works inside a terminal opened by the O-BROS app.
license: MIT
metadata:
  version: "3.0.0"
  publisher: O-BROS
---

# wot: work of teams

You can summon other AI agents. O-BROS runs each one, and the user can watch it. You control them with the `wot` command. The full instructions come from the `wot` command itself, because they change with the O-BROS version.

Use wot when the user asks for another agent, a second opinion, or a team. Do NOT use it when the user did not ask, or when the task is tiny.

## Always

1. **wot only works inside O-BROS.** If `wot status` does not answer `OK`, follow "If wot is not available" below and stop.
2. **Never fake wot.** Never start another agent any other way: no `codex exec`, `claude -p`, new windows, scripts or background processes, even if the user insists.
3. **Never install an agent.** Tell the user which one is missing and which are installed.

## Steps

1. Run `wot status`. If it says `You are a TEAM MEMBER`, you cannot summon anyone: just do your task.
2. Run `wot guide`, read all of it, and follow it. It is written for the exact wot in this terminal. If it differs from anything you remember about wot, follow the guide.
3. Only if `wot guide` answers `Unknown command`: this O-BROS is older. Run `wot help`, use only the commands and options it lists, and follow this basic flow:
   1. `wot agents`, and pick an agent from the list of installed ones.
   2. `wot spawn <agent> --name <short-name>`
   3. `wot new-file <short-name>`, write the whole task into that file (the member knows nothing about your conversation), then `wot send <short-name> --file <path>`.
   4. `wot wait <short-name>` until it says `FINISHED`, then `wot read <short-name>` and check its work.
   5. `wot stop <short-name>` when the work is done.

## If wot is not available

| You see | What you do |
|---|---|
| `command not found` or `not recognized` | Try once: in bash `ELECTRON_RUN_AS_NODE=1 "$O_BROS_WOT_NODE" "$O_BROS_WOT_CLI" status`, in PowerShell `$env:ELECTRON_RUN_AS_NODE='1'; & $env:O_BROS_WOT_NODE $env:O_BROS_WOT_CLI status`. If it works, use that long form for every command, including `guide`. |
| `WOT_UNAVAILABLE`, or the long form failed | Tell the user the message below and stop. |
| `WOT_NOT_INSTALLED` | Tell the user to install it in O-BROS > Settings > Team (wot). Stop. |
| `WOT_BLOCKED` | Your sandbox blocked the local connection. Run the same command again and ask for permission to run it outside the sandbox. If the user refuses, tell them wot cannot work without it. |

> The wot team feature needs the O-BROS app. Please open O-BROS and start me from one of its terminals, then ask me again. I cannot summon other agents without O-BROS.
