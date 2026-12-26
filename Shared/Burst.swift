import AppIntents
import SwiftUI

// A widget only moves smoothly while it goes from one picture to the next, and for two seconds at most. So the fish
// rest, and every step takes the whole tank to its next resting place in one burst.

/// How many bursts a widget of one size has had, and where the finger was at the last one.
struct Burst: Codable, Equatable {
    var step = 0
    /// Nil when the tank moved by itself.
    var finger: CGPoint?
    var since = Date.now

    /// Without a finger the fish find a new place every few minutes.
    static let rest = 300.0

    func at(_ date: Date) -> Burst {
        let n = Int(date.timeIntervalSince(since) / Self.rest)
        return n < 1 ? self : Burst(step: step + n, since: since.addingTimeInterval(Double(n) * Self.rest))
    }

    static func now(_ family: String) -> Burst {
        if let data = UserDefaults.standard.data(forKey: "burst \(family)"), let burst = try? JSONDecoder().decode(Burst.self, from: data) { return burst }
        let first = Burst()
        first.keep(family)
        return first
    }

    func keep(_ family: String) { UserDefaults.standard.set(try? JSONEncoder().encode(self), forKey: "burst \(family)") }

    /// Someone just tapped a widget of any size.
    static var isOn: Bool {
        UserDefaults.standard.dictionaryRepresentation().keys.contains {
            guard $0.hasPrefix("burst ") else { return false }
            let last = now(String($0.dropFirst(6)))
            return last.finger != nil && last.since.timeIntervalSinceNow > -5
        }
    }
}

/// A finger in the water. Apple wants this in the app and in the widget, although it runs in the widget.
struct Splash: AppIntent {
    static let title: LocalizedStringResource = "Tap the water"
    static let isDiscoverable = false

    @Parameter(title: "Widget") var family: String
    @Parameter(title: "Across") var x: Double
    @Parameter(title: "Down") var y: Double

    init() {}
    init(_ family: String, x: CGFloat, y: CGFloat) {
        self.family = family
        self.x = Double(x); self.y = Double(y)
    }

    func perform() async throws -> some IntentResult {
        let last = Burst.now(family).at(.now)
        Burst(step: last.step + 1, finger: CGPoint(x: x, y: y)).keep(family)
        return .result()
    }
}
