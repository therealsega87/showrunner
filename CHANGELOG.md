# Changelog

## 0.2.0 (internal test)

- Game Camera: the observer's map follows chosen tokens, the party or the active turn, with movement and framing options. Also on the token menu.
- Send to OBS: one button creates the sources and the crops in OBS, and updates them later without moving what you arranged. It uses the WebSocket server included in OBS, no script.
- Copy Crops and Copy All Crops, ready for the OBS script.
- Avatars from any folder of the server: `name_obs`, any image type, found by the module.
- Observer User, Hide Foundry Interface and Also Hide are now in the module settings, for the GM only.

## 0.1.0 (internal test)

- New names across the whole interface, English only for now.
- Avatar: a custom image per character, `name_obs.webp` in a folder you choose, with the sheet portrait as fallback.
- One-click Avatar, HP Bar and Armor Class overlays for the whole party.
- Game View: hides the Foundry interface on the map page of the OBS user.
- HP bars slide instead of jumping, and images no longer reload at every change.
- The place of a deleted overlay is no longer given to a new one while there is other room.
- Warnings when a resized overlay needs a new crop, or an old place is used again.
- Two quick edits no longer undo each other, and a broken overlay no longer stops the others.

## 0.0.1

- First technical version: pieces window, page for OBS, crop numbers.
