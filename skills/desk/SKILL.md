---
name: desk
description: The desk — put questions for the user on one page they answer from any device, with context, glossary words, a recommended pick and sketches to compare. Use when you need the user's decisions and they may be away from this chat, when a skill runs question rounds (grill-with-docs does), or when the user says to put it on the desk.
---

# The desk

The desk is a claude.ai page where the user answers every agent's questions in one place: one tab
per conversation, from any project, machine or cloud session. Each question shows why it's asked,
the glossary words it uses, choices with your recommendation, a box for the user's own words, and
sketches to compare. The user answers (desktop, installed app, phone, remote desktop) and presses
**Send answers**; you read the answers back from its database.

- Page: https://claude.ai/artifact/DHgH7igjbE8tDnoCpfHDDv
- Slug for the `mcp__claude-artifacts__*` tools: `6381c524-027e-4093-bfa5-631b048aec9d`
- Source: `page/index.html` in this folder. `page/sample-session.json` is a complete worked session
  in the exact shape below: read it before writing your first round.

A session is one conversation's questions, shown as one tab. Its own link is the page URL plus
`#<session id>`. Write only your own session.

## The loop

1. **Open the session.** Pick an id: `<yyyy-mm-dd>-<project>-<topic>`, lowercase letters, digits and
   hyphens. Write the session document. When the questions use the project's domain language, write
   one `terms` document per glossary term they touch (read through the tracker skill; up to ~40,
   most relevant first).
2. **Post a round.** Write every question of the round in one `db_write` (50 ops at most), then
   update the session: `round`, `asked` (how many questions this round), `turn: "user"`,
   `note: ""`. Give the user the session link and one line per question (number and title), so a
   glance at chat shows what's waiting.
3. **Wait for Send.** Arm a wake-up, then end your turn:
   - **Cloud session:** call `mcp__claude-artifacts__watch` on the slug. When it answers `armed`,
     write `wake: "comment"` on the session: Send then posts a comment to Claude that wakes you. A
     wake-up comment naming another session is not yours: end the turn without acting.
   - **Anywhere else** (`not_armed`): `CronCreate` a recurring check every 3 minutes, prompt
     `Desk check: session <id>. If sentRound equals round, read the answers and carry on; otherwise end the turn silently.`
     Delete it with `CronDelete` once you've read the answers. In the Claude desktop app also end
     the turn with a wrap-up button labelled `Answered`, so the user can hurry you with one click.
4. **Read the answers.** `db_get` the session: when `sentRound` equals `round`, `db_query` the
   `answers` collection, then write `readRound: <round>` and `turn: "claude"` with a short `note` on
   what you're doing (the desk shows it live). When the user answers in chat instead, chat wins:
   copy those answers into `answers` so the desk stays the record. Nothing sent and nothing said in
   chat means they're still answering: end the turn and keep waiting.
5. **Settle what was answered.** On each answered question write `settled: true` and an `outcome`:
   one line on what was decided and what was written down. A question answered with `later: true`
   or left blank goes back on the frontier. Glossary and ADR edits happen here, inline, as the skill
   says; mirror each one on the desk: update the term's document (`state`, `was`) and append to the
   session's `writes`.
6. Back to step 2 with the next round, if the answers raised one. When it is empty, write `status: "done"` and a `result`
   summarising the shared understanding, then ask the user to confirm it in chat.

Every write to a document that already exists needs its current `ifVersion`: read it first.

## Documents

**`sessions/<id>`**: `title`, `project`, `from` (where you run, a few words: `cloud`, `laptop`,
`work desktop`), `kind` (`grill` for a grilling session, `ask` for anything else), `startedAt`
(`yyyy-mm-dd`), `summary` (what this is about, 1–3 sentences), `status` (`active` | `done` |
`archived`), `round`, `asked`, `turn` (`user` | `claude`), `note`, `readRound`, `wake`, `writes`
(list of `{kind: "glossary" | "adr" | "note", text}`), `result`. The page writes `turn`,
`sentRound` and `sentAt` when the user sends, `status: "archived"` when they archive the tab, and
`wakeThread` (the comment thread it reuses for wake-ups).

**`sessions/<id>/terms/<term id>`**: `term`, `definition`, `avoid` (list), `also` (other
spellings to underline, such as a plural), `state` (`existing` | `new` | `changed` | `disputed`),
`was` (the old definition, for `changed`).

**`sessions/<id>/questions/<qid>`**, qid `q1`, `q2`…, numbered across the whole session:
- `n`, `round`, `title` (the question in one line).
- `context`: why you're asking now, and what hangs on it. `dependsOn`: qids it builds on.
- `body`: the scenario. Blank lines split paragraphs, `- ` lines make a list, `**bold**` and
  `` `code` `` work.
- `terms`: term ids. Their words are underlined wherever they appear in title, context and body.
- `options`: `[{id: "a", label, detail, mockup}]`. Leave it empty for an open question.
- `recommend`: `{option, why}`: your recommended answer. Give one on every question.
- `mockup`: a sketch of how things are today, shown above the choices.
- Written after answering: `settled`, `outcome`.

**`sessions/<id>/answers/<qid>`** is the user's, written by the page: `option`, `text`, `later`.

## Sketches

Give a question sketches when it is about how the app should look or behave and the difference is
easier seen than read. Sketch each choice the same way, so only the difference changes, and mark
that difference with `hl: true` and a short `note`.

A sketch is `{frame, caption}` plus its content, `frame` one of `phone`, `desktop`, `panel`. The
content is either:

- **`html`**: any HTML you write, with inline `<style>` and, if it helps, `<script>` (a tab that
  switches, a toggle that works). It runs in a sealed frame: no network, no access to the desk or
  its data, height fitted to its content. Its body starts on the system font with `Canvas` /
  `CanvasText` colours, so `light-dark()` keeps it readable in both themes. Keep it self-contained
  and under ~30 KB. Mark the difference yourself (a red outline and a short note).
- **`blocks`**: the quick way for plain screens, drawn by the page, each `{t: <type>, ...}`:

| `t` | fields |
|---|---|
| `bar` | `text` (top bar of a screen) |
| `h`, `p` | `text` |
| `btn` | `text`, `kind`: `primary` \| `danger` \| `link` |
| `input`, `select` | `label`, `value`, `placeholder` |
| `toggle`, `check` | `label`, `on` |
| `list` | `items`: strings or `{text, meta}` |
| `card` | `title`, `text`, `children` |
| `row` | `children`, side by side |
| `split` | `left`, `right`: lists of blocks, a sidebar and its content |
| `tabs` | `items`, `active` (index) |
| `badge`, `img` (`label`), `divider`, `space` | |
| `banner` | `text`, `kind`: `info` \| `warn` \| `error` \| `ok` |
| `table` | `cols`, `rows` |
| `modal` | `title`, `children`, a dialog over the screen |

Any block also takes `hl` and `note`. `page/sample-session.json` has both kinds: Q2 uses blocks,
Q3 uses HTML.

## When the desk is out of reach

Without the `mcp__claude-artifacts__db_*` tools (load them with ToolSearch first; some cloud
setups lack them), or when a write fails, ask in chat instead and say in one line that the desk
was unavailable.

## Changing the page

Edit `page/index.html` here, then republish it to the same slug (`mcp__claude-artifacts__publish_files`
with `slug` and the live `base_version` from `get_artifact`). When the client refuses to attach a
file from this folder, copy it to your scratchpad and publish that copy. Keep the document shapes
above and the page in step: a field one reads and the other never writes is a bug.
