<p align="center">
  <a href="https://github.com/therealsega87/showrunner/releases"><img alt="Total downloads" src="https://img.shields.io/github/downloads/therealsega87/showrunner/total?style=flat-square&label=downloads"></a>
  <a href="https://github.com/therealsega87/showrunner/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/therealsega87/showrunner?style=flat-square&label=release"></a>
  <img alt="Foundry VTT 14" src="https://img.shields.io/badge/Foundry%20VTT-14-orange?style=flat-square">
  <img alt="OBS Studio 28 or later" src="https://img.shields.io/badge/OBS%20Studio-28%2B-302E31?style=flat-square&logo=obsstudio&logoColor=white">
  <img alt="Any game system" src="https://img.shields.io/badge/system-any-red?style=flat-square">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square"></a>
  <br>
  <a href="https://ko-fi.com/therealsega"><img alt="Support me on Ko-fi" src="https://img.shields.io/badge/Ko--fi-support%20me-FF5E5B?style=flat-square&logo=ko-fi&logoColor=white"></a>
  <a href="https://discord.com/users/688483231531532323"><img alt="Discord: therealsega87" src="https://img.shields.io/badge/Discord-therealsega87-5865F2?style=flat-square&logo=discord&logoColor=white"></a>
</p>

# 🎬 Showrunner for OBS

**Your game, ready for the stream.** Showrunner puts portraits, hit points and chat on screen, keeps the map clean, and moves the camera while you run the game.

Choose what your audience sees in Foundry VTT, press one button, and find every piece in OBS, already cropped.

<p align="center">
  <img alt="The party walks from one room of a crypt to the next and the camera follows. Cards with portrait, hit points and Armor Class are at the bottom, with the chat and the turn order on the right. Krusk is hit and his bar drops." src="media/stream.webp" width="100%">
</p>

🎥 **[What it does](#-overlays-of-your-own)** · 📦 **[Install](#-installation)** · 🚀 **[Your first scene](#-your-first-scene)** · 🆕 **[Changelog](CHANGELOG.md)**

> [!NOTE]
> **This is an early version.** Try it before a live session, and keep a copy of your OBS scenes.

## 🃏 Overlays of your own

<p align="center">
  <img alt="The Showrunner window, with the pages Overlays, Game View and OBS: the list of overlays on the left, the preview of the page in the middle, the options of the chosen overlay on the right, and Send to OBS at the bottom" src="media/overlays.webp" width="100%">
</p>

A new world starts with a few **sample overlays** to play with, and a **guide** that explains each window the first time you open it. The samples never go on stream: give them to your party, or delete them and add only what you want on screen.

- **One click for the whole party.** Avatar, HP Bar and Armor Class make a piece for every player's character.
- **Or a grid of stats:** name, hit points, abilities, spell slots and conditions together, in the order you like.
- **A chat that shows what you choose:** attacks, damage, saves, checks or written messages. Whispers and secret rolls never reach the stream.
- **A turn order that knows groups.** A group of Foundry or D&D 5e, or a band of [Minion!](https://github.com/therealsega87/minion-bang), takes one row with the number of those still standing.
- **Your own portraits.** Choose a folder: Showrunner finds `akra_obs.webp` for Akra, whatever the image type, the case or the accents.
- **Nothing jumps around.** Adding or removing an overlay never moves the others, so the crops you made in OBS stay right.

## 🎴 Cards you design

<p align="center">
  <img alt="The Card Editor: a portrait with a gold border, the name on top, a round badge with the Armor Class and a glossy hit point bar with the numbers. The list of elements is on the left, their style on the right" src="media/card-editor.webp" width="100%">
</p>

A **Character Card** is one overlay for each character, designed once for the whole party.

- **Place everything freely**, one element on top of the other if you like, with a grid, guides, layers and undo.
- **Cards follow the fight.** Any element can appear only on the character's turn, and characters at 0 hit points turn gray.
- **Use your own pictures**, even one strip as wide as the whole party: each character shows its own part.
- **Someone needs a different layout?** Turn on **Change only** and move or hide elements for that character alone.
- **Hit point bars your way:** straight, vertical or a ring, with notches, your colors and thresholds, numbers, and temporary hit points in a strip of their own. **Try Live Effects** shows hits, cures and turns on stream without touching the sheets.
- **Restyle the chat** too. Every part of Foundry's own messages can change: box, borders, fonts, colors, results and dice.
- **Take it with you.** Export your overlays to a JSON file and import them in another world, or share them.
- **Already have an overlay?** **Turn into a Card** keeps its crops in OBS.

## 📡 One button to OBS

**Send to OBS** creates the browser sources and one crop for each piece. There is no script to install: it uses the WebSocket server that comes with OBS.

- **Arrange the pieces in OBS as you like.** When you send again, only the crop changes: position, size and effects stay as you left them.
- **It recognizes the crops you already made**, and adds only the missing ones.
- **It tells you when OBS is behind**, after you move, resize, add or remove an overlay.
- **Nothing is ever deleted**, and only the scenes you sent to are touched.

## 🎥 A camera that follows the game

<p align="center">
  <img alt="At every turn the camera glides to the character who is acting" src="media/camera.webp" width="100%">
</p>

The GM decides who the camera follows. Only the page in OBS moves: you and your players keep your own view.

<img align="right" alt="The menu of a token, with the camera button open: follow only this token, the party or the active turn" src="media/token-menu.webp" width="400">

- **Follow** the tokens you choose, the whole party or the active turn. The camera button is in the token's menu.
- **Move** smoothly all the time, only when the subject leaves the middle of the screen, or with a cut.
- **Frame** with a fixed zoom, or let the camera widen and tighten to keep everyone in.
- **Make room for your overlays** by placing the subject off center.
- **No spoilers.** The camera never goes to a token your audience can't see.

<br clear="right">

<details>
<summary>See all the camera options</summary>
<p align="center"><img alt="The Camera window: subject, movement and framing" src="media/camera-window.webp" width="380"></p>
</details>

## 🧹 A clean map

Choose the user OBS logs in with, and Foundry's interface disappears from that page alone. The map and full-screen effects stay.

| What a player sees | What goes on stream |
|:---:|:---:|
| <img alt="The map with Foundry's buttons, hotbar and player list around it" src="media/game-before.webp"> | <img alt="The same map without any interface" src="media/game-after.webp"> |

## 🖼️ Show a picture to everyone

<p align="center">
  <img alt="An old parchment map appears over the dungeon, without a window around it" src="media/shared-image.webp" width="100%">
</p>

<img align="right" alt="The Shared Images window, with a box to drag for the position and the numbers in pixels" src="media/images-window.webp" width="300">

Show an image to your players as you always do. It appears on stream too, without Foundry's window.

- **Put it where you want**: drag the box, or type the position and the size in pixels.
- **It leaves with you.** Close your window and it fades from the stream. You can also set a time, or press **Hide Now**.
- **Try it first.** **Test on Stream** shows a sample in OBS, and your players see nothing.

<br clear="right">

## 📦 Installation

In Foundry, open **Add-on Modules**, click **Install Module** and paste this manifest URL:

```
https://github.com/therealsega87/showrunner/releases/latest/download/module.json
```

After every update, everyone at the table reloads with **Ctrl+F5**, and you press **Reload Foundry Pages in OBS** on the **OBS** page of the Showrunner window.

## 🚀 Your first scene

1. **Make a user for OBS.** Create a player, for example "OBS". Don't use a GM.
2. **Open Setup** in the module settings. It checks everything that follows, one step at a time: choose the user, and let Showrunner give it the permission to see the characters.
3. **Prepare the overlays.** Click the clapperboard in the token controls. Press **Use with My Party** to start from the samples, or **Add Overlay** to choose your own. In **Game View** tick **Foundry interface** to clean the map.
4. **Connect OBS**, the first time only. In OBS open **Tools > WebSocket Server Settings**, enable the server and copy the password. On the **OBS** page paste it, click **Test Connection**, choose the scene and press **Send to OBS**.
5. **Log in from OBS.** Right-click a Foundry source, choose **Interact** and join as the OBS user. The login page is hidden from the stream: move the pointer over it to see it. Then press **Reload Foundry Pages in OBS**.
6. **Start the camera** from the menu of a token, or with the video button in the token controls.

## 🧩 Requirements

| What you need | Version |
|---|---|
| Foundry VTT | 14 |
| OBS Studio | 28 or later |
| Game system | Any. D&D 5e has the full list of stats; the others use token bars and data paths |

No other module is needed.

**Good to know**

- Press **Send to OBS** on the computer where OBS runs. If Foundry is online, it needs an `https` address, and the browser asks for permission to reach OBS.
- All the crops have the same name in the OBS list, because they are copies of one source. OBS doesn't allow different names.
- The chat overlay shows a roll at once, even while 3D dice are still rolling on the map.
- If another module leaves something on the clean map, tick it in **Game View**, under **Hide on Stream**. What is not in the list can be hidden with its CSS selector.
- If the connection drops, the pages in OBS keep trying and load again by themselves.
- After a restart of Foundry, log in again from OBS with **Interact**. The login page stays hidden from the stream, a message tells the GM that the OBS user is missing, and each source then goes back to its own page.
- The pages in OBS are always silent. For the music of Foundry, capture the sound of the GM's computer.
- To see the guide again, choose **Guide** in the menu of a window, or press **Restart Guide** in the module settings.

## 🐛 Bugs and ideas

Open an [issue on GitHub](https://github.com/therealsega87/showrunner/issues), or write to me on [Discord](https://discord.com/users/688483231531532323): **therealsega87**. Tell me your versions of Foundry and OBS, what you did and what you saw.

## ☕ Support

Showrunner is free. If it makes your stream easier, you can [buy me a coffee on Ko-fi](https://ko-fi.com/therealsega).

## 📄 Credits and license

Showrunner is an independent project, not affiliated with the OBS Project or Foundry Gaming.

The previews use token art by [Forgotten Adventures](https://www.forgotten-adventures.net/) included with the dnd5e system. The first one shows the real map and overlays, laid out for this page as you would in OBS.

Released under the [MIT License](LICENSE). To build the module or publish a version, see [DEVELOPMENT.md](DEVELOPMENT.md).
