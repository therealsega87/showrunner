# Changelog

## 0.3.1

- Tokens passing under a pointer left on the observer's page no longer show their name, bars and path on stream.
- The preview in the Showrunner window follows the game: hit points, chat and turns.

## 0.3.0

- **Shared Images:** what you show to the players appears on the observer's page too, where you want it: position and size in pixels, or by dragging a box. Without Foundry's window, with a fade.
- It goes away when you close your own window, after some seconds, or with Hide Now. A test shows a sample only on stream.

## 0.2.1 (internal test)

Full code review.

- Camera: an error can no longer stop the whole map in OBS.
- Camera: a fight left open on another scene no longer freezes it, a failed level change is not tried again at every frame, and big worlds no longer slow it down.
- Camera: the window names the characters the observer has no permission on.
- Send to OBS: remembers its scenes for each world, so two campaigns sharing one OBS do not change each other's crops.
- Send to OBS: finds crops inside groups and from more than one source instead of making them twice, and warns when the source opens another Foundry.
- Avatars stay on air when the folder cannot be read for a moment.
- Free Unused Space gives back the room kept for removed overlays.
- Opening a window twice no longer makes two copies. The preview follows the window size and shows the newest messages.
- The chat stays on the newest message when pictures load late.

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
