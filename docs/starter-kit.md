<p>
  <img src="assets/banner.svg" alt="Cosmoscope: three page skeletons at 375, 768 and 1440 px, with an overflowing block flagged on the 375 px frame." width="100%">
</p>

# The starter kit behind Cosmoscope

**A starter kit for building websites with Claude Code that don't look AI-generated.**

Copy this folder once for each new site: client work, your own product, anything. It gives Claude a brief to follow, a design system it has to obey, a list of the defaults that give AI sites away, and two scripts that make it look at the rendered page instead of trusting its own code. In these files, "client" means whoever the site is for. That can be you.

<p>
  <a href="#quick-start">Quick start</a> ·
  <a href="#the-loop">The loop</a> ·
  <a href="#definition-of-done">Definition of done</a> ·
  <a href="#the-scripts">Scripts</a> ·
  <a href="#defaults-and-bans">Defaults and bans</a> ·
  <a href="#whats-inside">What's inside</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#no-ai-attribution">Attribution</a> ·
  <a href="#faq">FAQ</a>
</p>

---

## Why this exists

With nothing else to go on, a model picks the most likely option every time: the most likely font, the most likely palette, the most likely layout. Each choice looks fine on its own. Together they make the page every other generated site already has.

So this kit doesn't ban Inter or indigo or a centered hero. It bans **choosing by default**. Any of those can be right, but only with a reason written down in `docs/DESIGN.md`. With no written reason, the choice doesn't ship.

> **The test:** show the page to someone and say "AI made this." If they believe you right away, it isn't done.

The fingerprint moves. In 2022–24 it was purple gradients on Inter. In 2026 it's a cream background, an italic serif headline and a forest-green button. `docs/LOOK.md` keeps the current list and says what to do instead.

### What the kit does

| Problem | What the kit does about it |
|---|---|
| Claude makes design decisions nobody asked it to make | A 13-step workflow where **you** pick the idea, the direction, the structure and the copy, and Claude iterates on the rest |
| The code looks right but the page doesn't | `scripts/screenshot.mjs` renders at 375, 768 and 1440 px and flags overflow and console errors, so Claude reviews the pixels |
| Default fonts, colors and effects slip back in | `scripts/slop-scan.sh` greps the source for known tells and fails unless DESIGN.md gives a reason |
| The builder grades its own work | The `anti-slop-audit` skill and `/code-review` run in a fresh session that didn't write the code |
| Filler copy ("unleash", "seamless") | `docs/copy.md` holds the voice, the banned phrases and a facts table that every page pulls from |
| AI credits in your git history | Settings plus a commit hook strip `Co-Authored-By` and "Generated with" lines |

---

## Quick start

### 1. Set up each computer once

```bash
bash machine-setup/setup-machine.sh --skills
```

This does four things, and it's safe to run more than once:

1. Turns off Claude attribution in `~/.claude/settings.json`, after backing up the file.
2. Installs a global git `commit-msg` hook that strips `Co-Authored-By` and "Generated with Claude Code" lines.
3. Prints your git name and email, since that's who GitHub credits.
4. With `--skills`, installs the design skills (frontend-design, Impeccable) and Matt Pocock's engineering plugin (`/grill-me`, `/prototype`, `/to-spec`, `/code-review`, `/pr`, `/handoff`).

| Flag | Effect |
|---|---|
| *(none)* | Attribution off, plus the commit hook |
| `--skills` | Also installs the skills listed above |
| `--no-hook` | Skips the global git hook |

### 2. Start a project

Copy the kit and drop its history:

```bash
cp -r ~/Cosmoscope ~/sites/<name>
```

```bash
cd ~/sites/<name> && rm -rf .git && git init
```

Install Playwright, which `screenshot.mjs` uses to render the page:

```bash
npm init -y && npm i -D playwright && npx playwright install chromium
```

Then, in Claude Code, run `/setup-matt-pocock-skills` once and answer:

- **Issue tracker:** local markdown (`.scratch/`), unless the client repo lives on GitHub and you want issues there.
- **Docs location:** `docs/`.

<details>
<summary><b>Optional:</b> <code>package.json</code> shortcuts</summary>

```json
"scripts": {
  "shots": "node scripts/screenshot.mjs http://localhost:3000",
  "slop": "sh scripts/slop-scan.sh src"
}
```

</details>

<details>
<summary><b>Playwright can't download Chromium?</b> Point it at your installed Chrome.</summary>

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node scripts/screenshot.mjs http://localhost:3000
```

</details>

<details>
<summary><b>Using Husky</b> (or <code>/setup-pre-commit</code>)?</summary>

Husky sets its own hooks folder, which overrides the global attribution hook. Run this once inside the repo and commit the result:

```bash
bash machine-setup/add-to-husky.sh
```

It puts the stripping step first in `.husky/commit-msg`, so tools like commitlint see the clean message.

</details>

### 3. Open Claude Code and start at step 0

```
/grill-me I'm building a website for <client>. Interview me until you can
fill in every section of docs/brief.md and the Facts table in docs/copy.md.
Look up anything you can find yourself (their current site, Google listing).
Ask me the decisions. Then write both files.
```

Until `docs/brief.md` and `docs/DESIGN.md` are filled in, `CLAUDE.md` tells Claude to stop and go back to `docs/prompts.md` rather than invent a brief or a design system.

---

## The loop

Thirteen steps, each one a decision Claude would otherwise make by default. The highlighted steps are yours: Claude doesn't move past them without you.

```mermaid
flowchart TB
  subgraph A["Decide"]
    direction LR
    S0["0 · Grill<br/>brief + facts"] --> S1["1 · One idea<br/>+ signature feature"] --> S2["2 · Five directions<br/>drop the safest two"]
  end
  subgraph B["See and lock"]
    direction LR
    S3["3 · Prototype<br/>3 live variants"] --> S4["4 · Lock the system<br/>DESIGN.md"] --> S5["5 · v0 skeleton<br/>show the client"]
  end
  subgraph C["Build"]
    direction LR
    S6["6 · Plan<br/>or spec + tickets"] --> S7["7 · Build → screenshot → fix<br/>two clean passes"] --> S8["8 · Real copy<br/>confirm guessed facts"]
  end
  subgraph D["Review in a fresh session"]
    direction LR
    S9["9 · Anti-slop audit<br/>+ code review"] --> S10["10 · Bolder pass<br/>3 deliberate moments"] --> S11["11 · Personas<br/>+ accessibility"]
  end
  A --> B --> C --> D --> S12["12 · Ship<br/>checklist + PR"]

  classDef you fill:#e8553a,stroke:#b8402a,color:#ffffff
  class S2,S3,S5,S6,S11 you
```

| # | You | Claude | Output |
|---:|---|---|---|
| 0 | Answer questions | `/grill-me` | `docs/brief.md`, Facts in `docs/copy.md` |
| 1 | Pick the idea | Feature mining: one idea, a signature feature, a motif | "The one idea" in the brief |
| 2 | **Drop the safest two** | 5 directions, most to least expected | Shortlist of 2–3 |
| 3 | **Pick one** | `/prototype`: 3 switchable variants | Throwaway branch |
| 4 | — | Writes the design system | `docs/DESIGN.md` |
| 5 | **Approve** (with the client) | v0 skeleton: layout, tokens, labelled placeholders | Approved structure |
| 6 | **Approve** | Plan, or `/to-spec` + `/to-tickets` | `docs/plans/` or `.scratch/` |
| 7 | — | Build, screenshot, fix; two clean passes per section | `screenshots/` |
| 8 | Confirm guessed facts | Real copy in the client's voice | `docs/copy.md` |
| 9 | Start a fresh session | `anti-slop-audit` + `/code-review` | Findings, then fixes |
| 10 | — | Bolder pass: one layout move, one type moment, one interaction | — |
| 11 | **Pick personas**, run the "AI made this" test | Persona and accessibility review | Fixes |
| 12 | Merge | `/pr` with before/after screenshots | `docs/checklist.md` ticked |

**Why this order.** The one idea comes before the directions because it should drive them. Variants are judged as real pages, not paragraphs. Real copy goes in before review, because placeholder text hides the biggest problems. The reviewer is never the builder.

**Small site** (1–3 pages, a week or less)? Skip `/to-spec` and `/to-tickets` and use `docs/plans/_template.md`. Run `/prototype` with 2 variants. Keep everything else.

Every step has a copy-paste prompt in [`docs/prompts.md`](prompts.md). Three of them:

<details>
<summary><b>Step 2:</b> directions</summary>

```
Read docs/brief.md, docs/LOOK.md and docs/references/README.md. Reference I like:
<url/photo> - specifically its <type / grid / color / texture>.

Before any code, propose 5 design directions ordered from MOST expected to
LEAST expected. Each must serve the one idea and the signature feature in
the brief. For each: a one-line concept, type pairing (with reason),
palette (oklch), layout idea, and how the motif shows up.
Then tell me which of the top two are "AI default" territory and why.
```

</details>

<details>
<summary><b>Step 7:</b> build plus the visual loop</summary>

```
Build <section / ticket> per <plan or ticket>. Then run
`node scripts/screenshot.mjs http://localhost:<port>` and open the PNGs.
Look at the render, not the code, and list every flaw in hierarchy,
spacing, alignment, contrast and overflow. Fix all of them, screenshot
again, and repeat until two passes find nothing. Then run
`sh scripts/slop-scan.sh src`. Commit when clean.
```

</details>

<details>
<summary><b>Step 9:</b> review in a fresh session</summary>

```
Use the anti-slop-audit skill on http://localhost:<port>. Then name the
single most generic-looking section and redo it three different ways.
```

```
/code-review since <main or the commit before the build started>
```

Paste both reports into the build session and fix them there.

</details>

---

## Definition of done

From `CLAUDE.md`. A screen isn't done until all five are true:

- [ ] Screenshotted at **375, 768 and 1440 px**, and someone looked at the PNGs, not only the code.
- [ ] Every flaw seen in hierarchy, spacing, alignment, contrast and overflow is fixed, and a fresh pass finds nothing new.
- [ ] `sh scripts/slop-scan.sh src` reports no hits, or each remaining hit is justified in DESIGN.md.
- [ ] Checked by eye against **Defaults and bans**, since the scanner can't see layout patterns like "centered hero + 3 cards".
- [ ] `prefers-reduced-motion` respected, keyboard focus visible, text contrast at least WCAG AA.

Claude reports what it checked and what it changed, and describes what the render shows instead of calling its own work good.

---

## The scripts

### `scripts/screenshot.mjs`: see the page

Renders a URL at each width, scrolls through it so lazy images load, waits for the page-load reveal to finish, then saves full-page PNGs.

```bash
node scripts/screenshot.mjs http://localhost:3000
```

```
saved screenshots/home-375.png
saved screenshots/home-768.png
saved screenshots/home-1440.png

No console errors or horizontal overflow detected. Now look at the PNGs.
```

It also reports:

- **Horizontal overflow:** the first five elements whose right edge passes the viewport, with tag, id, classes and position.
- **Console errors** and **uncaught page errors**, tagged with the width they happened at.

| Option | Example | Effect |
|---|---|---|
| 2nd argument | `node scripts/screenshot.mjs http://localhost:3000/about about` | Names the files `about-*.png` (otherwise taken from the URL path; `/` becomes `home`) |
| `WIDTHS` | `WIDTHS=375,1440` | Custom widths |
| `REDUCED_MOTION` | `REDUCED_MOTION=1` | Emulates `prefers-reduced-motion: reduce` |
| `CHROME_PATH` | `CHROME_PATH=/path/to/chrome` | Uses an installed Chrome instead of Playwright's download |

Widths of 768 px and under render at 2x, the way phones and tablets show them. `screenshots/` is git-ignored.

### `scripts/slop-scan.sh`: catch the tells in code

Greps the source folder (`src` by default) for code-level tells, in two tiers that match DESIGN.md:

```bash
sh scripts/slop-scan.sh src
```

| Tier | Flagged | How to get past it |
|---|---|---|
| **DEFAULT** | Inter, Roboto, Geist · indigo/violet/purple · gradient text and fills · cream backgrounds · stock shadcn cards · `rounded-2xl`/pills · hover scale · pure white · glow shadows | Add a line under **Chosen on purpose** in `docs/DESIGN.md` naming it and saying why. The scanner then lists it as justified. |
| **BAN** | Pure black · bounce/elastic easing · emoji icons · filler copy (`unleash`, `seamless`, `elevate`, `journey`…) | Fix it. |

- **One-off exception:** put a `slop-ok` comment on the line.
- **Another design file:** `DESIGN_FILE=path/to/DESIGN.md sh scripts/slop-scan.sh src`.
- **Files scanned:** `.html .css .scss .js .jsx .ts .tsx .vue .svelte .astro .md .mdx .njk .liquid .php`, skipping `node_modules`, `dist`, `build`, `.next`, `.astro` and `.git`.
- **Exit codes:** `0` clean, `1` hits found, `2` folder not found. That makes it usable as a CI gate.

<details>
<summary><b>Run it in CI</b> (GitHub Actions example)</summary>

```yaml
name: slop-scan
on: [push, pull_request]
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: sh scripts/slop-scan.sh src
```

</details>

The scanner only sees code. Layout tells like a centered hero over three cards, weak hierarchy or near-miss alignment still need the screenshot loop and the `anti-slop-audit` skill.

---

## Defaults and bans

The center of `docs/DESIGN.md`. Two tiers, because the problem is never one font or one color. The problem is picking whatever is most likely without deciding.

<table>
<tr>
<th width="50%">Defaults: allowed on purpose</th>
<th width="50%">Hard bans: almost never right</th>
</tr>
<tr valign="top">
<td>

- Inter, Roboto or Geist as the only face
- Italic serif display headline
- Cream + serif + forest green (any two)
- Indigo / violet primaries
- Gradients and gradient text
- Glow shadows on dark
- Pure white everywhere
- Stock shadcn styling, slate base
- `rounded-2xl` on everything, pill buttons
- Centered hero + 3 cards + CTA
- An icon above every heading
- Fade-up on every section, hover scale

</td>
<td>

- Emoji as icons
- Pure black `#000`
- Gray text on colored backgrounds
- Nested cards
- Bounce or elastic easing
- Scrolljacking, animating every element
- Mixed padding, near-miss alignment, text overflow
- Filler copy, or any line a competitor could use unchanged

</td>
</tr>
</table>

A default gets in with one line under **Chosen on purpose**:

```markdown
### Chosen on purpose
- Inter for body and UI: the product is a dense data tool, and Inter's tabular
  figures and x-height hold up at 13 px. Display is <font>.
```

"It's clean" and "it's modern" don't count as reasons. The audit skill checks the reasons as well as whether they exist.

`docs/LOOK.md` covers what to do instead: one idea that runs everything, proof instead of claims, one repeated motif, typography with real scale jumps, a palette sampled from the client's world, and real imagery instead of stock.

---

## What's inside

```
CLAUDE.md                        project rules; points at docs/, defines "done"
CODING_STANDARDS.md              how code uses the tokens (read by /code-review)
.claude/
  settings.json                  attribution off for this project
  skills/anti-slop-audit/        visual reviewer skill (run it in a fresh session)
docs/
  brief.md                       audience, the one action, tone, the one idea, constraints
  DESIGN.md                      tokens, type, layout, motion, defaults and hard bans
  LOOK.md                        the AI tells, and what to do instead
  copy.md                        voice, banned phrases, facts table, page copy
  prompts.md                     the 13 steps with copy-paste prompts
  personas.md                    critique personas: first-timer, hurried, skeptic, a11y, owner
  checklist.md                   per-client ship checklist
  references/                    photos from the client's world, and what to take from each
  plans/_template.md             plan-before-code template
  assets/                        README images
scripts/
  screenshot.mjs                 375 / 768 / 1440 px screenshots, overflow and console checks
  slop-scan.sh                   grep scanner for code-level tells; exits 1 for CI
machine-setup/
  setup-machine.sh               one-time setup per computer
  claude-settings.json           the attribution settings it merges in
  commit-msg                     global hook that strips AI attribution
  add-to-husky.sh                the same hook for repos that use Husky
```

### The docs, by when you need them

| File | Filled in at | Read by |
|---|---|---|
| `docs/brief.md` | Step 0–1 | Everything downstream |
| `docs/references/` | Step 0–2 | Direction and palette choices |
| `docs/DESIGN.md` | Step 4 | Every screen, `slop-scan.sh`, the audit |
| `docs/plans/<feature>.md` | Step 6 | The build, `/code-review` |
| `docs/copy.md` | Steps 0 and 8 | Every page; no lorem ipsum in committed code |
| `docs/personas.md` | Step 11 | Persona review; rewrite three to match the real audience |
| `docs/checklist.md` | Step 12 | You, before merging |

---

## Skills

| Skill | Source | Used at |
|---|---|---|
| frontend-design | Anthropic | Always on: baseline taste |
| Impeccable (`/impeccable …`) | Paul Bakaus | Polish, typeset, audit; `document` writes a DESIGN.md from an existing site |
| `/grill-me`, `/grill-with-docs` | Matt Pocock | Step 0 |
| `/prototype` | Matt Pocock | Step 3 |
| `/to-spec`, `/to-tickets` | Matt Pocock | Step 6, bigger builds |
| `/code-review` | Matt Pocock | Step 9 |
| `/pr`, `/handoff` | Matt Pocock | Step 12; long sessions |
| `anti-slop-audit` | This kit | Step 9 |
| `design:accessibility-review` | Claude design plugin | Step 11 |

Pocock's plugin also brings `/tdd` and `/diagnosing-bugs`, which are useful on non-web projects. You can ignore `triage`, `wayfinder` and the rest for most website work. To load only the skills above, install with `npx skills@latest add mattpocock/skills` and pick them.

### The `anti-slop-audit` skill

A reviewer that judges the render, not the code, and doesn't defend existing choices. In a session that didn't build the page, it:

1. Reads the brief, DESIGN.md, LOOK.md and copy.md.
2. Screenshots the page and opens every PNG.
3. Runs `slop-scan.sh` and checks each hit against Chosen on purpose.
4. Marks each tell as **absent**, **present: chosen on purpose** or **present: default**, with screenshot and `file:line` evidence.
5. Checks for an idea behind the page, a signature feature and a repeated motif.
6. Answers the glance test honestly.

It returns a verdict, findings ranked by severity, three redesigns of the most generic section, and a short list of what the render shows working. It doesn't fix anything. The builder does, then the audit runs again.

---

## No AI attribution

Commits, PRs, code comments and files carry no `Co-Authored-By: Claude` or "Generated with Claude Code" lines. Three layers enforce it:

| Layer | Where | Covers |
|---|---|---|
| Claude settings | `~/.claude/settings.json` and `.claude/settings.json` | Claude Code doesn't add the lines |
| Global git hook | `core.hooksPath` → `commit-msg` | Strips them from any commit on this machine, then hands off to the repo's own hook |
| Husky hook | `.husky/commit-msg` via `add-to-husky.sh` | Repos where Husky replaces the global hook |

Check before shipping. This should print nothing:

```bash
git log --format=%B | grep -i -E "co-authored|generated with"
```

---

## Add later, only when needed

- **Autonomous screenshot loops:** the design-loop or ui-loop plugins.
- **Playwright MCP**, if you'd rather Claude drive the browser directly than run `screenshot.mjs`.
- **CI:** run `sh scripts/slop-scan.sh src` before every deploy.

Don't stack more design skills on top. Competing design systems are a tell of their own, and each skill costs tokens.

---

## FAQ

<details>
<summary><b>Is Inter (or indigo, or a centered hero) banned?</b></summary>

No. They're defaults, not bans. Use one when it fits the brief better than the alternatives you considered, and write that reason under **Chosen on purpose** in `docs/DESIGN.md`. The scanner and the audit both read that section.

</details>

<details>
<summary><b>Why can't Claude review its own work in the same session?</b></summary>

A builder reviewing its own output tends to confirm its own choices. The audit runs in a fresh session or subagent that sees only the render, the brief and the rules, so it has nothing to defend.

</details>

<details>
<summary><b>Why screenshots, when Claude can read the code?</b></summary>

The code can be correct while the page is wrong: overflow at 375 px, a heading that doesn't read as one, two blocks 3 px out of line. Those only show in pixels. The loop runs until two passes in a row find nothing.

</details>

<details>
<summary><b>Do I need every step for a one-page site?</b></summary>

No. Use the plan template instead of `/to-spec` and `/to-tickets`, and prototype 2 variants instead of 3. Keep the brief, the design system, the screenshot loop, real copy and the fresh-session review. Those are what keep the result from looking generated.

</details>

<details>
<summary><b>What does "v0" mean here?</b></summary>

A skeleton: the layout, the tokens and labelled placeholder blocks, with no polish and no marketing copy. You approve the structure while changes are cheap, and it's the right moment to show the client.

</details>

<details>
<summary><b>A session got long and Claude is losing track.</b></summary>

Run `/handoff` and continue in a fresh session. The brief, DESIGN.md, plans and copy all live in `docs/`, so a new session picks up where the last one stopped.

</details>
