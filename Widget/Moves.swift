import SwiftUI

// How one burst looks. Everything here only depends on the number of the step, so two pictures in a row fit together
// and iOS draws the way between them. It can only go straight from one value to the next, but a turn may go around
// many times, and curves, loops and wagging tails are made of such turns.

extension Layout {
    /// Where a school rests, and which way it looks.
    func pose(_ g: Group, _ step: Int) -> (x: CGFloat, y: CGFloat, way: CGFloat) {
        // Steps of the golden ratio: never the same place twice, and always at least a third of the way across.
        let way = Dice.seed(g.id) % 2 == 0 ? 0.618_033_988_7 : -0.618_033_988_7
        func x(_ n: Int) -> CGFloat {
            let u = g.phase / (2 * .pi) + Double(n) * way
            return g.cx + g.X * CGFloat(2 * (u - u.rounded(.down)) - 1)
        }
        return (x(step), g.cy + g.Y * CGFloat(cos(Double(step) * 2.4 + g.phase)), x(step) >= x(step - 1) ? 1 : -1)
    }
}

/// When a fish starts and how long it takes. Together at most 1.9 seconds, because iOS cuts everything off after two.
struct Dash: Equatable {
    var delay: Double, time: Double, slow: Bool

    /// The shock runs through the water: who is close to the finger goes first.
    init(_ from: CGPoint, finger: CGPoint?, across: CGFloat, dice: CGFloat, slow: Bool) {
        let far = finger.map { min(1, hypot($0.x - from.x, $0.y - from.y) / across) } ?? dice
        delay = Double(far) * 0.45 + Double(dice) * 0.08
        self.slow = slow
        time = slow ? 1.85 - delay : 0.95 + Double(dice) * 0.35
    }

    var flip: Animation { .easeInOut(duration: 0.24).delay(delay) }
    /// Off with a jerk, then gliding, so a looping still happens on the way. The whale takes its time.
    var across: Animation { (slow ? Animation.easeInOut(duration: time) : Animation.timingCurve(0.3, 0.1, 0.4, 1, duration: time)).delay(delay) }
    var down: Animation { .easeInOut(duration: time).delay(delay) }
}

extension View {
    /// To and fro `times` times during a step, `far` to one side and back. It ends where it began.
    func wags(_ far: CGFloat, times: Int, step: Int) -> some View {
        let turn = Double(step * times) * 360
        return self
            .rotationEffect(.degrees(turn)).offset(x: -far / 4)
            .rotationEffect(.degrees(-2 * turn)).offset(x: -far / 4)
            .rotationEffect(.degrees(turn)).offset(x: far / 2)
    }

    /// A looping: once up and over, with the nose always in front. `count` is how many there were so far.
    func loops(_ radius: CGFloat, count: Int) -> some View {
        offset(y: radius).rotationEffect(.degrees(Double(count) * -360)).offset(y: -radius)
    }
}
