# Showrunner guide

The first steps, and what is good to know. A wiki with every window is on its way. In Foundry, each window also explains itself: choose **Guide** in its menu.

## Your first scene

1. **Make a user for OBS.** Create a player, for example "OBS". Don't use a GM.
2. **Open Setup** in the module settings. It checks everything that follows, one step at a time: choose the user, and let Showrunner give it the permission to see the characters.
3. **Prepare the overlays.** Click the clapperboard in the token controls. Press **Use with My Party** to start from the samples, or **Add Overlay** to choose your own. In **Game View** tick **Foundry interface** to clean the map.
4. **Connect OBS**, the first time only. In OBS open **Tools > WebSocket Server Settings**, enable the server and copy the password. On the **OBS** page paste it, click **Test Connection**, choose the scene and press **Send to OBS**.
5. **Log in from OBS.** Right-click a Foundry source, choose **Interact** and join as the OBS user. The login page is hidden from the stream: move the pointer over it to see it. Then press **Reload Foundry Pages in OBS**.
6. **Start the camera** from the menu of a token, or with the video button in the token controls.

## Overlays

- **One click for the whole party.** Avatar, HP Bar and Armor Class make a piece for every player's character.
- **Your own portraits.** Choose a folder: Showrunner finds `akra_obs.webp` for Akra, whatever the image type, the case or the accents.
- **Someone needs a different card?** Turn on **Change only** and move or hide elements for that character alone.
- **Pictures as wide as the party.** One strip, and each character shows its own part.
- **Try Live Effects** shows hits, cures and turns on stream without touching the sheets.
- **Export and import** your overlays as a JSON file, also from one world to another.

## Chat

In the **Style** of a chat overlay, **Messages Drawn As** has three choices:

- **Foundry**: the messages as the players see them.
- **Styled**: the same messages, with your colors, borders and fonts.
- **Lines**: only what you want to read. Who rolls, what caused it, the kind of roll, the formula and the result, each with its own style. Move a line up, hide it, or put it on the same row as the one above.

With **Lines** you also choose if an attack and its damage share a box, and what to call each kind of roll.

**Fade Out After**, in **Content**, is how long a message stays on stream, up to ten minutes. The time starts again when a roll is added to the message. In the preview nothing fades.

## Send to OBS

- When you send again, only the crop changes: position, size and effects stay as you left them.
- It recognizes the crops you already made, and adds only the missing ones.
- It tells you when OBS is behind, after you move, resize, add or remove an overlay.
- Nothing is ever deleted, and only the scenes you sent to are touched.

## Camera

<img align="right" alt="The menu of a token, with the camera button open: follow only this token, the party or the active turn" src="media/token-menu.webp" width="400">

- **Follow** the tokens you choose, the whole party or the active turn. The camera button is in the token's menu.
- **Move** smoothly all the time, only when the subject leaves the middle of the screen, or with a cut.
- **Frame** with a fixed zoom, or let the camera widen and tighten to keep everyone in.
- **Make room for your overlays** by placing the subject off center.
- **No spoilers.** The camera never goes to a token your audience can't see.

<br clear="right">

<p align="center"><img alt="The Camera window: subject, movement and framing" src="media/camera-window.webp" width="380"></p>

## Shared images

<img align="right" alt="The Shared Images window, with a box to drag for the position and the numbers in pixels" src="media/images-window.webp" width="300">

- **Put it where you want**: drag the box, or type the position and the size in pixels.
- **It leaves with you.** Close your window and it fades from the stream. You can also set a time, or press **Hide Now**.
- **Try it first.** **Test on Stream** shows a sample in OBS, and your players see nothing.

<br clear="right">

## Good to know

- Press **Send to OBS** on the computer where OBS runs. If Foundry is online, it needs an `https` address, and the browser asks for permission to reach OBS.
- All the crops have the same name in the OBS list, because they are copies of one source. OBS doesn't allow different names.
- The chat overlay shows a roll at once, even while 3D dice are still rolling on the map.
- If another module leaves something on the clean map, tick it in **Game View**, under **Hide on Stream**. What is not in the list can be hidden with its CSS selector.
- If the connection drops, the pages in OBS keep trying and load again by themselves.
- After a restart of Foundry the last picture stays on stream, and a message tells the GM that the OBS user is missing. In OBS open **Interact** on a Foundry source, move the pointer and log in: the other source comes back by itself.
- The pages in OBS are always silent. For the music of Foundry, capture the sound of the GM's computer.
- To see the guide again, choose **Guide** in the menu of a window, or press **Restart Guide** in the module settings.
