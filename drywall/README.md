# DRYWALL

An original 5v5 breach-and-hold shooter for the browser. Static files only, no build step.
On GitHub Pages it is served at `/R6/drywall/`.

- **Map:** Saltmarsh Radio, three storeys, four sites, with destructible walls, floors and hatches.
- **Operators:** ten attackers and ten defenders, each with their own gadget (`js/data.js`).
- **Modes:** 5v5 with bots, an empty building for practice, and online lobbies with six-character invite codes.

## Run locally
```
python3 -m http.server 8000
```
Open `http://localhost:8000/drywall/` from the repository root.

## Online
The host's browser runs the match (`js/sim.js`). Browsers find each other through the public PeerJS broker; traffic is
peer to peer, or relayed through the Metered TURN server set in `js/net.js`. That API key ships to every visitor, so set
a usage cap on it in the Metered dashboard. `?broker=host:port` uses a self-hosted PeerJS server.

## Code
`map.js` layout · `world.js` collision, destruction, movement, navigation · `sim.js` match rules · `bots.js` AI ·
`game.js` local player and camera · `gfx.js`, `models.js`, `fx.js` drawing · `audio.js` synthesised sound · `hud.js`, `main.js` interface

Libraries: three.js and PeerJS (MIT). Fonts: Big Shoulders Display and Barlow (SIL OFL). Menu track: "Aboard a Aurora (Game Menu Pulse)" by whvle.
