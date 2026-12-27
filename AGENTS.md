# AGENTS.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## 5. Tooling & Command Execution in Windows Sandbox

**When running in a Windows local sandbox, always run Node, npm, and OpenSpec tooling with `cmd.exe /c` and `BypassSandbox: true`.** *(Skip this section on Linux/macOS environments where `node`, `npm`, and `openspec` run directly on `PATH`.)*

- **Node/Tooling Path Visibility**: Node is installed outside the workspace (`C:\Program Files\nodejs\node.exe`). In sandboxed mode (`BypassSandbox: false`), `node` is inaccessible and commands fail with `'"node"' is not recognized`. Always set `BypassSandbox: true` when running Node, npm, npx, or OpenSpec commands. Git commands inside the workspace work fine sandboxed.
- **PowerShell Script Policy vs Batch Files**: The default shell is PowerShell, which blocks unsigned npm `.ps1` wrappers (e.g. `openspec.ps1` fails with `AuthorizationManager check failed` / `PSSecurityException`). Always invoke via `cmd.exe /c <command>` (e.g., `cmd.exe /c openspec ...`, `cmd.exe /c npm test`), which executes the `.cmd` batch wrappers and sidesteps PowerShell execution policy restrictions.
- **Directory & File Operations (`Move-Item` vs `cmd.exe /c move`)**: Moving directories (e.g., archiving OpenSpec changes) with `cmd.exe /c move` frequently fails in Windows with `Access is denied. 0 dir(s) moved.` when files or folders are open in editor tabs. Instead, invoke native PowerShell `Move-Item -Path "<src>" -Destination "<dest>"` (or `Copy-Item`), which handles path relocations cleanly even when files are active in editor buffers.

## 6. Communication & Formatting

- **No LaTeX Formatting**: Do NOT use LaTeX math syntax (`$...$` or `$$...$$`) in chat responses. The chat UI does not render LaTeX. Always use plain text, code spans, or standard characters for mathematical expressions (e.g. `Budget = Squad Threat * Stage Multiplier`, `dh >= 2`).

## 7. Styling System (Plain CSS — No Tailwind)

- **No Tailwind CSS**: This project uses plain `.css` stylesheets with CSS custom properties in `src/styles/tokens.css` and shared utility classes in `src/styles/utilities.css`. Tailwind CSS is **not** installed. Do NOT invent Tailwind utility classes (such as `flex`, `gap-2`, `text-sm`, or unverified `text-*`/`bg-*` classes); only use utility classes explicitly defined in `src/styles/utilities.css` or component stylesheets.
- **Top-Level Overlay Layering**: Use the semantic `--z-*` tokens in `src/styles/tokens.css` (`--z-hud`, `--z-drawer`, `--z-modal`, `--z-modal-top`, `--z-tooltip`) for top-level overlays rather than arbitrary `z-index` numbers.

## 8. Core Architectural Boundaries

- **Zero UI/DOM Dependencies in Core**: Code inside `src/core/` must never import from React, SVG/DOM APIs, or browser globals (`window`, `document`).
- **Headless Execution**: All combat, campaign, progression, and AI rules must execute deterministically and pass verification in a headless Node.js / Vitest environment without a browser.
- **Unidirectional State Flow**: Domain state in `src/core/` is the single source of truth; the React + SVG + CSS presentation layer under `src/ui/` is a reactive projection that dispatches user intent back into pure domain transitions.