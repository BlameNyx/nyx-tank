import OSLog
import SwiftUI
import UIKit
import WidgetKit

/// How long things take. The check on the simulated iPhone reads it.
private let clock = Logger(subsystem: "com.yhirsh.nyxtank", category: "clock")

@main
struct NyxTankApp: App {
    var body: some Scene {
        WindowGroup { screen.preferredColorScheme(.dark).statusBarHidden() }
    }

    @ViewBuilder
    private var screen: some View {
        #if targetEnvironment(simulator)
        if BurstPreview.isOn { BurstPreview() } else { TankScreen() }
        #else
        TankScreen()
        #endif
    }
}

struct TankScreen: View {
    @State private var world = World(Feed.latest)
    @State private var tank = Feed.latest
    /// When the server last answered.
    @State private var heard: Date?
    @State private var shelf = Shelf()
    @State private var tilt = Tilt()
    /// No light picked means the light of the hour.
    @State private var light = Mood(rawValue: UserDefaults.standard.string(forKey: "lights") ?? "")
    @State private var line = 0
    @State private var showsList = false
    @State private var showsAlbum = false
    @State private var fishing = false
    /// A finger holds the line.
    @State private var holds = false
    @Environment(\.scenePhase) private var phase

    /// Keeps the drawn props between frames.
    final class Shelf {
        private var props: Props?
        func props(_ world: World, _ mood: Mood) -> Props {
            if let props, props.mood == mood, props.size == world.size { return props }
            let began = Date.now, made = Props(world, mood)
            clock.notice("light drawn in \(Int(Date.now.timeIntervalSince(began) * 1000)) ms")
            props = made
            return made
        }
    }

    var body: some View {
        GeometryReader { geo in
            let insets = geo.safeAreaInsets
            TimelineView(.animation(paused: phase == .background)) { frame in
                Canvas { g, size in
                    let empty = world.size.width == 0, began = Date.now
                    world.fill(size, top: insets.top, bottom: insets.bottom)
                    guard world.size.width > 0 else { return }
                    if empty { clock.notice("\(world.fish.count) fish drawn in \(Int(Date.now.timeIntervalSince(began) * 1000)) ms") }
                    world.step(to: frame.date)
                    let lines = world.tank.lines
                    Stage(world: world, props: shelf.props(world, light ?? Mood(at: frame.date)), lean: tilt.now(), line: lines[line % lines.count]).draw(g)
                }
            }
            .ignoresSafeArea()
            .contentShape(Rectangle())
            .gesture(SpatialTapGesture(coordinateSpace: .global).onEnded { tap($0.location) }, isEnabled: !fishing)
            .gesture(hold, isEnabled: fishing)
            .accessibilityElement()
            .accessibilityLabel("Fish tank, \(world.tank.count) containers")
            .accessibilityIdentifier("tank")
        }
        .overlay(alignment: .topTrailing) { buttons }
        .overlay(alignment: .bottom) { Version(size: 12).padding(.bottom, 4).allowsHitTesting(false).accessibilityIdentifier("version") }
        .sheet(isPresented: $showsList) { WhoIsHere(tank: tank, heard: heard) }
        .sheet(isPresented: $showsAlbum) { AlbumSheet(tank: tank) }
        .onAppear { world.feel = Self.feel }
        .onOpenURL { url in
            Album.take(from: url)
            if url.host == "album" { showsAlbum = true }
        }
        .task(id: phase) { await listen() }
        .onChange(of: phase, initial: true) { _, now in
            now == .active ? tilt.start() : tilt.stop()
            // On a charger it stays on, like a tank on a desk.
            UIDevice.current.isBatteryMonitoringEnabled = true
            UIApplication.shared.isIdleTimerDisabled = now == .active && UIDevice.current.batteryState != .unplugged && UIDevice.current.batteryState != .unknown
        }
    }

    /// While the tank is open it follows the server, and the widgets hear about anything big.
    private func listen() async {
        guard phase == .active, Feed.address != nil else { return }
        while !Task.isCancelled {
            if let new = await Feed.ask(), !Task.isCancelled {
                let moved = new.all.map(\.state) != tank.all.map(\.state) || new.all.count != tank.all.count
                tank = new; heard = .now
                world.update(new)
                if moved { WidgetCenter.shared.reloadAllTimelines() }
            }
            try? await Task.sleep(for: .seconds(5))
        }
    }

    private var buttons: some View {
        VStack(spacing: 10) {
            Button { next() } label: {
                Image(systemName: light.map(\.symbol) ?? "clock").frame(width: 30, height: 30)
            }
            .accessibilityLabel("Light: \(light?.rawValue ?? "by the clock")")
            .accessibilityIdentifier("light")
            Button { showsList = true } label: {
                Image(systemName: "list.bullet").frame(width: 30, height: 30)
            }
            .accessibilityLabel("Who is in the tank")
            .accessibilityIdentifier("list")
            Button { fish() } label: {
                Image(systemName: fishing ? "xmark" : "figure.fishing").frame(width: 30, height: 30)
            }
            .accessibilityLabel(fishing ? "Stop fishing" : "Go fishing")
            .accessibilityIdentifier("fishing")
            if fishing {
                Button { showsAlbum = true } label: {
                    Image(systemName: "book.fill").frame(width: 30, height: 30)
                }
                .accessibilityLabel("Album")
                .accessibilityIdentifier("album")
            }
        }
        .buttonStyle(.glass)
        .buttonBorderShape(.circle)
        .padding(.trailing, 14)
        .padding(.top, 6)
    }

    private func next() {
        let order: [Mood?] = [nil, .day, .dusk, .night]
        light = order[((order.firstIndex(of: light) ?? 0) + 1) % order.count]
        UserDefaults.standard.set(light?.rawValue, forKey: "lights")
    }

    private func fish() {
        fishing.toggle()
        if fishing { world.tell("Hold the water. Let go when it bites!") } else { world.rod = nil; world.letGo() }
    }

    /// A finger with a line on it.
    private var hold: some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .global)
            .onChanged { touch in
                guard !onCrab(touch.startLocation) else { return }
                if holds { world.drag(touch.location) } else { holds = true; world.cast(touch.location) }
            }
            .onEnded { touch in
                holds = false
                if onCrab(touch.startLocation) { showsAlbum = true } else { world.reel() }
            }
    }

    private func onCrab(_ at: CGPoint) -> Bool { at.y > world.ground - 74 * world.k && at.x > world.size.width - 90 * world.k }

    private static func feel(_ what: Feel) {
        switch what {
        case .nibble: UIImpactFeedbackGenerator(style: .light).impactOccurred()
        case .bite: UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
        case .caught: UINotificationFeedbackGenerator().notificationOccurred(.success)
        case .lost: UINotificationFeedbackGenerator().notificationOccurred(.warning)
        }
    }

    private func tap(_ at: CGPoint) {
        UIImpactFeedbackGenerator(style: .soft).impactOccurred()
        let k = world.k, W = world.size.width
        if onCrab(at) {
            line += 1 // the crab and its bubble
        } else if abs(at.x - W * 0.4) < 26 * k, at.y > world.ground - 42 * k {
            showsList = true // the little server
        } else {
            world.tap(at)
        }
    }
}

extension Mood {
    var symbol: String {
        switch self {
        case .day: "sun.max.fill"
        case .dusk: "sunset.fill"
        case .night: "moon.stars.fill"
        }
    }
}
