# Showrunner for OBS

Pick the game data you want on screen, place it freely in OBS, and direct your show from Foundry VTT.

**Early development version (0.2.0). Internal test, not published.**

What works: overlays (character stats, avatars, chat, turn order, text) on a transparent page for OBS at `/stream?showrunner`, the crop values of each one, and a map page without the Foundry interface.

- **Avatars:** choose any folder in the Showrunner window. The module looks for `name_obs` with any image extension. Case, accents and spaces do not matter.
- **Game View:** in the module settings choose the Observer User (a player, not a GM) and hide the Foundry interface on its page.
- **Send to OBS:** in OBS enable Tools > WebSocket Server Settings, paste the password once in OBS Connection, then one button creates and updates every crop.
- **Game Camera:** the observer's map follows tokens, the party or the active turn. Open it from the token controls or from the token menu.

- Foundry VTT 14, any system. D&D 5e has a full catalogue, other systems use token bars and data paths.
- `npm ci`, `npm test`, `npm run deploy`

Showrunner is an independent project, not affiliated with the OBS Project.
