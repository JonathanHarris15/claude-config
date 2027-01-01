// What the camera promises without a browser: how a story is kept, what the
// proof page says about it, and what the command answers. Filming itself needs
// playwright and a real app, so a project's own stories cover that.
//   node --test 'skills/prove/test/*.test.mjs'

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const CAMERA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'film.mjs')

process.env.PROOF_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'proof-'))
const { about, film, proofFolder, proofPage, writeProofPage } = await import('../film.mjs')

const kept = (proof, id) => JSON.parse(fs.readFileSync(path.join(proofFolder(proof), `${id}.json`), 'utf8'))
const pageOf = proof => fs.readFileSync(path.join(proofFolder(proof), 'index.html'), 'utf8')
const holds = async ({ check }) => check('It holds', true)

test('a story of checks alone passes, and the page says nobody watched it', async () => {
  const worked = await film({ ticket: 'T-1', id: 1, name: 'The total is saved', says: 'My total is still there tomorrow.' }, async ({ check }) => {
    await check('The total is stored against my account', async () => true)
  })
  assert.equal(worked, true)
  assert.deepEqual(kept('T-1', 1).checked, ['The total is stored against my account'])
  assert.match(pageOf('T-1'), /Checked, no film/)
  assert.match(pageOf('T-1'), /1 of 1 story works/)
  assert.match(pageOf('T-1'), /CHECKED IN THE REAL APP/)
  assert.doesNotMatch(pageOf('T-1'), /FILMED/)
})

test('a check that does not hold fails the story, in the words it was given', async () => {
  const worked = await film({ ticket: 'T-2', id: 1, name: 'The email goes out', says: '' }, async ({ check }) => {
    await check('An email is waiting to be sent', false)
  })
  assert.equal(worked, false)
  assert.equal(kept('T-2', 1).passed, false)
  assert.equal(kept('T-2', 1).problem, 'Not so: An email is waiting to be sent')
  assert.match(pageOf('T-2'), /✗ Failed/)
  assert.match(pageOf('T-2'), /0 of 1 story works/)
})

test('a check handed a promise waits for its answer', async () => {
  const worked = await film({ ticket: 'T-11', id: 1, name: 'The row is saved', says: '' }, async ({ check }) => {
    await check('The row is saved', Promise.resolve(false))
  })
  assert.equal(worked, false)
  assert.equal(kept('T-11', 1).problem, 'Not so: The row is saved')
})

test('a story that throws is kept as failed and never stops the next one', async () => {
  const first = await film({ ticket: 'T-3', id: 1, name: 'Breaks', says: '' }, async () => {
    throw new Error('the button was not there\nat somewhere deep')
  })
  const second = await film({ ticket: 'T-3', id: 2, name: 'Holds', says: '' }, holds)
  assert.deepEqual([first, second], [false, true])
  assert.equal(kept('T-3', 1).problem, 'the button was not there')
  assert.match(pageOf('T-3'), /1 of 2 stories work/)
  assert.match(pageOf('T-3'), /1 failed/)
})

test('the page names every stand-in, what was not tried and what filming found', async () => {
  await film({ ticket: 'T-4', id: 1, name: 'Pays', says: '', standIns: ['The card is a test card'] }, holds)
  about('T-4', { title: 'Paying for an order', standIns: ['The bank is faked'], notTried: ['A declined card'], found: ['The receipt showed the wrong date'] })
  const html = pageOf('T-4')
  for (const said of ['Paying for an order', 'The card is a test card', 'The bank is faked', 'A declined card', 'The receipt showed the wrong date']) assert.ok(html.includes(said), said)
})

test('the page is safe to publish: words are escaped, and it says what it is', () => {
  const html = proofPage('T-5', { title: '', standIns: [], notTried: [], found: [] }, [
    { id: '1', name: '<script>alert(1)</script>', says: 'a "quoted" & odd story', passed: true, problem: '', films: [{ of: 'Phone', file: '1-1-phone.mp4', still: '1-1-phone.jpg' }], pictures: [], checked: [], standIns: [] },
  ])
  assert.ok(html.startsWith('<!DOCTYPE html>'))
  assert.ok(!html.includes('<script>alert(1)</script>'))
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.match(html, /<title>T-5 story films<\/title>\s*<meta name="claude:search"/)
  assert.match(html, /<video controls preload="metadata" playsinline poster="1-1-phone.jpg" src="1-1-phone.mp4">/)
  assert.match(html, /✓ Works/)
  assert.match(html, /FILMED IN THE REAL APP/)
})

test('work with no ticket is proved under its branch', async () => {
  assert.equal(await film({ branch: 'fix/header', id: 1, name: 'The header reads right', says: '' }, holds), true)
  assert.equal(path.basename(proofFolder('fix/header')), 'fix-header')
  assert.equal(kept('fix/header', 1).branch, 'fix/header')
  assert.equal('ticket' in kept('fix/header', 1), false)
  assert.match(pageOf('fix/header'), /fix\/header story films/)
})

test('no name can reach outside the proof folder, and a story with none is refused', async () => {
  const root = path.resolve(process.env.PROOF_DIR)
  for (const name of ['#48', 'a/../b', 'C:\\Windows', ' WARD 48 ', '.hidden', 'x/../../y']) assert.equal(path.dirname(proofFolder(name)), root, name)
  assert.equal(path.basename(proofFolder('#48')), '48')
  for (const name of ['', '..', '../..', '/', undefined]) assert.throws(() => proofFolder(name), /whose proof/, String(name))
  await assert.rejects(film({ id: 1, name: 'Belongs to nothing', says: '' }, holds), /whose proof/)
  await assert.rejects(film({ ticket: 'T-7', name: 'Has no number', says: '' }, holds), /needs its number/)
})

test('two stories with one number are refused, since the second would write over the first', async () => {
  assert.equal(await film({ ticket: 'T-8', id: 1, name: 'First', says: '' }, holds), true)
  await assert.rejects(film({ ticket: 'T-8', id: 1, name: 'Second', says: '' }, holds), /numbered 1/)
  assert.equal(kept('T-8', 1).name, 'First')
})

test('a story written by hand may leave things out, or give one thing where a list was meant', () => {
  const folder = proofFolder('T-9')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, '1.json'), JSON.stringify({ id: '1', name: 'Filmed on a phone', passed: true, films: [{ of: 'A phone', file: '1.mp4' }], standIns: 'A test phone' }))
  fs.writeFileSync(path.join(folder, 'about.json'), JSON.stringify({ notTried: 'Held sideways' }))
  writeProofPage('T-9')
  assert.match(pageOf('T-9'), /Filmed on a phone/)
  assert.match(pageOf('T-9'), /src="1\.mp4"/)
  assert.match(pageOf('T-9'), /✓ Works/)
  assert.match(pageOf('T-9'), /<li>A test phone<\/li>/)
  assert.match(pageOf('T-9'), /<li>Held sideways<\/li>/)
})

test('the command films every story file beside it and answers whether all worked', () => {
  const stories = fs.mkdtempSync(path.join(os.tmpdir(), 'stories-'))
  fs.copyFileSync(CAMERA, path.join(stories, 'film.mjs'))
  const run = (...words) => spawnSync(process.execPath, [path.join(stories, 'film.mjs'), ...words], { cwd: stories, encoding: 'utf8', env: { ...process.env, PROOF_DIR: path.join(stories, 'proof') } })
  const story = (id, works) => `import { film } from './film.mjs'\nawait film({ ticket: 'T-6', id: ${id}, name: 'Story ${id}', says: '' }, async ({ check }) => check('It holds', ${works}))\n`

  assert.equal(run().status, 1, 'no story files is not a pass')

  fs.writeFileSync(path.join(stories, 'ward-4.story.mjs'), story(1, true))
  const good = run()
  assert.equal(good.status, 0, good.stdout + good.stderr)
  assert.match(good.stdout, /1 of 1 story works\./)
  assert.match(good.stdout, /Watch: .*index\.html/)

  fs.writeFileSync(path.join(stories, 'ward-40.story.mjs'), story(2, false))
  assert.equal(run().status, 1, 'one failed story fails the run')
  assert.equal(run('ward-4').status, 0, 'asking for ward-4 films ward-4 and leaves ward-40 alone')
  assert.equal(run('#WARD-4').status, 0, 'a name is read the way a proof folder is named')
  assert.equal(run('ward').status, 1, 'part of a name films every file that carries that part')
  assert.equal(run('war').status, 1, 'part of a word names nothing')
  assert.match(run('war').stderr, /No story file beside film\.mjs is named for "war"/)
  fs.rmSync(stories, { recursive: true, force: true })
})

test('run through a link to its folder, the command still films', () => {
  const stories = fs.mkdtempSync(path.join(os.tmpdir(), 'stories-'))
  const link = `${stories}-link`
  fs.copyFileSync(CAMERA, path.join(stories, 'film.mjs'))
  fs.writeFileSync(path.join(stories, 'one.story.mjs'), `import { film } from './film.mjs'\nawait film({ ticket: 'T-6', id: 1, name: 'Reached by a link', says: '' }, async ({ check }) => check('It holds', true))\n`)
  fs.symlinkSync(stories, link, 'junction')
  try {
    const ran = spawnSync(process.execPath, [path.join(link, 'film.mjs')], { cwd: stories, encoding: 'utf8', env: { ...process.env, PROOF_DIR: path.join(stories, 'proof') } })
    assert.equal(ran.status, 0, ran.stdout + ran.stderr)
    assert.match(ran.stdout, /1 of 1 story works\./)
  } finally {
    // The link alone: on Windows it is a junction, which is removed as a folder.
    if (process.platform === 'win32') fs.rmdirSync(link)
    else fs.unlinkSync(link)
    fs.rmSync(stories, { recursive: true, force: true })
  }
})

test('the command starts a proof afresh, so a story since dropped leaves the page', () => {
  const stories = fs.mkdtempSync(path.join(os.tmpdir(), 'stories-'))
  const proof = path.join(stories, 'proof', 'T-6')
  fs.copyFileSync(CAMERA, path.join(stories, 'film.mjs'))
  fs.writeFileSync(path.join(stories, 'one.story.mjs'), `import { film } from './film.mjs'\nawait film({ ticket: 'T-6', id: 1, name: 'Still here', says: '' }, async ({ check }) => check('It holds', true))\n`)
  fs.mkdirSync(path.join(proof, 'look'), { recursive: true })
  fs.writeFileSync(path.join(proof, '9.json'), JSON.stringify({ id: '9', name: 'Dropped since', passed: true }))
  for (const left of ['9-1-old.mp4', 'look/9-1-old.jpg', 'notes.txt']) fs.writeFileSync(path.join(proof, left), 'x')

  const ran = spawnSync(process.execPath, [path.join(stories, 'film.mjs')], { cwd: stories, encoding: 'utf8', env: { ...process.env, PROOF_DIR: path.join(stories, 'proof') } })
  assert.equal(ran.status, 0, ran.stdout + ran.stderr)
  const html = fs.readFileSync(path.join(proof, 'index.html'), 'utf8')
  assert.match(html, /Still here/)
  assert.doesNotMatch(html, /Dropped since/)
  assert.match(html, /1 of 1 story works/)
  assert.deepEqual(fs.readdirSync(proof).sort(), ['1.json', 'index.html', 'notes.txt'], 'only what the camera makes is cleared')
  fs.rmSync(stories, { recursive: true, force: true })
})

test('called from another runner, the camera leaves an older run alone', async () => {
  const folder = proofFolder('T-10')
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, '9.json'), JSON.stringify({ id: '9', name: 'From another worker', passed: true }))
  await film({ ticket: 'T-10', id: 1, name: 'This worker', says: '' }, holds)
  assert.match(pageOf('T-10'), /From another worker/)
  assert.match(pageOf('T-10'), /2 of 2 stories work/)
})
