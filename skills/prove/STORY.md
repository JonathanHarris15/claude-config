# Writing a story file

For a project whose rig is the camera, `film.mjs`. A story file sits beside it, one per ticket and named for it: `proj-48.story.mjs` (or `.ts`, where the project's Node runs TypeScript as it is).

```js
import { about, film, web } from './film.mjs'

const ticket = 'PROJ-48'

await film(
  { ticket, id: 1, name: 'An outfit can be saved', says: 'As Mara, I can save the outfit I built and find it again under Saved.' },
  async ({ open, check }) => {
    const mara = await open("Mara's browser", () => web('http://localhost:5173'))
    await mara.say('Mara saves the outfit she built.')
    await mara.click(mara.page.getByRole('button', { name: 'Save outfit' }))
    await mara.see(mara.page.getByText('Saved to your outfits'))
    // outfitsOf is the project's own way of reading what was saved.
    await check("The outfit is stored under Mara's account", async () => (await outfitsOf('mara')).length === 1)
  },
)

about(ticket, {
  title: 'Save an outfit',
  standIns: ['Sign-in: a test account made for the film'],
  notTried: ['Saving with no connection: the test build cannot go offline'],
  found: [],
})
```

- **`film(story, act)`** films one story. `id` is its number in the PRD, `name` a short title, and `says` the story in the person's own words. Work with no ticket gives `branch` where `ticket` would go.
- **`open(of, start)`** opens the app in front of the camera and gives back the hands: `say`, `click`, `type`, `see`, `rest`, and `page` for anything else. `of` names whose screen it is. `web(url)` starts a browser; for an Electron app, pass your own `start` that launches it and answers `{ page, close }`.
- **One screen is filmed at a time.** A second person is a second `open`: it closes the screen before it and starts a film of its own. To come back to the first person, open their screen again.
- **`check(words, holds)`** is for what the film cannot show. The words go on the proof page as written, so write them for me, as a sentence about the app.
- **`about(ticket, …)`** says what holds for the whole ticket: its title, every stand-in, everything not tried, and what filming turned up.
- Start the app the way a person gets it — the project's own start or build command — before the stories, and stop it after.

`node film.mjs proj-48` films the story files named for that ticket and starts its proof afresh, so the proof page shows this run and nothing older. With no name it films every story file, which makes the folder a check the project can run end to end. It exits with a failure when any story fails.
