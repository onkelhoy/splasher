# splasher

Burst your friends, paint the canvas. A quick 2D platformer in the browser, an old game brought back to life with [papit](https://github.com/onkelhoy/papit).

**Play: https://onkelhoy.github.io/splasher/** · [showcase](https://onkelhoy.github.io/splasher/showcase/)

Everyone bleeds their own colour. The canvas starts out white, and the last one standing wins, or whoever has the most lives left after 90 seconds. The painting is yours to save.

| | Keys | Touch |
| --- | --- | --- |
| Move | A D or arrows | left thumb, anywhere |
| Jump, twice | W, up or space | arrow button, or push up |
| Drop down | S or down | pull down |
| Aim and shoot | hold the mouse | right thumb, anywhere |

Alone, or with up to six by QR code, link or four letters. You set the bots (none) and the lives (one).

## Your own sounds

All of them are in [`asset/audio`](asset/audio), at the root. Replace a file, keep its name.

## Structure

```
asset/audio/            music and effects
packages/
  app/                  puts the rest together: camera, controls, rounds
  game/
    terrain/            the map, collisions, paper and platforms
    paint/              splats, droplets, drips, and how much is covered
    blob/               the wobbly blob, its arms and legs, and what it bursts into
    match/              one round: shots, wounds, lives, bots, the clock
  audio/sound/          plays what's in asset/audio
  network/session/      a game with friends, over @papit/game-network
  ui/
    menu/               front page, lobby, the finished painting
    hud/                clock and lives
    qr-code/            a link to scan
```

## Commands

| Command | Does |
| --- | --- |
| `npm start` | Runs the game, build first |
| `npm run signal` | A local signal server, for playing with friends while developing |
| `npm run build`, `npm test` | Every package |
| `npm run sounds` | Makes the sounds that are missing |
| `npm run site` | The game on `/` and every package on `/showcase/`, into `packages/app/dist` |

A push to `main` puts the site on GitHub Pages. The version on the front page is the one in `packages/app/package.json`.

## Good to know

- A host who switches tab pauses the bots, browsers stop drawing there.
- Nobody new gets in during a round, they'd miss the paint.
- `@papit/rigidbody` has no joints, so a burst blob falls apart instead of going limp.

made with papit by henry pap

## License

MIT
