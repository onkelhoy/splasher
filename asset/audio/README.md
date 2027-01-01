# The sounds

Replace any file with your own, keep the name. That's all.

| File | Plays |
| --- | --- |
| `music/lobby.mp3` | in the menu and while waiting for friends, looped |
| `music/game.mp3` | during a round, looped |
| `effects/squirt-1..3.mp3` | a shot, one of the three at random |
| `effects/splat-1..3.mp3` | someone is hit |
| `effects/burst-1..2.mp3` | someone bursts |
| `effects/jump`, `land`, `spawn`, `fizz` | moving, coming back, a shot that hits a wall |
| `effects/count`, `go`, `over`, `button` | the clock and the menu |

These were made by `npm run sounds`, which never touches a file that's there. `npm run sounds -- --force` makes them all again, over your own too.
