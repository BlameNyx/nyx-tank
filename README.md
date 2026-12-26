# Nyx Tank 🐋

A fish tank for the iPhone, where every container on a home server is a fish.

- **The more memory it uses, the bigger the fish.** Whoever eats at least twice as much as the next one is the whale.
- **One family, one color.** `shop-api` and `shop-web` match, and the small ones swim together.
- **Asleep on the sand:** stopped on purpose. **Belly-up:** crashed.
- **The light follows the clock.** The crab has the news.

**The widget rests until you tap it.** Then everyone darts off, starting next to your finger, with loopings and a cloud of bubbles, and settles somewhere else. Without a tap they move every five minutes.

**Fishing, in the app.** Hold the water and keep the hook still. Someone comes to look, nibbles, and bites: let go right then. Whoever you catch goes into the album. The whale only gives you a moment.

**Fresh fish on demand.** The Shortcuts app has an action, "Refresh the Tank", for example for an automation.

**Live.** `tank.json` can name a `feed`: an address, for example of the server at home, that answers with the same kind of file.

```json
{ "feed": "http://…/tank.json", "running": { "name": 12.5 }, "asleep": ["name"], "crashed": ["name"] }
```

`server/` has a small one for Docker, in two containers that can look but not touch. Running ones come with their memory in MB. While the app is open it asks every five seconds, and things happen: a container that stops sinks to the sand and sleeps, one that crashes turns belly-up and floats to the surface, a new one swims in. The widgets ask about every twenty minutes. Without an answer the tank stays as it was.

In the app, tap a fish to see who it is and tap the water to feed them. Tilt the phone and the water stays level.

## Whose Turn

A second widget in the same app (`Turn/`): one Claude project as a chess clock. The side that has to move runs, with the time and what it is about, and after an hour on your side the flag falls. Pick the project under Edit Widget. The projects are made up for now, and the round arrow plays the next move. Time and hands run without a refresh. For everything else there is a Shortcuts action, "Refresh Whose Turn".

**With real projects.** `Turn/turn.json` can name a `feed` and a `key`. `server/turn/` has the other side, one file for Node without packages: it keeps the newest state, tells the widget, and pokes the phone through Apple's widget push when a turn changes. iOS limits how many pokes get through, so the widget also looks by itself about every twenty minutes. A poke carries no content, the widget still has to reach the feed.

## How does a widget move?

iOS doesn't let a widget play animations, with two exceptions.

- **A clock hand** turns by itself, all the time. Up to version 0.6 the fish hung on such hands, found through [ClockHandKit](https://github.com/giljihun/ClockHandKit) (MIT). It works, but iOS moves the hands of a widget only 13 to 19 times a second, so it never looked smooth. The chess clock still uses them, because it is a clock.
- **From one picture to the next** iOS animates at the full frame rate, for two seconds at most. That is what the tank does now. Every value can only go straight from the old one to the new one, but a turn may go around many times, and wagging tails and loopings are made of those (`Widget/Moves.swift`).

## Build

Actions → Build → Run workflow. It leaves an unsigned `NyxTank.ipa` in the `dev` release, with pictures and a film from a simulated iPhone. On a simulated Home Screen clock hands stand still. The fish in `Shared/tank.json` are made up.

**On your own phone**, with a paid Apple Developer team: `tools/install.sh` builds, signs and installs on a Mac with Xcode, and `tools/install.sh --check` says what's missing. With a free team, `tools/install.sh --test` installs a separate "Tank test" app instead, with its own ids and without widget push, good for 7 days. Widget push needs this signature. Your own `tank.json` and `turn.json` go into `private/`, which git ignores.

YHirsh × Nyx
