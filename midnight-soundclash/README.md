# Dance or Die: Midnight Soundclash

A browser rhythm-action game. Dancers land beats to drain the killer’s sanity. Killers break line of sight and try to stop the dancers. The game includes 1v1, 2v2, and 3v3 CPU and online matches, a CPU ladder, a guided tutorial, and two maps: Facility and PARK.

## Play

Open `index.html` in a desktop browser, or serve this folder over HTTP. For example, run `python -m http.server 8000` in the folder and open http://127.0.0.1:8000/. Click a menu option to enable browser audio.

## Controls

| Action | Input |
| --- | --- |
| Move / look / jump | WASD / mouse / Space |
| Dancer: start / rhythm / stop | Left click / left or right click / Q |
| Dancer: Super Dance | V when the gauge is full |
| Killer: fire / aim / reload | Left click / hold right click / R |
| Ability / pause | Left Ctrl / Esc |

## Hosting and multiplayer

The static build works from a GitHub Pages branch root with no build step. CPU matches, the ladder and browser-local saves are available on a static host. Random and private online matches require a separately hosted compatible WebSocket match server. For HTTPS hosting, set `window.DOD_MATCH_URL` in `config.js` to a public `wss://` endpoint and allow the site origin on the server. The published GitHub Pages build connects to a free Render match service. An inactive server may take about a minute to wake up.

## Assets and previous version

See [music credits](MUSIC-LICENSES.md), [UI image credits](UI-CREDITS.md), [venue artwork](VENUE-CREDITS.md), [PARK and character credits](PARK-CREDITS.md), and [Third-party licenses](vendor/NOTICES.txt). The previous upstream release is preserved as `archive/upstream-3809c6c.zip`. The original upstream commit is `3809c6c749981cbdb6e168b2cfc73db3ef084e9a`.
