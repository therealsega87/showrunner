# Showrunner for OBS

Pick the game data you want on screen, place it freely in OBS, and direct your show from Foundry VTT.

**Early development version (0.1.0). Internal test, not published.**

What works: overlays (character stats, avatars, chat, turn order, text) on a transparent page for OBS at `/stream?showrunner`, the crop values of each one, and a map page without the Foundry interface. OBS is not controlled yet.

- **Avatars:** put `name_obs.webp` in the avatar folder (default `showrunner-avatars` in the user data). Lowercase, no accents, spaces as `_`: "Sir Élan" is `sir_elan_obs.webp`.
- **Game View:** choose the OBS user in the Showrunner window, then log in as that user in OBS. It needs a player account, not a GM.

- Foundry VTT 14, any system. D&D 5e has a full catalogue, other systems use token bars and data paths.
- `npm ci`, `npm test`, `npm run deploy`

Showrunner is an independent project, not affiliated with the OBS Project.
