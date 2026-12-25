# DRYWALL

An original 5v5 breach-and-hold shooter for the browser. Static files only, no build step.

- **Map:** Saltmarsh Radio: a basement, two floors, a tower and a courtyard, 36 rooms, four sites and four attacker spawns. Walls, floors and hatches are destructible.
- **Operators:** ten attackers and ten defenders, each with a role, a gadget and its own animation (`js/data.js`, `js/anims.js`).
- **Modes:** 5v5 with bots, an empty building for practice, and online lobbies with six-character invite codes.

## Run locally
```
python3 -m http.server 8000
```
Open `http://localhost:8000/` from this folder.

## Online
The host's browser runs the match (`js/sim.js`). Browsers find each other through the public PeerJS broker; traffic is
peer to peer, or relayed through the Metered TURN server set in `js/net.js`. That API key ships to every visitor, so set
a usage cap on it in the Metered dashboard. `?broker=host:port` uses a self-hosted PeerJS server.

## How it behaves
- **Walls** wear out where they are hit. One bullet leaves a mark; it takes about three to six on one spot to open a small hole, and explosives or a ram to make a doorway.
- **The Porthole** is a one-way window. A punch cracks it, three punches turn it opaque from both sides, and shooting the red canister drops the glass out.
- **Sound** reaches you through the openings it can really take, so opening a wall changes what you hear.
- **Bots** notice, react and turn at limited speed, share what they have seen, and attack in two groups that enter together.

## Code
`map.js` layout · `acoustics.js` how sound travels through doorways and holes · `anims.js` gadget animations · `world.js` collision, destruction, movement, navigation · `sim.js` match rules · `bots.js` AI ·
`game.js` local player and camera · `gfx.js`, `models.js`, `fx.js` drawing · `audio.js` synthesised sound · `hud.js`, `main.js` interface

Libraries: three.js and PeerJS (MIT). Fonts: Big Shoulders Display and Barlow (SIL OFL). Menu track: "Aboard a Aurora (Game Menu Pulse)" by whvle.
