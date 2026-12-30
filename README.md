<p align="center">
  <a href="https://github.com/therealsega87/showrunner/releases"><img alt="Total downloads" src="https://img.shields.io/github/downloads/therealsega87/showrunner/total?style=flat-square&label=downloads"></a>
  <a href="https://github.com/therealsega87/showrunner/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/therealsega87/showrunner?style=flat-square&label=release"></a>
  <img alt="Foundry VTT 14" src="https://img.shields.io/badge/Foundry%20VTT-14-orange?style=flat-square">
  <img alt="OBS Studio 28 or later" src="https://img.shields.io/badge/OBS%20Studio-28%2B-302E31?style=flat-square&logo=obsstudio&logoColor=white">
  <img alt="Tested on D&D 5e" src="https://img.shields.io/badge/tested%20on-D%26D%205e-red?style=flat-square">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square"></a>
  <br>
  <a href="https://ko-fi.com/therealsega"><img alt="Support me on Ko-fi" src="https://img.shields.io/badge/Ko--fi-support%20me-FF5E5B?style=flat-square&logo=ko-fi&logoColor=white"></a>
  <a href="https://discord.com/users/688483231531532323"><img alt="Discord: therealsega87" src="https://img.shields.io/badge/Discord-therealsega87-5865F2?style=flat-square&logo=discord&logoColor=white"></a>
</p>

# 🎬 Showrunner for OBS

**Your table plays. Your stream follows.**

Party cards that react to every hit, a turn order that keeps up, a camera that knows who is acting. All live from Foundry VTT, all in OBS with one button.

<p align="center">
  <img alt="A fight on stream. The camera follows Krusk, then the Wight that attacks Perrin: Perrin's card empties and turns gray. Then Akra heals him and the card comes back to life. The chat and the turn order follow along" src="media/stream.webp" width="100%">
</p>

<p align="center">
  <b><a href="#-get-it">Get it</a></b> · <a href="GUIDE.md">Guide</a> · <a href="CHANGELOG.md">What's new</a> · <a href="#-help-shape-10">Help shape 1.0</a>
</p>

## 📡 From Foundry to OBS in one button

Choose what your audience sees and press **Send to OBS**. Every piece lands in your scene, already cropped and in its place. Move it, scale it, put your own art around it: Showrunner never undoes your work.

<p align="center">
  <img alt="The Showrunner window: overlays on the left, the page as it will look in the middle, Send to OBS at the bottom" src="media/overlays.webp" width="100%">
</p>

## 🃏 Cards that feel the fight

They light up on the character's turn, bleed when they are hit and turn gray at 0 hit points. Design one card and the whole party wears it: portraits, bars, badges, fonts, colors and your own pictures.

<p align="center">
  <img alt="The Card Editor with a party card: portrait, name, Armor Class badge, glossy hit point bar and the gold frame of the active turn" src="media/card-editor.webp" width="100%">
</p>

## 🎥 A camera operator who never blinks

It glides to whoever is acting, or keeps the party in frame. You and your players keep your own view, and it never goes to a token your audience can't see.

## 🧹 Only the game, nothing else

Foundry's buttons and windows disappear from the stream, and only from there.

| What a player sees | What goes on stream |
|:---:|:---:|
| <img alt="The map with Foundry's buttons, hotbar and player list around it" src="media/game-before.webp"> | <img alt="The same map without any interface" src="media/game-after.webp"> |

## 🖼️ Handouts worth a close-up

Show a picture to your players and it appears on stream too, where you want it, without a window around it.

<p align="center">
  <img alt="An old parchment map appears over the dungeon, without a window around it" src="media/shared-image.webp" width="100%">
</p>

## 🔒 Made to be live

- **Your secrets stay yours.** Whispers, secret rolls and hidden combatants don't go on stream.
- **A chat made for viewers.** Who rolls, with what, the formula and the result: each line in your own style, attack and damage together or apart. Messages fade out when you say.
- **You choose the rolls.** Attacks but not damage, saves but not chatter. It reads the cards of **Midi-QOL** and the group rolls of **Flash Rolls 5e** too.
- **Groups take one row** in the turn order, also the bands of [Minion!](https://github.com/therealsega87/minion-bang).
- **If the connection drops**, the last picture stays on air and the pages in OBS keep trying.

## 📦 Get it

In Foundry open **Add-on Modules**, click **Install Module** and paste:

```
https://github.com/therealsega87/showrunner/releases/latest/download/module.json
```

Then open **Setup** in the module settings: it walks you through the rest, and sample overlays are ready to play with. The [guide](GUIDE.md) has every step.

**You need** Foundry VTT 14 and OBS Studio 28 or later. No other module. Built and tested on D&D 5e; other systems can use token bars and data paths.

> [!NOTE]
> **This is an early version.** Try it before a live session, and keep a copy of your OBS scenes.

## 🛠️ Help shape 1.0

Found a bug? Missing something your show needs? Open an [issue](https://github.com/therealsega87/showrunner/issues) or write to **therealsega87** on [Discord](https://discord.com/users/688483231531532323). Your versions of Foundry and OBS, what you did and what you saw are all I need.

Showrunner is free. If it makes your stream better, you can [buy me a coffee](https://ko-fi.com/therealsega). ☕

---

<sub>An independent project, not affiliated with the OBS Project or Foundry Gaming. Token art by [Forgotten Adventures](https://www.forgotten-adventures.net/), included with the dnd5e system. The first animation shows the real map and overlays, put together for this page as you would in OBS. [MIT License](LICENSE) · [Development](DEVELOPMENT.md)</sub>
