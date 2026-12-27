# Nyx Tank 🐋

**A fish tank where every fish is one of your Docker containers.** The more memory it eats, the bigger the fish. When one crashes, it floats belly-up.

![A tank full of fish. The whale is a browser with 1.3 GB. A fish called movies crashes, floats belly-up to the surface, and comes back.](pictures/tank.gif)

**[Try it in your browser](https://rematchil.github.io/nyx-tank/)**, with made-up fish and nothing to install.

## Get your own

On the machine that runs Docker:

```sh
git clone https://github.com/ReMatchIL/nyx-tank.git
cd nyx-tank/server
docker compose up -d
```

Then open `http://<address of that machine>:4747`. There is nothing to set up: the tank finds your containers by itself.

## Who is who

| In the tank | On your server |
|---|---|
| 🐟 A bigger fish | A container that uses more memory |
| 🐋 The whale | The one that uses at least twice as much as the next |
| 🎨 Fish of one color | One family: `shop-api` and `shop-web` match, by the name before the first `-` |
| 😴 Asleep on the sand | Stopped on purpose |
| 💀 Belly-up at the surface | Crashed |
| 🦀 The crab | Has the news |

Click a fish to see who it is, and click the water to feed them. The light follows your clock:

| Day | Dusk | Night |
|---|---|---|
| ![The tank by day](pictures/day.jpg) | ![The tank at dusk](pictures/dusk.jpg) | ![The tank at night](pictures/night.jpg) |

| Key | |
|---|---|
| `N` | Show all names |
| `L` | Change the light |
| `W` | List everyone |
| `F` | Full screen, for that old tablet on the wall |

It also fits into a dashboard that can show another page in a frame.

## Is it safe?

- **It can look, not touch.** The tank never gets the Docker socket. A small proxy in front of it ([wollomatic/socket-proxy](https://github.com/wollomatic/socket-proxy)) only lets two questions through: who is there, and how much memory do they use.
- **It has no login, and it shows the names of your containers.** So keep it inside your home network and don't open port 4747 to the internet.
- **It only answers to an IP address or a home name** such as `nas` or `nas.local`. If yours has a name like `tank.example.com`, start it with `TANK_HOSTS=tank.example.com`.
- **It's small.** One Python file without any packages, plain JavaScript without a build step, and nothing is loaded from other sites. On the server it was made for, both containers together use about 21 MB of memory.

## On the iPhone

There's an app too, with widgets that really swim on the Home Screen. It isn't in the App Store: Actions → Build → Run workflow (in your own fork) leaves an unsigned `NyxTank.ipa` in the `dev` release, and you sign that yourself. It needs iOS 27.

Its fish are in `Shared/tank.json`, and those are made up. To see your own, name the address of your tank as the `feed`:

```json
{ "feed": "http://…:4747/tank.json", "running": { "name": 12.5 }, "asleep": ["name"], "crashed": ["name"] }
```

While the app is open it asks every five seconds, and the widgets ask about every twenty minutes. Without an answer the tank stays as it was. Tilt the phone, and the water stays level.

### How can a widget swim?

iOS doesn't let a widget play animations. The one thing it moves by itself is a clock hand: a turn at a constant speed. Everything here is made of such turns:

- Two turns against each other make an oval instead of a circle, and a third one keeps the fish upright (`Widget/Hand.swift`).
- A fish that turns around is two pictures, each seen through half a plane that turns far below the tank.
- Light and bubbles hang on wheels that are much bigger than the widget.

The turning itself is a private effect of WidgetKit, found through [ClockHandKit](https://github.com/giljihun/ClockHandKit) (MIT). If Apple ever takes it away, the tank becomes a still picture.

The build also leaves pictures and a film from a simulated iPhone. On a simulated Home Screen no widget moves, not even a plain timer, so look at the fish in the widget gallery there.

## License

[MIT](LICENSE). The effect that turns the widgets' clock hands comes from ClockHandKit, also MIT, in `Vendor`.

YHirsh × Nyx
