# project-pm

[中文](README.md)

A lightweight Claude Code skill: **Claude as the PM, Codex and Kimi as the executors.**

You set goals, discuss requirements, make the calls, test on real hardware, and do the final sign-off. Claude clarifies requirements, writes the spec, defines interfaces, splits tasks, makes small edits, and verifies the work. Bulk firmware, protocol and algorithm code goes to Codex; UI and front-end work goes to Kimi.

> Early version, still being refined on real projects. The workflow may change. This is the author's own workflow: the branch and push rules and the model and effort choices fit the author's setup, so adjust them before you use it yourself.

## Why split the work this way

- **Save Claude usage**: Codex and Kimi write most of the code.
- **Keep Claude's context clean**: Codex and Kimi run in the background and return short reports. Claude doesn't read their code line by line. It verifies in tiers: read the report and spot-check a test, check which files changed, read only the critical parts, and have important tasks reviewed once in a separate context.
- **Claude owns the design**: interfaces and skeletons come first; the executors implement inside them, and the interfaces become the acceptance boundary.
- **Hardware-aware**: only offline tests that don't touch devices are run; connecting devices, flashing, high voltage and motion are always done by you. Simulation results never count as real-hardware results.

The whole skill is a few Markdown files plus one Node script for handing tasks to Kimi. No hooks.

## Prerequisites

1. [Claude Code](https://code.claude.com) (CLI or the desktop app's Code tab)
2. Codex CLI: `npm install -g @openai/codex`, then `codex login`
3. Optional: Kimi Code, for UI tasks. The script looks for it in `~/.kimi-code/bin` and needs Node.js 18 or later.
4. Optional: OpenAI's official Codex plugin, whose `/codex:setup` checks that the Codex CLI is ready. Run inside Claude Code:
   ```
   /plugin marketplace add openai/codex-plugin-cc
   /plugin install codex@openai-codex
   ```

## Install

Clone the repo into Claude Code's personal skills folder:

```bash
# macOS / Linux
git clone https://github.com/sakura-lj/project-pm ~/.claude/skills/project-pm

# Windows PowerShell
git clone https://github.com/sakura-lj/project-pm "$HOME\.claude\skills\project-pm"
```

Update:

```bash
cd ~/.claude/skills/project-pm && git pull
```

## Usage

Open Claude Code in your project folder and type:

```
/project-pm I want to build...
```

The workflow only runs when you invoke this command. Ordinary conversations are unaffected.

## Workflow

0. **Take over an existing project** (first time only): Claude surveys it read-only, writes the spec, sets a git baseline, and clears out stale docs, each with your confirmation.
1. **Clarify**: Claude interviews you and writes `plan/SPEC.md` (goal, done criteria, constraints, non-goals). You confirm it once.
2. **Interfaces and tasks**: Claude fixes the key interfaces, does small work itself, and writes task cards (`plan/Txx-name.md`) for larger work.
3. **Delegate**: Codex runs through `codex exec` and Kimi through the bundled script, both in the background, and each returns a short report.
4. **Verify**: report and a spot-checked test → changed-file list → critical parts → one review for important tasks (Codex for high-risk changes, a review subagent for the rest). Failed work goes back to the same session, at most twice per approach. Passing work is committed on the `dev` branch.
5. **Report and close**: a short update after each stage; once every done criterion has evidence, you sign off.

Project state lives in the repo's `plan/` folder and is committed with the code, so a new session picks up from `plan/SPEC.md`.

The skill's instructions are written in Chinese.

## Files

```
SKILL.md              the workflow itself
reviewer.md           instructions for the review subagent
migrate-legacy.md     steps for taking over an existing project
scripts/kimi-task.mjs hands a task card to Kimi through its local API and prints only the session id and report
```

## License

MIT
