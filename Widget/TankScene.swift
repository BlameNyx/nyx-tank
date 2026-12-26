import SwiftUI

struct TankScene: View {
    let kit: Kit
    let mood: Mood
    let line: String
    let burst: Burst
    let family: String

    private var W: CGFloat { kit.size.width }
    private var H: CGFloat { kit.size.height }
    private var k: CGFloat { kit.k }
    private var ground: CGFloat { H - kit.layout.floor }
    private var tiny: Bool { W < 250 }

    /// iOS asks for the placeholders of all sizes at once and stops a widget that is slow or big then. It covers
    /// them with grey boxes anyway, so they are only water and sand.
    var bare = false

    var body: some View {
        if bare {
            ZStack {
                Pic(kit.water(mood), w: W, h: H).position(x: W / 2, y: H / 2)
                Pic(kit.sand(mood)).position(x: W / 2, y: H - (kit.layout.floor + 7) / 2)
            }
            .frame(width: W, height: H)
            .clipped()
        } else {
            tank
        }
    }

    private var tank: some View {
        ZStack {
            Pic(kit.water(mood), w: W, h: H).position(x: W / 2, y: H / 2)
            beams
            bubbles
            plants
            server
            ForEach(swimmers) { swimmer($0) }
            ForEach(Array(kit.tank.crashed.prefix(3).enumerated()), id: \.offset) { i, _ in bellyUp(i) }
            // Without an animation around it nothing would rise.
            ZStack { plume }.frame(width: W, height: H).animation(.linear(duration: 1.8), value: step)
            Pic(kit.sand(mood)).position(x: W / 2, y: H - (kit.layout.floor + 7) / 2)
            ForEach(Array(kit.tank.asleep.prefix(tiny ? 3 : 4).enumerated()), id: \.offset) { i, _ in sleeper(i) }
            Version().position(x: W / 2, y: H - 9)
            Pic(kit.surface(mood)).offset(x: tide * 16).position(x: W / 2, y: kit.layout.top - 30).animation(Self.swell, value: step)
            crab
        }
        .frame(width: W, height: H)
        .clipped()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Fish tank: \(line)")
        // Changes with every burst, for the check.
        .accessibilityValue("\(step)")
        // Without a family it is only a picture, for example in the gallery.
        .overlay { if !family.isEmpty { Touch(kit: kit, family: family) } }
    }

    private var step: Int { burst.step }
    /// 1 and -1 in turn: what a burst pushes to one side, the next one pushes back.
    private var tide: CGFloat { step % 2 == 0 ? 1 : -1 }
    /// Plants, light and the surface take a moment to calm down.
    private static let swell = Animation.spring(duration: 0.9, bounce: 0.45)

    // MARK: Fish

    private struct Swimmer: Identifiable {
        var m: Layout.Member, g: Layout.Group
        /// Only the bigger ones move their tails, because a tail is a second picture.
        var wags: Bool
        var id: String { m.c.name }
    }

    /// The whale swims in front, so nobody hides its face.
    private var swimmers: [Swimmer] {
        let g = kit.layout.groups.enumerated().sorted { !$0.element.isWhale && $1.element.isWhale }
        return g.flatMap { i, g in g.members.map { Swimmer(m: $0, g: g, wags: g.members.count == 1 && i < 10) } }
    }

    private func swimmer(_ f: Swimmer) -> some View {
        let g = f.g, m = f.m, s = m.s, seed = Dice.seed(m.c.name)
        var dice = Dice(seed)
        let was = kit.layout.pose(g, step - 1), now = kit.layout.pose(g, step)
        let dash = Dash(CGPoint(x: was.x, y: was.y), finger: burst.finger, across: hypot(W, H), dice: dice.next(), slow: g.isWhale)
        // A school loops together, everyone else when it's their turn. Never the whale, and nobody out of the water.
        let turn = Int(Dice.seed(g.id) % 3), loops = g.isWhale ? 0 : (step + turn) / 3
        let radius = min(s * 1.7 + 6, max(0, (g.cy - abs(g.Y) - kit.layout.top) * 0.42))
        return drawn(f, dash)
            .loops(radius, count: loops).animation(dash.down, value: step)
            .scaleEffect(x: now.way, y: 1).animation(dash.flip, value: step)
            // In a school the first one stays the first one, so they change places when they turn.
            .offset(x: now.x + now.way * m.x - W / 2).animation(dash.across, value: step)
            .offset(y: now.y + m.y - H / 2).animation(dash.down, value: step)
            .position(x: W / 2, y: H / 2)
    }

    @ViewBuilder
    private func drawn(_ f: Swimmer, _ dash: Dash) -> some View {
        if f.wags {
            let tail = kit.piece(f.m, whale: f.g.isWhale, .tail), body = kit.piece(f.m, whale: f.g.isWhale, .body)
            ZStack {
                Pic(tail.image).wags(0.2 * f.m.s, times: f.g.isWhale ? 3 : 5, step: step).animation(dash.down, value: step).offset(x: tail.x)
                Pic(body.image).offset(x: body.x)
            }
        } else {
            let all = kit.piece(f.m, whale: f.g.isWhale, .all)
            Pic(all.image).offset(x: all.x)
        }
    }

    /// Bubbles from the finger up to the surface. They end above the widget, so at rest there is nothing to see.
    @ViewBuilder
    private var plume: some View {
        if let finger = burst.finger {
            ForEach(0 ..< 7, id: \.self) { i in
                let side = CGFloat((i * 5) % 7 - 3) * 9
                Pic(kit.bubbles(i % 6))
                    .position(x: finger.x + side, y: -40)
                    .transition(.asymmetric(
                        insertion: .offset(x: -side * 0.8, y: finger.y + 40).animation(.timingCurve(0.3, 0.2, 0.8, 0.9, duration: 0.8 + Double(i) * 0.15)),
                        removal: .identity))
                    .id("\(step) \(i)")
            }
        }
    }

    // MARK: Water

    /// Shafts of light: a wheel that hangs above the water.
    private var beams: some View {
        let image = kit.beam(mood), n = 26
        return ZStack {
            ForEach(0 ..< n, id: \.self) { i in
                Pic(image, w: image.size.width * (0.55 + 0.45 * CGFloat((i * 7) % 5) / 4))
                    .offset(y: image.size.height / 2)
                    .rotationEffect(.radians(Double(i) / Double(n) * 2 * .pi + sin(Double(i) * 2.7) * 0.08))
            }
        }
        .rotationEffect(.radians(Double(step) * 0.17)).animation(.easeOut(duration: 1.9), value: step)
        .position(x: W * 0.56, y: -H * 0.22)
    }

    /// Bubbles sit on the rims of two huge wheels beside the tank, so inside of it they rise.
    private var bubbles: some View {
        let r = H * 1.5
        return ZStack {
            ForEach(0 ..< 2, id: \.self) { j in
                let side: CGFloat = j == 0 ? 1 : -1, n = max(6, Int(2 * .pi * r / (j == 0 ? 250 : 290)))
                ZStack {
                    ForEach(0 ..< n, id: \.self) { i in
                        Pic(kit.bubbles((i + j * 3) % 6))
                            .offset(x: -side * r)
                            .rotationEffect(.radians(Double(i) / Double(n) * 2 * .pi + Double((i * 37) % 11) / 90))
                    }
                }
                .rotationEffect(.radians(Double(side) * Double(step) * (j == 0 ? 0.33 : 0.27))).animation(.easeOut(duration: 1.9), value: step)
                .position(x: W * (j == 0 ? 0.2 : 0.8) + side * r, y: H / 2)
            }
        }
    }

    // MARK: Ground

    private var plants: some View {
        let spots: [(CGFloat, CGFloat)] = tiny ? [(0.06, 96), (0.36, 50), (0.94, 80)] : [(0.05, 104), (0.12, 64), (0.31, 50), (0.53, 84), (0.95, 118)]
        return ZStack {
            ForEach(spots.indices, id: \.self) { i in
                let h = spots[i].1 * k
                Pic(kit.plant(i, h))
                    .rotationEffect(.degrees(Double(tide) * (4 + Double(i % 3))), anchor: .bottom)
                    .animation(Self.swell.delay(Double(i) * 0.05), value: step)
                    .position(x: W * spots[i].0, y: ground + 12 - h / 2)
            }
        }
    }

    private var server: some View {
        ZStack {
            Pic(kit.server)
            Pic(kit.lamp).offset(x: 11 * k, y: 9 * k)
        }
        .rotationEffect(.radians(-0.1))
        .position(x: W * (tiny ? 0.52 : 0.4), y: ground - 12 * k)
    }

    private func sleeper(_ i: Int) -> some View {
        let q = max(0.62, k * 0.9), x = 22 * q + CGFloat(i) * 27 * q, y = ground + 2
        return ZStack {
            Pic(kit.sleeper(q)).position(x: x, y: y)
            // All that fuss doesn't wake them.
            Pic(kit.zzz).offset(x: tide * 1.5, y: tide * 2).animation(Self.swell, value: step).position(x: x + 15 * q, y: y - 19 * q)
        }
    }

    private func bellyUp(_ i: Int) -> some View {
        Pic(kit.sleeper(k * 1.5, upsideDown: true))
            .rotationEffect(.degrees(Double(tide) * 7)).offset(x: tide * 6).animation(Self.swell, value: step)
            .position(x: W * (0.3 + 0.2 * CGFloat(i)), y: kit.layout.top + 7)
    }

    private var crab: some View {
        let q = kit.crabScale, x = W - 44 * q, y = ground + 2
        let speech = kit.speech(line)
        return ZStack {
            Pic(kit.crab).wags(-7, times: 4, step: step).animation(.easeInOut(duration: 1.1), value: step).position(x: x, y: y - 1)
            if !tiny {
                Pic(speech).position(x: W - 12 - speech.size.width / 2, y: y - 19 * q - speech.size.height / 2)
            }
        }
    }
}

/// What a finger can do: the water is a net of invisible buttons, because a widget isn't told where it was touched.
/// The crab opens the album in the app. Everything else opens the app.
struct Touch: View {
    let kit: Kit
    let family: String

    private var W: CGFloat { kit.size.width }
    private var water: CGFloat { kit.size.height - kit.layout.floor }

    var body: some View {
        // Few, because every button makes the widget slower.
        let columns = W < 250 ? 3 : 4, rows = max(3, Int(water / 90)), q = kit.crabScale
        let w = W / CGFloat(columns), h = water / CGFloat(rows)
        ZStack {
            ForEach(0 ..< columns * rows, id: \.self) { i in
                let x = (CGFloat(i % columns) + 0.5) * w, y = (CGFloat(i / columns) + 0.5) * h
                Button(intent: Splash(family, x: x, y: y)) { glass(w, h) }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Tap the water")
                    .accessibilityHidden(i != columns * rows / 2)
                    .position(x: x, y: y)
            }
            Link(destination: Album.door(album: true)) { glass(64 * q, 46 * q) }
                .accessibilityLabel("Show the album")
                .position(x: W - 44 * q, y: water + 1)
        }
        .frame(width: W, height: kit.size.height)
        .widgetURL(Album.door(album: false))
    }

    /// Not quite clear, so that it can be touched. Less than a hundredth counts as invisible, and iOS looks through it.
    private func glass(_ w: CGFloat, _ h: CGFloat) -> some View {
        Color.white.opacity(0.02).frame(width: w, height: h).contentShape(Rectangle())
    }
}
