// The camera. Films a user story in the real app, so a person reviews finished
// work by watching it: a pointer and a line of words are drawn over the page,
// each step is slowed to a pace a person can follow, and the film and what was
// checked behind the screen are kept in proof/<ticket>/ with one proof page to
// watch them on. Beside each film, in look/, is a sheet of its frames: the
// whole film at a glance, for whoever filmed it to check before handing over.
//
// The same file in every project. It was copied from the prove skill
// (~/.claude/skills/prove/film.mjs): change it there, then copy it again.
//
//   node film.mjs             film every *.story.mjs (or .ts) beside this file
//   node film.mjs ward-48     only the story files named for ward-48
//
// Run this way, each proof starts afresh: what an earlier run left in its
// folder is cleared, so the proof page shows this run and nothing older.
//
// Filming needs ffmpeg on this computer, and the `playwright` package for
// web(). A story made only of checks needs neither.
// Films any page Chromium draws: a website, or an Electron window you open
// yourself and hand to open().

import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))

/** Words made safe as one file or folder name, so a ticket key such as "#48"
 *  or a branch such as "fix/header" can never reach outside the proof folder. */
const fileName = words =>
  String(words ?? '')
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')

/** Where a proof is kept, by its name: the ticket key, or the branch where the
 *  work has no ticket. Not in git: it is made again by filming. */
export const proofFolder = proof => {
  const folder = fileName(proof)
  if (!folder) throw new Error('A story needs to say whose proof it is: give it a ticket key, or a branch where the work has no ticket.')
  return path.join(path.resolve(process.env.PROOF_DIR || 'proof'), folder)
}

/** Every story filmed in this run, as film() left it. */
const filmed = []

/** Set when this file is run as a command, and the proofs it has begun. */
let afresh = false
const begun = new Set()

/** Every story this run has filmed, by proof and number. */
const numbered = new Set()

/** A proof's folder. Run as a command, the first story to reach it clears out
 *  what an earlier run left: a story since dropped or renumbered must not stay
 *  on the page as if it had just been filmed. */
const begin = proof => {
  const folder = proofFolder(proof)
  mkdirSync(folder, { recursive: true })
  if (afresh && !begun.has(folder)) {
    for (const old of readdirSync(folder)) if (/\.(json|mp4|jpg|png|html)$/.test(old)) rmSync(path.join(folder, old), { force: true })
    for (const made of ['raw', 'look']) rmSync(path.join(folder, made), { recursive: true, force: true })
  }
  begun.add(folder)
  return folder
}

const slug = words =>
  String(words)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

const firstLine = problem => (problem instanceof Error ? problem.message : String(problem)).split('\n')[0] ?? ''

/** Story 2 before story 10. */
const byNumber = (a, b) => a.localeCompare(b, undefined, { numeric: true })

/** A list as it was given, or the one thing given where a list was meant. */
const listed = given => [given ?? []].flat()

const tally = (works, all) => `${works} of ${all} ${all === 1 ? 'story works' : 'stories work'}`

/** Drawn over the page for the film only: a pointer that follows the mouse,
 *  a ring where it clicks, and a line of words along the bottom. */
const DRAW_OVER = `(() => {
  const draw = () => {
    if (!document.documentElement || document.getElementById('film-pointer')) return
    const put = (id, css) => {
      const el = document.createElement('div')
      el.id = id
      el.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;' + css
      document.documentElement.appendChild(el)
      return el
    }
    // Hidden until it is known where the pointer is, so a page that has just
    // loaded never shows one waiting in the corner.
    const pointer = put('film-pointer', 'left:0;top:0;width:22px;height:22px;margin:-3px 0 0 -3px;transition:transform .05s linear;display:none;')
    pointer.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2l15 8-6.5 1.8L9 18z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    const ring = put('film-ring', 'left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #ffb020;opacity:0;')
    const words = put('film-words', 'left:0;right:0;bottom:0;padding:10px 18px;font:600 15px/1.35 system-ui,sans-serif;color:#fff;background:rgba(12,14,20,.92);border-top:2px solid #ffb020;display:none;')
    const moved = (x, y) => 'translate(' + x + 'px,' + y + 'px)'
    const point = (x, y) => { pointer.style.display = 'block'; pointer.style.transform = moved(x, y) }
    const click = (x, y) => {
      ring.style.transition = 'none'
      ring.style.transform = moved(x, y) + ' scale(.4)'
      ring.style.opacity = '1'
      requestAnimationFrame(() => {
        ring.style.transition = 'transform .45s ease-out, opacity .45s ease-out'
        ring.style.transform = moved(x, y) + ' scale(1.25)'
        ring.style.opacity = '0'
      })
    }
    window.addEventListener('mousemove', (e) => point(e.clientX, e.clientY), true)
    window.addEventListener('mousedown', (e) => click(e.clientX, e.clientY), true)
    // The camera says where it points and clicks as well: inside an embedded
    // frame, this page hears nothing of the mouse.
    window.__filmPoint = point
    window.__filmClick = click
    window.__filmSay = (said) => { words.textContent = said; words.style.display = said ? 'block' : 'none' }
  }
  if (document.documentElement) draw()
  else document.addEventListener('DOMContentLoaded', draw, { once: true })
})()`

let ffmpegFound = false
const needFfmpeg = () => {
  if (ffmpegFound) return
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore', windowsHide: true })
    ffmpegFound = true
  } catch {
    throw new Error('Filming needs ffmpeg on this computer, and it was not found. Install it (winget install ffmpeg, brew install ffmpeg, or apt-get install ffmpeg), then film again.')
  }
}

/** Up to twelve frames spread evenly over the whole film, the last frame always
 *  among them: enough to see, in one look, everything the film shows. */
const spread = (shots, end) => {
  const start = shots[0].drawnAt
  const count = Math.min(12, Math.max(2, Math.ceil((end - start) / 1.5)))
  const picked = []
  for (let i = 0; i < count; i++) {
    const when = start + ((end - start) * i) / (count - 1)
    // What was on screen at that moment: the last frame drawn by then.
    picked.push(shots.findLast(shot => shot.drawnAt <= when) ?? shots[0])
  }
  picked[picked.length - 1] = shots[shots.length - 1]
  return picked
}

const ffmpeg = (frames, args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { cwd: frames, windowsHide: true })

/** A camera on one page: every frame the page draws, kept with when it was
 *  drawn, then put together as one film. The frames are asked of the page
 *  itself, which works for a browser tab and for an Electron window alike. */
const camera = async (page, frames) => {
  mkdirSync(frames, { recursive: true })
  const shots = []
  const session = await page.context().newCDPSession(page)
  session.on('Page.screencastFrame', frame => {
    const file = `${String(shots.length).padStart(5, '0')}.jpg`
    writeFileSync(path.join(frames, file), Buffer.from(frame.data, 'base64'))
    shots.push({ file, drawnAt: frame.metadata.timestamp ?? Date.now() / 1000 })
    void session.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => undefined)
  })
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 })
  return {
    /** Stops filming and writes the film, its still and its sheet of frames.
     *  False when the page drew nothing. */
    cut: async ({ film, still, sheet }) => {
      const end = Math.max(Date.now() / 1000, shots[shots.length - 1]?.drawnAt ?? 0)
      await session.send('Page.stopScreencast').catch(() => undefined)
      if (shots.length === 0) return false
      const last = shots[shots.length - 1]
      // Each frame stays up until the next was drawn; the last, until the cut.
      const lines = shots.flatMap((shot, i) => [`file '${shot.file}'`, `duration ${Math.max(0.02, (shots[i + 1]?.drawnAt ?? end) - shot.drawnAt).toFixed(3)}`])
      writeFileSync(path.join(frames, 'frames.txt'), `${[...lines, `file '${last.file}'`].join('\n')}\n`)
      ffmpeg(frames, ['-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-vf', 'fps=25,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', film])
      // The last frame is how the story ended: kept as the film's still.
      copyFileSync(path.join(frames, last.file), still)
      // The sheet is for whoever filmed it. Failing to make one says so and
      // leaves the film standing: the story did not fail.
      try {
        const picked = spread(shots, end)
        writeFileSync(path.join(frames, 'sheet.txt'), `${picked.map(shot => `file '${shot.file}'\nduration 1`).join('\n')}\n`)
        mkdirSync(path.dirname(sheet), { recursive: true })
        ffmpeg(frames, ['-f', 'concat', '-safe', '0', '-i', 'sheet.txt', '-vf', `scale=480:-2,tile=4x${Math.ceil(picked.length / 4)}:padding=6:margin=6`, '-frames:v', '1', '-q:v', '4', sheet])
      } catch (problem) {
        console.warn(`  No sheet of frames for ${path.basename(film)}: ${firstLine(problem)}`)
      }
      return true
    },
  }
}

/** The hands that work the app in front of the camera. `inFront` throws once
 *  this screen is no longer the one being filmed. */
const stageOn = (page, inFront) => {
  let pointerAt = { x: 40, y: 40 }
  let words = ''
  const rest = (ms = 900) => page.waitForTimeout(ms)
  /** Has what is drawn over the page show something: see DRAW_OVER. */
  const draw = (what, ...given) => page.evaluate(([name, ...told]) => window[name]?.(...told), [what, ...given]).catch(() => undefined)
  const caption = () => draw('__filmSay', words)
  const point = () => draw('__filmPoint', pointerAt.x, pointerAt.y)
  // A new page starts with no words and no pointer: put both back.
  const settle = () => {
    void caption()
    void point()
  }
  page.on('domcontentloaded', settle)
  page.on('load', settle)
  // The real mouse starts where the pointer is drawn.
  void page.mouse.move(pointerAt.x, pointerAt.y).catch(() => undefined)
  settle()
  /** Waits for it to show and brings it where a person watching can see it.
   *  The line of words covers the foot of the page, so what sits under it, or
   *  off the page, is brought to the middle. Answers where it now is. */
  const bring = async (what, wait) => {
    await what.waitFor({ state: 'visible', timeout: wait })
    const tall = await page.evaluate(() => window.innerHeight)
    const box = await what.boundingBox()
    if (box && box.y >= 0 && box.y + Math.min(box.height, 60) <= tall - 64) return box
    await what.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
    await rest(350)
    return what.boundingBox()
  }
  const moveTo = async what => {
    const box = await bring(what, 15_000)
    if (!box) throw new Error('nothing to point at')
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const far = Math.hypot(to.x - pointerAt.x, to.y - pointerAt.y)
    await page.mouse.move(to.x, to.y, { steps: Math.max(12, Math.round(far / 14)) })
    pointerAt = to
    await point()
    await rest(250)
    return to
  }
  const press = async what => {
    const to = await moveTo(what)
    await draw('__filmClick', to.x, to.y)
    await page.mouse.click(to.x, to.y)
  }
  /** A hand works only the screen in front of the camera. */
  const hand = work => async (...given) => {
    inFront()
    return work(...given)
  }
  return {
    page,
    /** Rests, so a person watching can take the screen in. */
    rest: hand(rest),
    /** Says what is about to happen, in a line under the page. */
    say: hand(async said => {
      words = said
      await caption()
      await rest(1100)
    }),
    /** Moves the pointer to it, as a hand would, then clicks. */
    click: hand(async what => {
      await press(what)
      await rest(600)
    }),
    /** Clicks into a field and types, a key at a time. Clears what was there. */
    type: hand(async (field, typed) => {
      await press(field)
      await field.fill('')
      await field.pressSequentially(typed, { delay: 45 })
      await rest(500)
    }),
    /** Waits for it to show, brings it into view, then rests on it long enough
     *  to read. */
    see: hand(async what => {
      await bring(what, 20_000)
      await rest(1500)
    }),
  }
}

/**
 * Films one story and keeps what it came to. A story that fails is still kept,
 * film and all, marked as failed. Answers whether it worked.
 *
 * story: { ticket, id, name, says, standIns? }
 *   ticket   the ticket key. Work with no ticket gives `branch` instead
 *   id       the story's number in the PRD, so films line up with it
 *   says     the story in the person's words: "Signed out, I can still…"
 *   standIns what stood in for the real thing in this story only
 *
 * act is handed:
 *   open(of, start)   opens the app in front of the camera. `of` names whose
 *                     screen it is ("Mara's phone"). `start` opens the app and
 *                     answers { page, close }: use web(url), or your own.
 *                     One screen is filmed at a time: opening the next closes
 *                     the one before, and each is a film of its own.
 *   close()           closes the screen in front of the camera
 *   check(words, holds)  checks something the film cannot show, and says so
 *                     on the page in those plain words. `holds` is the answer,
 *                     a promise of it, or a function that gives either.
 */
export async function film(story, act) {
  const proof = story.ticket || story.branch
  const folder = begin(proof)
  const id = fileName(story.id)
  if (!id) throw new Error(`A story needs its number: "${story.name}" has none.`)
  if (numbered.has(`${folder}/${id}`)) throw new Error(`Two stories of ${proof} are numbered ${id}: the second would write over the first.`)
  numbered.add(`${folder}/${id}`)
  const told = {
    ...(story.ticket ? { ticket: String(story.ticket) } : { branch: String(story.branch) }),
    id,
    name: story.name,
    says: story.says ?? '',
    passed: false,
    problem: '',
    films: [],
    pictures: [],
    checked: [],
    standIns: listed(story.standIns),
    filmedAt: new Date().toISOString(),
  }
  /** The screen now in front of the camera, if any. */
  let screen = null

  const close = async () => {
    if (!screen) return
    const { page, of, shut, filming, frames } = screen
    screen = null
    await page.waitForTimeout(900).catch(() => undefined)
    const name = `${told.id}-${told.films.length + 1}-${slug(of)}`
    const kept = { of, file: `${name}.mp4`, still: `${name}.jpg` }
    try {
      const cut = await filming.cut({ film: path.join(folder, kept.file), still: path.join(folder, kept.still), sheet: path.join(folder, 'look', `${name}.jpg`) })
      // A screen that drew nothing leaves no film, and no film is no proof.
      if (!cut) throw new Error(`${of} drew nothing, so there is no film of it.`)
      told.films.push(kept)
    } finally {
      await Promise.resolve(shut?.()).catch(() => undefined)
      rmSync(frames, { recursive: true, force: true })
    }
  }

  const telling = {
    close,
    open: async (of, start) => {
      needFfmpeg()
      await close()
      const opened = await start()
      const page = opened.page
      const frames = path.join(folder, 'raw', `${told.id}-${told.films.length + 1}`)
      try {
        await page.addInitScript(DRAW_OVER)
        await page.evaluate(DRAW_OVER).catch(() => undefined)
        screen = { page, of, shut: opened.close, filming: await camera(page, frames), frames }
      } catch (problem) {
        // The app opened but could not be filmed: close it, or it is left running.
        await Promise.resolve(opened.close?.()).catch(() => undefined)
        throw problem
      }
      const stage = stageOn(page, () => {
        if (screen?.page !== page) throw new Error(`${of} is closed. One screen is in front of the camera at a time: opening the next closes the one before. Open it again to come back to it.`)
      })
      await stage.rest(400) // Lets the first frame be of the app, with the pointer on it.
      return stage
    },
    check: async (words, holds) => {
      // Awaited either way: a promise handed over as it is must not count as true.
      const held = await (typeof holds === 'function' ? holds() : holds)
      if (!held) throw new Error(`Not so: ${words}`)
      told.checked.push(words)
    },
  }

  try {
    await act(telling)
    told.passed = true
  } catch (problem) {
    told.problem = firstLine(problem)
    await screen?.page
      .screenshot({ path: path.join(folder, `${told.id}-failed.png`) })
      .then(() => told.pictures.push({ name: 'Where it failed', file: `${told.id}-failed.png` }))
      .catch(() => undefined)
  }
  // A story with no film is not proof, whatever its steps did.
  await close().catch(problem => {
    told.passed = false
    told.problem ||= `The film could not be put together. ${firstLine(problem)}`
  })
  rmSync(path.join(folder, 'raw'), { recursive: true, force: true })
  writeFileSync(path.join(folder, `${told.id}.json`), `${JSON.stringify(told, null, 2)}\n`)
  writeProofPage(proof)
  filmed.push({ ...told, proof })
  console.log(`${outcome(told).mark} ${proof} story ${told.id}: ${told.name}${told.problem ? `\n    ${told.problem}` : ''}`)
  return told.passed
}

/**
 * Says what a proof is of as a whole. `proof` is its name: the ticket key, or
 * the branch where the work has no ticket.
 *   title     the ticket's title, which heads the proof page
 *   standIns  what stood in for the real thing in every story
 *   notTried  what the films do not cover, said plainly
 *   found     what filming turned up that a person should know
 */
export function about(proof, { title = '', standIns = [], notTried = [], found = [] } = {}) {
  const folder = begin(proof)
  writeFileSync(path.join(folder, 'about.json'), `${JSON.stringify({ title, standIns, notTried, found }, null, 2)}\n`)
  writeProofPage(proof)
}

/** Opens a web app in a browser of its own, for open(). Needs `playwright`. */
export async function web(url, { width = 1280, height = 800, ...context } = {}) {
  const { chromium } = await import('playwright')
  const browser = await launch(chromium)
  try {
    const page = await (await browser.newContext({ viewport: { width, height }, ...context })).newPage()
    await page.goto(url)
    return { page, close: () => browser.close() }
  } catch (problem) {
    // The app could not be reached: close the browser, or it is left running.
    await browser.close().catch(() => undefined)
    throw problem
  }
}

/** Playwright's own Chromium when it is installed, else the Chrome or Edge
 *  already on this computer, so filming needs no download of its own. */
const launch = async chromium => {
  const why = []
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try {
      return await chromium.launch(channel ? { channel } : {})
    } catch (problem) {
      why.push(`${channel ?? 'chromium'}: ${firstLine(problem)}`)
    }
  }
  throw new Error(`Found no browser to film in. Install one with: npx playwright install chromium\n${why.join('\n')}`)
}

/** Writes the proof page: the one page a person watches a proof's stories on,
 *  from every story kept in its folder. A story file written by hand (a phone
 *  rig does this) may leave out whatever it has nothing to say for, and may
 *  give one thing where a list was meant. */
export function writeProofPage(proof) {
  const folder = proofFolder(proof)
  const kept = name => JSON.parse(readFileSync(path.join(folder, name), 'utf8'))
  const said = existsSync(path.join(folder, 'about.json')) ? kept('about.json') : {}
  const whole = { title: said.title ?? '', standIns: listed(said.standIns), notTried: listed(said.notTried), found: listed(said.found) }
  const stories = readdirSync(folder)
    .filter(name => name.endsWith('.json') && name !== 'about.json')
    .sort(byNumber)
    .map(name => kept(name))
    .map(told => ({ says: '', problem: '', ...told, films: listed(told.films), pictures: listed(told.pictures), checked: listed(told.checked), standIns: listed(told.standIns) }))
  writeFileSync(path.join(folder, 'index.html'), proofPage(proof, whole, stories))
}

// --- The proof page ----------------------------------------------------------

const safe = words => String(words).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const list = items => `<ul>${items.map(item => `<li>${safe(item)}</li>`).join('')}</ul>`

const STYLE = `
:root {
  /* One column of stories, each a film above what it proves. */
  --paper: #f4f5f1; --card: #ffffff; --ink: #161b22; --soft: #5b6470; --line: #d9dcd3;
  --mark: #2f5bd0; --good: #1c7c4a; --good-wash: #e2f3e9; --bad: #b3261e; --bad-wash: #fbe6e4;
  --display: 'Fraunces', Georgia, serif; --body: 'IBM Plex Sans', system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) { :root {
  --paper: #12151a; --card: #1a1f27; --ink: #e9ecf1; --soft: #9aa4b2; --line: #2c333e;
  --mark: #8fb0ff; --good: #6fd29b; --good-wash: #16301f; --bad: #ff8f86; --bad-wash: #3a1917; color-scheme: dark; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 16px/1.55 var(--body); }
main { max-width: 1060px; margin: 0 auto; padding: 36px 20px 80px; display: grid; gap: 28px; }
h1 { font: 600 34px/1.15 var(--display); margin: 0; text-wrap: balance; }
h2 { font: 600 22px/1.25 var(--display); margin: 0; text-wrap: balance; }
h3 { font: 600 12px/1.3 var(--body); letter-spacing: .08em; text-transform: uppercase; color: var(--soft); margin: 0 0 6px; }
p { margin: 0; } ul { margin: 0; padding-left: 20px; } li + li { margin-top: 4px; }
.whose { font: 600 13px/1.3 var(--body); letter-spacing: .08em; color: var(--mark); }
.top { display: grid; gap: 14px; }
.tally { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.when { color: var(--soft); font-size: 14px; }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 11px; border-radius: 999px; font: 600 13px/1.4 var(--body); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pill.good { background: var(--good-wash); color: var(--good); } .pill.bad { background: var(--bad-wash); color: var(--bad); }
.contents { display: grid; gap: 6px; padding: 0; margin: 0; list-style: none; }
.contents a { color: inherit; text-decoration: none; display: flex; gap: 10px; align-items: baseline; }
.contents a:hover span:last-child, .contents a:focus-visible span:last-child { text-decoration: underline; }
.notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.note, .story { background: var(--card); border: 1px solid var(--line); border-radius: 10px; min-width: 0; }
.note { padding: 16px 18px; font-size: 15px; }
.story { padding: 22px; display: grid; gap: 16px; border-left: 5px solid var(--good); }
.story.failed { border-left-color: var(--bad); }
.story-head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
.says { color: var(--soft); max-width: 65ch; }
.screen { display: grid; gap: 6px; min-width: 0; }
.screen-of { font: 600 13px/1.3 var(--body); color: var(--soft); }
video, img { width: 100%; max-width: 100%; height: auto; border-radius: 6px; border: 1px solid var(--line); background: #11131a; display: block; }
.behind { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; font-size: 15px; }
.problem { background: var(--bad-wash); color: var(--bad); padding: 10px 14px; border-radius: 6px; font-weight: 600; overflow-wrap: anywhere; }
a:focus-visible, video:focus-visible { outline: 2px solid var(--mark); outline-offset: 2px; }
`

/** How a story came out: its mark, its tone on the page, and the words on its
 *  pill. One that passed on checks alone says so, since nobody watched it. */
const outcome = story => ({
  mark: story.passed ? '✓' : '✗',
  tone: story.passed ? 'good' : 'bad',
  words: !story.passed ? 'Failed' : story.films.length ? 'Works' : 'Checked, no film',
})

const storyBlock = story => `
<section class="story${story.passed ? '' : ' failed'}" id="story-${safe(story.id)}">
  <div class="story-head">
    <h2>${safe(story.id)}. ${safe(story.name)}</h2>
    <span class="pill ${outcome(story).tone}">${outcome(story).mark} ${outcome(story).words}</span>
  </div>
  ${story.says ? `<p class="says">${safe(story.says)}</p>` : ''}
  ${story.problem ? `<p class="problem">${safe(story.problem)}</p>` : ''}
  ${story.films
    .map(
      taken => `<div class="screen">
    <div class="screen-of">${safe(taken.of)}</div>
    <video controls preload="metadata" playsinline${taken.still ? ` poster="${safe(taken.still)}"` : ''} src="${safe(taken.file)}"></video>
  </div>`,
    )
    .join('\n  ')}
  ${story.pictures
    .map(picture => `<div class="screen"><div class="screen-of">${safe(picture.name)}</div><img alt="${safe(picture.name)}" src="${safe(picture.file)}"></div>`)
    .join('\n  ')}
  <div class="behind">
    ${story.checked.length ? `<div><h3>Checked behind the screen</h3>${list(story.checked)}</div>` : ''}
    ${story.standIns.length ? `<div><h3>Stand-ins in this story</h3>${list(story.standIns)}</div>` : ''}
  </div>
</section>`

const day = when => new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** The whole proof page, as one html document. A proof with no film at all
 *  says it was checked, since nobody watched any of it happen. */
export function proofPage(proof, whole, stories) {
  const passed = stories.filter(story => story.passed).length
  const failed = stories.length - passed
  const title = `${proof} story films`
  const how = stories.some(story => story.films.length) ? 'Filmed' : 'Checked'
  const last = stories.map(story => story.filmedAt).filter(Boolean).sort().pop()
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(title)}</title>
<meta name="claude:search" content="Films of the user stories for ${safe(proof)}, each recorded in the real app. A reviewer watches each film, reads what was checked behind the screen, and sees what stood in for the real thing and what was not tried. A proof page, also called a walkthrough.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=IBM+Plex+Sans:wght@400;600&display=swap">
<style>${STYLE}</style>
</head>
<body>
<main>
  <header class="top">
    <div class="whose">${safe(proof)} · ${how.toUpperCase()} IN THE REAL APP</div>
    <h1>${safe(whole.title || title)}</h1>
    <div class="tally">
      <span class="pill ${failed ? 'bad' : 'good'}">${tally(passed, stories.length)}</span>
      ${failed ? `<span class="pill bad">${failed} failed</span>` : ''}
      ${last ? `<span class="when">${how} ${safe(day(last))}</span>` : ''}
    </div>
    <ol class="contents">
      ${stories.map(story => `<li><a href="#story-${safe(story.id)}"><span class="pill ${outcome(story).tone}">${outcome(story).mark}</span><span>${safe(story.id)}. ${safe(story.name)}</span></a></li>`).join('\n      ')}
    </ol>
  </header>
  <div class="notes">
    ${whole.found.length ? `<div class="note"><h3>Found while filming</h3>${list(whole.found)}</div>` : ''}
    ${whole.standIns.length ? `<div class="note"><h3>What was a stand-in</h3>${list(whole.standIns)}</div>` : ''}
    ${whole.notTried.length ? `<div class="note"><h3>Not tried</h3>${list(whole.notTried)}</div>` : ''}
  </div>
  ${stories.map(storyBlock).join('\n')}
</main>
</body>
</html>
`
}

// --- Run as a command: film the story files beside this one ------------------

const STORY_FILE = /\.story\.m?[jt]s$/

/** Whether a story file is named for what was asked: as its whole name or a
 *  whole part of it, so asking for ward-4 does not film ward-40 as well. */
const namedFor = (file, asked) => {
  const name = file.toLowerCase().replace(STORY_FILE, '')
  return new RegExp(`(^|[^a-z0-9])${asked.replace(/\./g, '\\.')}($|[^a-z0-9])`).test(name)
}

async function filmAll(asked) {
  afresh = true
  const files = readdirSync(HERE)
    .filter(file => STORY_FILE.test(file) && (!asked || namedFor(file, asked)))
    .sort(byNumber)
  if (!files.length) {
    console.error(asked ? `No story file beside film.mjs is named for "${asked}".` : 'No *.story.mjs files beside film.mjs yet.')
    return 1
  }
  for (const name of files) {
    try {
      await import(pathToFileURL(path.join(HERE, name)).href)
    } catch (problem) {
      console.error(`✗ ${name} stopped before its stories finished: ${firstLine(problem)}`)
      return 1
    }
  }
  const works = filmed.filter(story => story.passed).length
  console.log(`\n${tally(works, filmed.length)}.`)
  for (const proof of new Set(filmed.map(story => story.proof))) console.log(`Watch: ${path.join(proofFolder(proof), 'index.html')}`)
  return filmed.length > 0 && works === filmed.length ? 0 : 1
}

/** The file as the disk names it, so a link or a differently-cased path to this
 *  file still counts as running it. */
const onDisk = file => {
  try {
    const real = realpathSync.native(file)
    return process.platform === 'win32' ? real.toLowerCase() : real
  } catch {
    return path.resolve(file)
  }
}

if (process.argv[1] && onDisk(process.argv[1]) === onDisk(fileURLToPath(import.meta.url))) {
  // After this file has finished loading, so the stories can import it. What
  // was asked for is read the way a proof's folder is named: "#48" asks for 48.
  setImmediate(() => filmAll(fileName(process.argv[2]).toLowerCase()).then(code => process.exit(code)))
}
