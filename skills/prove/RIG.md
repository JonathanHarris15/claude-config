# Setting up a rig

The branch of [`prove`](SKILL.md) for a project that has nothing to film with yet. Set the rig up once and record it; after that a ticket only adds a story file.

## A web app, or an Electron app

The camera is [`film.mjs`](film.mjs), in this skill's folder: one file, the same in every project.

1. Copy `film.mjs`, unchanged, into a `stories` folder beside the project's other end-to-end tests (`tests/stories/` when there is no such place).
2. It needs `ffmpeg` on the computer and the `playwright` package in the project's dev dependencies. It films in Playwright's own browser when that is installed, and otherwise in the Chrome or Edge already on the computer.
3. Add a `stories` script to the project's task runner: whatever builds the app, then `node <folder>/film.mjs`.
4. Add `proof/` to `.gitignore`.
5. Add a line to the project's `CLAUDE.md` naming that script and the stories folder, so the next run finds the rig.

[STORY.md](STORY.md) shows how a story file is written.

## A phone app

`film.mjs` films what Chromium draws, so a phone app uses the simulator's own recorder instead: start recording, let the project's UI test tool act the story, stop. Into an empty `proof/<ticket>/`, put each film and write the same `<id>.json` per story that `film.mjs` writes — its `film()` shows the shape. Then call `writeProofPage(ticket)` from `film.mjs` for the same proof page.

## No screen at all

A command-line tool, an API or a library has nothing to film, so its stories all sit in the Checked pile. `film()` with only `check` calls gives the same proof page, each story marked as checked with no film, and needs neither `ffmpeg` nor `playwright`.
