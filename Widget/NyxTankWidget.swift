import SwiftUI
import WidgetKit

struct TankEntry: TimelineEntry {
    let date: Date
    let kit: Kit
    var burst = Burst()
    var family = ""
    var bare = false

    var mood: Mood { Mood(at: date) }
    var line: String {
        // Until the first tap.
        if !family.isEmpty, burst.step == 0 { return "Tap the water" }
        let hours = Int(date.timeIntervalSince1970 / 3600), lines = kit.tank.lines
        return lines[(hours + burst.step) % lines.count]
    }
}

struct TankProvider: TimelineProvider {
    func placeholder(in context: Context) -> TankEntry { TankEntry(date: .now, kit: .of(Feed.latest, context.displaySize), bare: true) }

    func getSnapshot(in context: Context, completion: @escaping (TankEntry) -> Void) {
        let family = context.isPreview ? "" : "\(context.family)"
        completion(TankEntry(date: .now, kit: .of(Feed.latest, context.displaySize), burst: family.isEmpty ? Burst() : Burst.now(family).at(.now), family: family))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TankEntry>) -> Void) {
        let size = context.displaySize, family = "\(context.family)", real = !context.isPreview
        Task {
            // iOS draws all sizes again after a tap in one of them, and shows the answer when the last one is done.
            // So after a tap nobody waits for the server, everyone keeps their fish, and there is only one picture to draw.
            let busy = real && Burst.isOn
            if !busy { _ = await Feed.ask() }
            // Only now, because a tap may have come while the server was thinking.
            let now = Date.now, tapped = real && Burst.isOn, burst = real ? Burst.now(family).at(now) : Burst()
            let kit = Kit.of(tapped ? Feed.shown(family) : real ? Feed.show(family) : Feed.latest, size)
            // Otherwise the fish find a new place every few minutes. iOS allows a few dozen fresh looks a day.
            let bursts = (1 ... 4).map { burst.since.addingTimeInterval(Double($0) * Burst.rest) }
            let dates = tapped ? [now] : [now] + bursts
            completion(Timeline(entries: dates.map { TankEntry(date: $0, kit: kit, burst: burst.at($0), family: family) },
                                policy: .after(tapped ? bursts[0] : now.addingTimeInterval(20 * 60))))
        }
    }
}

struct NyxTankWidget: Widget {
    private var sizes: [WidgetFamily] {
        #if NO_TALL
        [.systemSmall, .systemMedium, .systemLarge]
        #else
        [.systemSmall, .systemMedium, .systemLarge, .systemExtraLargePortrait]
        #endif
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "NyxTank", provider: TankProvider()) { entry in
            TankScene(kit: entry.kit, mood: entry.mood, line: entry.line, burst: entry.burst, family: entry.family, bare: entry.bare)
                .containerBackground(for: .widget) { entry.mood.water[2].color }
        }
        .configurationDisplayName("Nyx Tank")
        .description("Every container on the server is a fish.")
        .supportedFamilies(sizes)
        .contentMarginsDisabled()
        // The water is the widget, so iOS shouldn't take it away.
        .containerBackgroundRemovable(false)
    }
}

@main
struct NyxTankWidgets: WidgetBundle {
    var body: some Widget { NyxTankWidget() }
}
