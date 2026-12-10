# The grill desk

The desk is a claude.ai page that shows a grilling session one round at a time: each question with
why it's asked, the glossary words it uses, choices with your recommendation, a box for the user's
own words, and screen sketches to compare. The user answers there (desktop, installed as an app,
phone, remote desktop) and presses **Send answers**; you read the answers back from its database.

- Page: https://claude.ai/artifact/DHgH7igjbE8tDnoCpfHDDv
- Slug for the `mcp__claude-artifacts__db_*` tools: `6381c524-027e-4093-bfa5-631b048aec9d`
- Source: `desk/index.html` in this folder. `desk/sample-session.json` is a complete worked session
  in the exact shape below: read it before writing your first round.

One desk holds every session from every project and machine. A session's own link is the page URL
plus `#<session id>`.

## The loop

1. **Open the session.** Pick an id: `<yyyy-mm-dd>-<project>-<topic>`, lowercase letters, digits and
   hyphens. Write the session document, then one `terms` document per glossary term the plan touches
   (the project's glossary, read through the tracker skill; up to ~40, most relevant first).
2. **Post a round.** Write every frontier question of the round in one `db_write` (50 ops at most),
   then update the session: `round`, `turn: "user"`, `note: ""`. Give the user the session link and
   one line per question (number and title), so a glance at chat shows what's waiting.
3. **Hand the turn over.** End your turn there. In the Claude desktop app, end it with a wrap-up
   button labelled `Answered`, so telling you is one click.
4. **Read the answers** when the user next writes. `db_get` the session: when `sentRound` equals
   `round`, `db_query` the `answers` collection, then write `readRound: <round>` and
   `turn: "claude"` with a short `note` on what you're doing (the desk shows it live). When the
   user answers in chat instead, chat wins: copy those answers into `answers` so the desk stays
   the record. Nothing sent and nothing said in chat means they're still answering: say so and stop.
5. **Settle what was answered.** On each answered question write `settled: true` and an `outcome`:
   one line on what was decided and what was written down. A question answered with `later: true`
   or left blank goes back on the frontier. Glossary and ADR edits happen here, inline, as the skill
   says; mirror each one on the desk: update the term's document (`state`, `was`) and append to the
   session's `writes`.
6. Back to step 2 with the next frontier. When it is empty, write `status: "done"` and a `result`
   summarising the shared understanding, then ask the user to confirm it in chat.

Every write to a document that already exists needs its current `ifVersion`: read it first.

## Documents

**`sessions/<id>`**: `title`, `project`, `startedAt` (`yyyy-mm-dd`), `summary` (what plan is
being grilled, 1–3 sentences), `status` (`active` | `done` | `archived`), `round`, `turn`
(`user` | `claude`), `note`, `readRound`, `writes` (list of `{kind: "glossary" | "adr" | "note",
text}`), `result`. The page itself writes `turn`, `sentRound` and `sentAt` when the user sends.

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
- `recommend`: `{option, why}`: your recommended answer, which the skill requires on every question.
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

Any block also takes `hl` and `note`. `desk/sample-session.json` has both kinds: Q2 uses blocks,
Q3 uses HTML.

## When the desk is out of reach

Without the `mcp__claude-artifacts__db_*` tools (load them with ToolSearch first; some cloud
setups lack them), or when a write fails, run the round in chat in the grilling skill's own format
and say in one line that the desk was unavailable.

## Changing the page

Edit `desk/index.html` here, then republish it to the same slug (`mcp__claude-artifacts__publish_files`
with `slug` and the live `base_version` from `get_artifact`). When the client refuses to attach a
file from this folder, copy it to your scratchpad and publish that copy. Keep the document shapes
above and the page in step: a field one reads and the other never writes is a bug.
