# Arcade edition

## A six-step round

Choose **Play → Star Break** in English or **Jouer → Star Break** in French. Pick solo or 2–6 players on one screen, give each player a different name and deal the cards. A hand uses six different cards, starting at Easy and ending at Chaotic. Correct answers raise the pot from 100 to 3,200 points. Bank after any hit or risk the pot on the next question. A miss or a timeout clears this turn. Pass the phone after a turn. The next player must signal readiness before seeing their first card.

The 15-second clock starts on each question. Explanations and decisions take as long as you need. Select Untimed for a relaxed round. The browser keeps solo bests separately for the two clock settings. Star Break uses the mixed, anime and pop decks, which each have enough expert questions for six players. Scores belong to this match. Replaying takes you back to the setup with your names in place.

## Play together

- **Private room → One screen** offers the existing two-player quiz. **Guess Up** uses team clues, tap controls or orientation events in compatible browsers. The supplied art is split into four independent panels for Solo, Duel, Private Room and Guess Up. Small screens also use separate hero crops.
- **Private room → Online** supports 2–8 devices through the included guest server. Extract the archive, install Node.js 24 on the host and run `npm run party` or the network launcher. Open the private address it prints. Everyone should use the LAN address, including the host, so the invitation link works for other devices. An invite fills the code, then the player chooses a name and joins. Guests can change their avatar before joining. The local server retains rooms in memory until shutdown.
- The match result uses server standings. The avatar celebration has an animated rotating platform, the rival, an entrance you can replay, a round-by-round score race, a rematch and a 1080 × 1920 PNG result card. The card includes the player's name, avatar, rank, points, streak and answers marked as correct or missed. Save it locally and choose where to share it. A live account setup uses the Supabase project configuration described in the root instructions.

## Phone and offline play

Open the portable HTML for offline play. For browser installation, serve the local web build on HTTPS or localhost. Open it online once so the service worker can store the build. Use the browser's install option when available. The cache only contains static game files. Room requests require a running server. Guest-room controls switch to their offline state after an offline reload.

The web version is the complete Studio experience. Hosting on an ordinary private HTTP address enables party rooms. Phone motion and home screen installation depend on the browser's secure-context support. Guess Up also has buttons for passing and scoring.

## Reproduce the checks

Use Node 24, npm and Python 3. Run `npm ci`, then `npm run typecheck`, `npm test` and `npm run build:local`. The browser scripts use Playwright Chromium. Set JSQ_CHROME to the Chrome executable if needed.

- `node scripts/check-arcade-lobby.mjs` checks ten widths from 320 through 1366 pixels, score banking, the risk option, passing a turn, a timeout, results, replay and avatar editing.
- `node scripts/check-install.mjs` checks the manifest, the room marker, an offline navigation and a playable question from the cache.
- `npm run check:next` includes a two-browser private-room game, an invite link, a live victory and runner-up, score replay and download of both posters.
- `npm run check:online` checks two user accounts with the local server, including readiness, server scoring, a shared avatar, a rematch and a forfeit.
- `npm run check:web -- --file` and `npm run check:arcade` cover the portable game and established journeys. `npm run export:web` generates the Expo web export.
- `python scripts/package-game.py` extracts its ZIP, checks the files and tests the packaged server.
- The menu drawings live in `scripts/arcade-icons.mjs`. Install the project skill with `npx skills add nilbuild/cute-icon --agent codex -y`, then run `node scripts/render-arcade-icons.mjs` to regenerate the inline artwork and contact sheet. See [third-party notices](../THIRD-PARTY-NOTICES.txt).
- The portrait preview uses a scripted perfect run with Aki as player. Playwright chooses answers using the game library. Run `node scripts/capture-break.mjs` with Playwright's FFmpeg installed, then `node scripts/finish-preview.mjs` to trim browser startup and mix the game's battle recording.
