# Changelog

## 0.8.0

- **A chat written line by line.** Choose **Lines** in the style of a chat overlay: who rolls, what caused it (weapon, spell, skill), the kind of roll, the formula and the result. Each line has its own font, size, weight, color and alignment, can be hidden or moved, and can share a row with the one above. Foundry's card is not used, so another module cannot change how it looks.
- **Attack and damage together or separate**, also when the system writes them in two messages.
- **Your own names for the rolls**, for example in the language of your stream.
- **Messages fade out**, from a second to ten minutes after their last roll. New chat overlays start from 30 seconds. The ones you already have keep their messages: set **Fade Out After** to change it.

## 0.7.2

- **Fixed: rolls made with Midi-QOL had no result on stream** when the chat has its own style and the buttons are hidden. The attack and the damage are now two messages in your style, each with its result.
- **Fixed: a roll of the GM that Midi-QOL hides from the players could go on stream** when the chat shows only some kinds of rolls. If the settings of Midi-QOL cannot be read, the rolls of the GM stay hidden.
- Fixed: with the result on the left or on the right, a plain roll kept its frame, its arrow and a formula in the middle.

## 0.7.1

**First use**

- **A guide in every window.** The first time you open Overlays, Game View, OBS, the Card Editor and Setup, a guide shows what each part is for, one step at a time. Skip it, turn it off with "Don't show this again", or open it from the menu of the window. **Restart Guide** is in the module settings.
- **Sample overlays in a new world**, with made-up characters, to try everything at once. They never go on stream. "Use with My Party" makes them yours.

**During a live**

- **A lost connection no longer stops the stream.** The overlays kept their old values for ever, and the map became an error page after about 5 seconds. Now the pages in OBS keep trying, and load again when the server is back.
- **After a restart of Foundry the last picture stays on stream**, instead of the login page. In OBS open Interact, move the pointer over a Foundry source and log in: the other one comes back by itself.
- **The login page is transparent** until the pointer is over it. It can still flash for a moment when a source is opened without a login.
- **A warning when the OBS user leaves the game**, in a message and at the bottom of the window.
- **The pages in OBS never make a sound**, so music is not heard twice. Animated maps play there without a click.

**Fixed**

- Undo did nothing after changing the characters of an overlay that was not the last one.

After the update press Send to OBS, or Reload Foundry Pages in OBS, once: it hides the login page in the sources you already have.

## 0.7.0

**Chat and turns**

- **Choose what the chat shows:** attacks, damage, saves, checks, initiative, other rolls, cards and written messages, each with its own tick. "Rolls Only" becomes all the rolls.
- Fixed: "Rolls Only" left out the attacks made with Midi-QOL and the group rolls of Flash Rolls 5e.
- **Fixed: hit points rolled in public for a monster went on stream.** Hit Dice and hit points are now off, also in the overlays you already have.
- A card of Midi-QOL that holds an attack and its damage shows only the part you ticked.
- **Groups in the turn order:** a group of Foundry or D&D 5e, or a band of Minion!, takes one row, with the number of those still standing.
- The fallen stay in the list, in gray, and the list scrolls to keep the one who is acting in view.

**Hit point bars**

- **Four bars to start from.** Shape, finish and notches are now separate choices, so a ring can have notches too.
- **Temporary hit points no longer cover the real ones.** They are a strip next to the bar, shown only when there are some, or on the bar right after the real ones.
- **Healing is marked for a moment**, as damage already was. You choose both colors.
- Numbers as points, points and maximum, or percent, on the left, in the middle or on the right.
- Your own thresholds for the colors, bars that fill from the right, inner space, and a slow pulse when low.
- Fixed: numbers wider than a vertical bar or over the ring, and bars that got thinner without temporary hit points.

**Windows**

- **One window with three pages:** Overlays, Game View and OBS. Send to OBS is always in view, with what is still to be sent.
- **Setup** checks the OBS user, its permissions, the avatars, the connection and the overlays, and takes you where something is missing. It can give the missing permissions, after asking.
- **Add Overlay** shows what each overlay looks like. Right-click an overlay to duplicate, export or delete it.
- **Undo and redo** in the main window too.
- The Card Editor has all its commands in one row. Drag the elements in the list to change what is in front.
- The options of an overlay are split between what it shows and how it looks, and only those that make sense are shown.
- Hide Foundry Interface and Also Hide moved from the module settings to Game View, next to the panels of the other modules.

## 0.6.1

- Fixed: the X of the Showrunner window did not close it. Since 0.5.0.

## 0.6.0

- **Cards that follow the fight:** any element of a card can appear only while its character is acting, only while it is not, or only at 0 hit points. **Turn Frame** adds a border that lights up in one click.
- **Your own pictures on cards.** A picture can also be a strip as wide as the whole party: each character shows its own part.
- **Characters at 0 hit points turn gray.** How gray and how dark is up to you.
- **Show As** in the Card Editor shows a card in its normal state, on its turn or down, without a fight. Try the Bars is now **Try Live Effects**, and includes turns and falls.
- **Import and export** all your overlays, or one of them, in a JSON file. Characters are matched by name, and a copy of your overlays is saved before they are replaced.
- **Token Name** as a stat, for cards that need the short name, and your own label for any stat.
- The chat can show the formula of a roll, align the result, and have borders only on some sides.
- Text weight, label size, picture position, and a bar above and below the turn order.
- Colors and spacing for the acting row of the turn order.
- Fixed: a fight created or activated while OBS was open could leave the overlays behind until the next change.

## 0.5.0

- **Character Card:** a new overlay where you place every element freely, one on top of the other if you like, with a grid, guides, layers, undo and fixed texts and boxes. It is one crop for each character in OBS, instead of one for each stat.
- One character can have its own layout, or hide an element, while the others keep the common one.
- **Turn into a Card** changes an overlay you already have, without touching its crops.
- **HP bar styles:** solid, glossy, segments, vertical and ring, with your colors and the numbers inside. Lost hit points stay visible for a moment.
- **Temporary hit points** on the bar, in another color (D&D 5e).
- **Chat style:** every part of Foundry's own messages can change: box, border, name, title, text, roll, result and die. Three styles to start from, and sample messages in the preview.
- **Borders, fill, round corners and text shadow** for texts, stats, turns and pictures.
- **Try the Bars** shows a hit, a cure and temporary points on stream, without touching the sheets.
- **OBS sources go back to their own page.** After a restart, the overlay source could stay on the game map. Press Send to OBS once to set it up.
- A notice says how many overlays changed since the last Send to OBS.
- A list of the panels other modules leave on the observer's page, to hide with a tick.
- A notice names the tokens not linked to their character.
- **Every font of Foundry** can be chosen: its own, the ones you add in Additional Fonts, and those of the system and the modules.
- Fixed: avatar folders outside User Data were not found, for example the ones of a host such as Sqyre.
- Fixed: fonts added in Foundry did not reach the overlays in OBS.
- Fixed: the light and dark chat backgrounds did not change when another module restyled the chat.
- Fixed: a mistake in Also Hide showed everything again.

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
