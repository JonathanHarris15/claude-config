---
name: prove
description: Proof by film — user stories acted out in the real app, on one page to watch. Use when work a person can see or use is finished, when implement reaches its proof step, or when the user asks for proof or a demo that something works.
argument-hint: "Optional: a ticket key (PROJ-48). With none, proves the work on this branch."
---

# Prove

Finished work is proved by **film**: each user story acted out in the real app, slowly enough to follow, on one **proof page** I can watch and answer "looks good". My review is watching, so everything I need to judge the work has to be on that page.

A film is proof only while it is honest, so three words run through everything below:

- **Story** — one thing a person does, and what comes of it. The ticket's PRD numbers them.
- **Stand-in** — something outside the app that was played by something else: a faked payment provider, a second person played by a script. Every one is named on the page.
- **Not tried** — what the films leave out, and why. Said on the page, every time.

## 1. List the stories

Take the numbered `## User Stories` from the ticket's PRD ([the tracker skill](../tracker/SKILL.md) says where that is). A trivial ticket has none: its one acceptance criterion is its story. With no ticket, the stories are what I asked for in this conversation, numbered by you, and the proof takes the branch's name where a ticket key would go.

Sort the stories into three piles:

| Pile | When | On the page |
|---|---|---|
| **Filmed** | a person can watch it happen | its film |
| **Checked** | it is true but nothing on screen shows it: a row saved, an email queued | one plain sentence under "Checked behind the screen" |
| **Not tried** | it cannot be reached from here | the reason, under "Not tried" |

A story with a visible half and a hidden half is Filmed, with a check for the hidden half.

**Nothing to see.** A change no person can see or use — a refactor, a build script — has no stories, so it has no proof page. Its proof is one line: what proves it (which tests you ran after the last change, and that they passed). Give that line where the proof link would go, and stop here.

## 2. Find the rig

The **rig** is whatever films this project's app. Look for it in the project's `CLAUDE.md`, in a `stories` or `proof` script in its task runner, and in `*.story.*` files. A project with none gets one first: follow [RIG.md](RIG.md).

Film the **real app**: the build a person would use, running for real, its own code doing the work from the click through to the saved data. The app itself is never stood in for. Only what lies outside it can be — a payment provider, somebody else's inbox, a second person — and every stand-in goes on the page.

Film on test data that is plainly test data, and clear it away afterwards, so nothing from a film turns up where people will see it.

## 3. Film

Write one story file for the ticket, beside the project's others. Where the rig is the camera (`film.mjs`), [STORY.md](STORY.md) shows how one is written; another rig's own story files show its way. Each story carries its number from the PRD, a short name, and the story in the person's own words. Act it the way a person would, one step at a time: say what is about to happen, do it, rest on the result.

A story that fails has found something. Fix the app and film again; the story stays as the PRD wrote it. What you fixed goes on the page under "Found while filming". A failure you cannot fix from here stays on the page, marked failed.

The story file and the rig are part of the project and are committed with the work. The films are made again by filming, so `proof/` stays out of git.

Done when every Filmed story has a film and every Checked story has its check.

## 4. Watch your own films

Look at every film before I do. The camera leaves a sheet beside each one, in `proof/<ticket>/look/`: up to twelve frames spread over the whole film, the last frame among them. Open each sheet and look at it. For a film from another rig, lay its frames out the same way with ffmpeg.

In every film: the pointer is on the thing the words name, the last frame shows what the story claims, and no password, key or real person's details are on screen. Film again whatever fails that look.

## 5. Hand it over

The rig leaves `proof/<ticket>/`: the proof page (`index.html`) with its films and stills beside it. Publish `index.html` and the `.mp4`, `.jpg` and `.png` files beside it as one page, private to me, under the proof page's own title (`PROJ-48 story films`); the `look/` folder stays behind. That page's address is the **proof link**. Filming the same ticket again republishes to the page that already carries that title, so the link I hold stays good. If files inside the project folder are refused, publish a copy from your scratch folder.

The proof link goes where the review happens: a comment on the ticket, and the first line of the PR. Called before the PR is open, give the link back to the caller, which opens the PR with it. With nothing to publish with, give the path to `index.html` instead and say that is why.

## 6. Report

Lead with the proof link. Then one line per story in plain words: what a person can now do, and whether it was filmed, checked or not tried. Then the stand-ins, and anything found while filming.
