import SwiftUI

/// Fishing. Hold the water and the hook hangs at the finger. Keep it still and someone comes to look, nibbles a few
/// times and bites. Let go right then and it's caught.
struct Rod {
    enum Guest {
        case coming(since: Double)
        case nibbling(left: Int, next: Double)
        case biting(until: Double)
    }

    var hook: CGPoint, v = CGVector.zero, finger: CGPoint
    /// Where the line leaves the picture.
    var top: CGFloat
    /// How long the hook has been hanging still.
    var still: CGFloat = 0
    var guest: (name: String, does: Guest)?
    /// Someone ate it.
    var hasWorm = true
    var since: Double

    var isBitten: Bool { if case .biting? = guest?.does { true } else { false } }
}

/// Someone on the hook, shown around.
struct Catch {
    var name: String, times: Int, isWhale: Bool
    var words: [String]
    var from: CGPoint, since: Double
    /// Half its length as it swims, and up here.
    var s: CGFloat, big: CGFloat
    /// Drawn again, because it is shown much bigger.
    var body: Image, tail: Image
    static let shown = 4.5
}

/// What the hand feels.
enum Feel { case nibble, bite, caught, lost }

extension World {
    func cast(_ at: CGPoint) {
        letGo()
        let start = CGPoint(x: at.x, y: min(at.y, top))
        rod = Rod(hook: start, finger: at, top: at.x, since: time)
        drag(at)
    }

    func drag(_ at: CGPoint) {
        rod?.finger = CGPoint(x: min(max(at.x, 14), size.width - 14), y: min(max(at.y, top + 20), ground - 14))
    }

    /// The finger lets go: up with the line.
    func reel() {
        guard let rod else { return }
        self.rod = nil
        guard let guest = rod.guest, let i = fish.firstIndex(where: { $0.c.name == guest.name }) else {
            if !rod.hasWorm { tell("Someone ate the worm") } else if time - rod.since > 1.5 { tell("Nothing but water") }
            return
        }
        switch guest.does {
        case .coming: scare(i); tell("\(guest.name) was on its way")
        case .nibbling: scare(i); tell("Too early! \(guest.name) only nibbled"); feel?(.lost)
        case .biting: pull(i, from: rod.hook)
        }
    }

    private func pull(_ i: Int, from: CGPoint) {
        let f = fish[i], times = Album.add(f.c.name), big = min(size.width, size.height) * (f.isWhale ? 0.26 : 0.17)
        let look = pictures(big, f.isWhale, f.ink, f.striped)
        caught = Catch(name: f.c.name, times: times, isWhale: f.isWhale, words: [f.c.name, "\(f.c.size) · \(times == 1 ? "new!" : "caught \(times) times")"],
                       from: f.p, since: time, s: f.s, big: big, body: look.body, tail: look.tail)
        let left = tank.running.filter { Album.all[$0.name] == nil }.count
        tell(f.isWhale ? "You caught the whale?!" : left == 0 ? "That's all of them!" : "Nice. \(left) to go.")
        for _ in 0 ..< 9 { bubble(CGPoint(x: from.x + .random(in: -14 ... 14), y: from.y + .random(in: -14 ... 14))) }
        feel?(.caught)
    }

    /// Back into the water with it.
    func letGo() {
        guard let c = caught else { return }
        caught = nil
        guard let i = fish.firstIndex(where: { $0.c.name == c.name }), fish[i].fate == .stays else { return }
        fish[i].p = c.spot(size)
        fish[i].v = CGVector(dx: 0, dy: 60)
        fish[i].facing = 1; fish[i].heading = 1
        fish[i].fright = 0.5
    }

    private func scare(_ i: Int) {
        let away: CGFloat = fish[i].facing >= 0 ? -1 : 1
        fish[i].heading = away
        fish[i].v.dx = away * 160
        fish[i].facing = away * 0.3
        fish[i].fright = 0.45
        shy[fish[i].c.name] = time + 4
    }

    // MARK: One frame

    func fishing(_ dt: CGFloat) {
        if let c = caught, time - c.since > Catch.shown || fish.first(where: { $0.c.name == c.name })?.fate != .stays { letGo() }
        guard var r = rod else { return }
        defer { rod = r }

        // The hook hangs on a line, so it follows a little late and swings.
        let pull = CGVector(dx: (r.finger.x - r.hook.x) * 60, dy: (r.finger.y - r.hook.y) * 60)
        r.v.dx += (pull.dx - r.v.dx * 11) * dt; r.v.dy += (pull.dy - r.v.dy * 11) * dt
        r.hook.x += r.v.dx * dt; r.hook.y += r.v.dy * dt
        r.top += (r.hook.x - r.top) * min(1, dt * 3)
        r.still = hypot(r.finger.x - r.hook.x, r.finger.y - r.hook.y) < 26 ? r.still + dt : 0
        guard r.hasWorm else { return }

        guard let guest = r.guest else {
            // Whoever is closest and isn't scared. The whale takes more convincing.
            guard r.still > 0.5 else { return }
            func far(_ f: Fish) -> CGFloat { hypot(f.p.x - r.hook.x, f.p.y - r.hook.y) + (f.isWhale ? 90 * k : 0) }
            let near = fish.filter { $0.fate == .stays && !$0.entering && shy[$0.c.name, default: 0] < time && far($0) < 190 * k }
            if let f = near.min(by: { far($0) < far($1) }) { r.guest = (f.c.name, .coming(since: time)) }
            return
        }
        guard let i = fish.firstIndex(where: { $0.c.name == guest.name }), fish[i].fate == .stays else { r.guest = nil; return }
        let there = hypot(mouth(i).x - r.hook.x, mouth(i).y - r.hook.y) < 6 + fish[i].s * 0.16
        switch guest.does {
        case .coming(let since):
            if there {
                r.guest = (guest.name, .nibbling(left: .random(in: 1 ... 3), next: time + 0.3))
            } else if time - since > 6 {
                shy[guest.name] = time + 4; r.guest = nil
            }
        case .nibbling(let left, let next):
            if r.still < 0.1 {
                scare(i); r.guest = nil // the hook moved
            } else if time > next, there {
                if left > 0 {
                    r.guest = (guest.name, .nibbling(left: left - 1, next: time + .random(in: 0.45 ... 0.95)))
                    r.v.dy += 70; fish[i].v.dx -= (fish[i].facing >= 0 ? 1 : -1) * 75; fish[i].gulp = 0.6
                    feel?(.nibble)
                } else {
                    r.guest = (guest.name, .biting(until: time + (fish[i].isWhale ? 0.6 : 0.9)))
                    r.v.dy += 420; fish[i].gulp = 1
                    for _ in 0 ..< 4 { bubble(r.hook) }
                    feel?(.bite)
                }
            }
        case .biting(let until):
            #if targetEnvironment(simulator)
            // The check can't feel a bite, so with this launch argument the hook goes up by itself.
            if until - time < 0.4, ProcessInfo.processInfo.arguments.contains("-eager") { DispatchQueue.main.async { self.reel() } }
            #endif
            // It pulls.
            r.v.dy += 900 * dt; r.v.dx += CGFloat(sin(time * 38)) * 1500 * dt
            if time > until {
                scare(i); r.guest = nil; r.hasWorm = false
                tell("\(guest.name) took the worm"); feel?(.lost)
            }
        }
    }

    private func mouth(_ i: Int) -> CGPoint {
        let f = fish[i]
        return CGPoint(x: f.p.x + (f.facing >= 0 ? 1 : -1) * f.s * 0.95, y: f.p.y + (f.isWhale ? f.s * 0.1 : 0))
    }

    /// Where a fish wants to go because of the hook, if it does.
    func hunger(_ f: Fish) -> CGVector? {
        guard let rod, let guest = rod.guest, guest.name == f.c.name else { return nil }
        // Come from the side it's on, so it doesn't swim through the hook.
        let side: CGFloat = abs(rod.hook.x - f.p.x) < f.s * 0.5 ? (f.facing >= 0 ? 1 : -1) : rod.hook.x > f.p.x ? 1 : -1
        let to = CGVector(dx: rod.hook.x - side * f.s * 0.95 - f.p.x, dy: rod.hook.y - (f.isWhale ? f.s * 0.1 : 0) - f.p.y), far = hypot(to.dx, to.dy)
        let speed = min(rod.isBitten ? 400 : f.isWhale ? 60 : 110, far * (rod.isBitten ? 14 : 3.2))
        return CGVector(dx: to.dx / max(1, far) * speed, dy: to.dy / max(1, far) * speed)
    }
}

extension Catch {
    func spot(_ size: CGSize) -> CGPoint { CGPoint(x: size.width / 2, y: size.height * 0.36) }
}

// MARK: Pictures

extension Art {
    static func hook(worm: Bool) -> UIImage {
        picture(18, 24) { g in
            let steel = Pen()
            steel.move(2, -11); steel.line(2, 4); steel.curve(2, 11, -7, 11, -7, 3)
            g.stroke(Ink(0xE6EDF5), 2, steel.path)
            let barb = Pen()
            barb.move(-7, 3); barb.line(-4, 5.5)
            g.stroke(Ink(0xE6EDF5), 1.6, barb.path)
            guard worm else { return }
            let bait = Pen()
            bait.move(-1, 9); bait.curve(-9, 9, -2, 2, -8, -2)
            g.stroke(Ink(0xF07F9B), 3.4, bait.path)
        }
    }
}

extension Stage {
    func fishing(_ g: GraphicsContext) {
        if let r = world.rod {
            var line = Path()
            let low = CGPoint(x: r.hook.x + 2, y: r.hook.y - 9)
            line.move(to: CGPoint(x: r.top, y: -10))
            line.addQuadCurve(to: low, control: CGPoint(x: r.top, y: low.y * 0.6))
            g.stroke(line, with: .color(.white.opacity(0.75)), lineWidth: 1.2)
            // It hangs from the line, so it leans when it's pulled along.
            var c = g
            c.translateBy(x: low.x, y: low.y); c.rotate(by: .radians(Double(min(0.7, max(-0.7, r.v.dx / 500)))))
            c.draw(r.hasWorm ? props.hook : props.bareHook, at: CGPoint(x: -2, y: 9))
            if r.isBitten { say(g, "Now!", tail: CGPoint(x: r.hook.x, y: r.hook.y - 34), ink: .deep, paper: Ink(0xFAC775)) }
        }
        if let c = world.caught { trophy(g, c) }
    }

    /// Up on the line, bigger and bigger, with its name below.
    private func trophy(_ g: GraphicsContext, _ c: Catch) {
        let age = world.time - c.since, x = min(1, age / 0.7), e = CGFloat(1 - pow(1 - x, 3)), end = c.spot(world.size)
        // It swings, less and less.
        let swing = sin(age * 5) * 0.22 * exp(-age * 0.9), s = c.s + (c.big - c.s) * e
        let at = CGPoint(x: c.from.x + (end.x - c.from.x) * e + CGFloat(swing) * 60, y: c.from.y + (end.y - c.from.y) * e)
        let turn = (c.isWhale ? -0.16 : -1.05) * Double(e) + swing
        let mouth = CGPoint(x: at.x + cos(turn) * s * 0.95, y: at.y + sin(turn) * s * 0.95)
        var line = Path()
        line.move(to: CGPoint(x: end.x, y: -10)); line.addLine(to: mouth)
        g.stroke(line, with: .color(.white.opacity(0.75)), lineWidth: 1.2)
        var f = g
        f.translateBy(x: at.x, y: at.y); f.rotate(by: .radians(turn)); f.scaleBy(x: s / c.big, y: s / c.big)
        let w = c.big * (c.isWhale ? 3 : 3.2), h = c.big * (c.isWhale ? 1.5 : 2.1), rect = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
        var tail = f
        tail.translateBy(x: -0.72 * c.big, y: 0); tail.scaleBy(x: 0.82 + 0.2 * CGFloat(sin(age * 13)), y: 1); tail.translateBy(x: 0.72 * c.big, y: 0)
        tail.draw(c.tail, in: rect)
        f.draw(c.body, in: rect)

        let pop = min(1, max(0, (age - 0.35) / 0.25))
        guard pop > 0 else { return }
        let big = g.resolve(Text(c.words[0]).font(.system(size: 21, weight: .bold, design: .rounded)).foregroundStyle(Ink.deep.color))
        let small = g.resolve(Text(c.words[1]).font(.system(size: 14, weight: .medium, design: .rounded)).foregroundStyle(Ink.deep.color))
        let room = CGSize(width: world.size.width - 80, height: 60), a = big.measure(in: room), b = small.measure(in: room)
        let card = CGSize(width: max(a.width, b.width) + 34, height: a.height + b.height + 18)
        var t = g
        t.opacity = pop
        t.translateBy(x: end.x, y: end.y + c.big * (c.isWhale ? 0.8 : 1.6) + card.height / 2)
        t.scaleBy(x: 0.7 + 0.3 * pop, y: 0.7 + 0.3 * pop)
        t.fill(Path(roundedRect: CGRect(x: -card.width / 2, y: -card.height / 2, width: card.width, height: card.height), cornerRadius: 17, style: .continuous), with: .color(.white))
        t.draw(big, in: CGRect(x: -a.width / 2, y: -card.height / 2 + 9, width: a.width, height: a.height))
        t.draw(small, in: CGRect(x: -b.width / 2, y: -card.height / 2 + 9 + a.height, width: b.width, height: b.height))
    }
}
