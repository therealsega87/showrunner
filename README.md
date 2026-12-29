# Showrunner for OBS

Pick the game data you want on screen, place it freely in OBS, and direct your show from Foundry VTT.

**Early development version (0.3.0).**

What works: overlays (character stats, avatars, chat, turn order, text) on a transparent page for OBS at `/stream?showrunner`, the crop values of each one, and a map page without the Foundry interface.

- **Avatars:** choose any folder in the Showrunner window. The module looks for `name_obs` with any image extension. Case, accents and spaces do not matter.
- **Game View:** in the module settings choose the Observer User (a player, not a GM) and hide the Foundry interface on its page.
- **Send to OBS:** in OBS enable Tools > WebSocket Server Settings, paste the password once in OBS Connection, then one button creates and updates every crop.
- **Game Camera:** the observer's map follows tokens, the party or the active turn. Open it from the token controls or from the token menu.

- **Shared Images:** images shown to the players appear on the observer's page at the position and size you choose.

## Installation

In Foundry open **Add-on Modules**, click **Install Module** and paste this manifest URL:

```
https://github.com/therealsega87/showrunner/releases/latest/download/module.json
```

After every update, everyone at the table reloads with **Ctrl+F5**.

## Development

- Foundry VTT 14, any system. D&D 5e has a full catalogue, other systems use token bars and data paths.
- `npm ci`, `npm test`, `npm run deploy`

### Releases

1. Set the same version in `module.json` and `package.json`, and add it to `CHANGELOG.md`.
2. On GitHub publish a release with the tag `v` + that version, for example `v0.3.0`. The workflow tests the code, builds it and attaches `module.json` and `module.zip`.
3. A tag such as `v0.4.0-dev.1`, published as a pre-release, makes **Showrunner DEV**: a separate module that installs next to the stable one. Turn on only one of the two in a world.

## License

Released under the [MIT License](LICENSE). Showrunner is an independent project, not affiliated with the OBS Project.
