import XCTest

/// Opens the app, puts the widgets on a real (simulated) Home Screen, and takes pictures of everything.
/// The pictures are looked at by hand: do they look right?
final class Checks: XCTestCase {
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() { continueAfterFailure = true }

    private func shot(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name; picture.lifetime = .keepAlways
        add(picture)
    }

    private func note(_ name: String, _ text: String) {
        let file = XCTAttachment(string: text)
        file.name = name; file.lifetime = .keepAlways
        add(file)
    }

    private func wait(_ seconds: Double) { Thread.sleep(forTimeInterval: seconds) }

    func test1App() {
        let app = XCUIApplication()
        app.launchArguments = ["-lights", "day"]
        app.launch()
        wait(3)
        shot("app-1"); wait(1); shot("app-2")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.3)).tap()
        wait(0.7); shot("app-food-1"); wait(1.2); shot("app-food-2")
        app.buttons["light"].tap(); wait(0.6); shot("app-dusk")
        app.buttons["light"].tap(); wait(0.6); shot("app-night")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.86, dy: 0.93)).tap(); wait(0.4); shot("app-crab")
        app.buttons["list"].tap(); wait(1.2); shot("app-list")
        app.buttons["Done"].tap()
        fishInApp(app)
        // By now the pretend server has news. See tools/pretend.py.
        for i in 0 ..< 14 { shot("live-\(String(format: "%02d", i))"); wait(2.2) }
        XCTAssertEqual(app.state, .runningForeground)
    }

    /// The widget's bursts, in the app, because a simulated Home Screen leaves their animation out. To be watched in the film.
    func test0Burst() {
        let app = XCUIApplication()
        app.launchArguments = ["-burst"]
        app.launch()
        wait(3); shot("motion-rest")
        for (x, y) in [(0.3, 0.3), (0.7, 0.6), (0.5, 0.45), (0.2, 0.7)] {
            app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap()
            wait(3)
        }
        shot("motion-end")
    }

    func test2Widgets() {
        XCUIApplication().launch() // so that iOS knows about its widgets
        wait(2)
        XCUIDevice.shared.press(.home)
        wait(1.5)
        shot("home-before")
        guard add(page: 1) else { note("tree", home.debugDescription); shot("stuck"); XCTFail("no gallery"); return }
        wait(6)
        look(1)
        // The rest through the menu of the widget itself.
        for (size, name) in [(2, "Large widget"), (3, "Extra Large Portrait widget"), (0, "Small widget"), (3, "Extra Large Portrait widget")] {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.17)).press(forDuration: 1.4)
            wait(1)
            guard tap(name, exact: true, timeout: 5) else { note("tree-\(size)", home.debugDescription); shot("stuck-\(size)"); XCUIDevice.shared.press(.home); wait(1); continue }
            wait(9)
            look(size)
        }
    }

    /// The chess clock: its three sizes in the gallery, then on the Home Screen, a tap on the arrow, and another project.
    func test3Clock() {
        XCUIApplication().launch()
        wait(2)
        XCUIDevice.shared.press(.home); wait(1.5)
        guard gallery("clock") else { note("tree-clock", home.debugDescription); shot("clock-stuck"); return }
        let title = home.staticTexts["Whose Turn"]
        for _ in 0 ..< 8 where !title.isHittable { home.swipeLeft(); wait(0.8) }
        home.swipeLeft(); wait(0.8); home.swipeLeft(); wait(15); shot("clock-gallery")
        XCTAssertTrue(title.isHittable)
        guard tap("Add Widget") else { shot("clock-stuck"); return }
        wait(1.5)
        if !tap("Done", exact: true, timeout: 3) { XCUIDevice.shared.press(.home) }
        wait(8); shot("clock-home")
        let arrow = home.buttons["Look again"].firstMatch
        // It may have landed on the next page.
        if !arrow.waitForExistence(timeout: 20) { home.swipeLeft(); wait(8); shot("clock-home-next") }
        for i in 0 ..< 3 {
            guard arrow.waitForExistence(timeout: 20) else { note("tree-arrow", home.debugDescription); XCTFail("no arrow"); return }
            arrow.tap(); wait(3); shot("clock-move-\(i)")
        }
        // Another project, through Edit Widget.
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.17)).press(forDuration: 1.4); wait(1)
        guard tap("Edit Widget", timeout: 5) else { note("tree-menu", home.debugDescription); XCTFail("no menu"); return }
        wait(2); shot("clock-edit")
        guard tap("Moon Bakery", timeout: 60) else { note("tree-edit", home.debugDescription); XCTFail("no picker"); return }
        wait(2); shot("clock-list")
        guard tap("Paper Boats", timeout: 30) else { note("tree-list", home.debugDescription); XCTFail("no projects"); return }
        wait(1); XCUIDevice.shared.press(.home); wait(8); shot("clock-boats")
        for name in ["Medium widget", "Small widget"] {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.25, dy: 0.17)).press(forDuration: 1.4); wait(1)
            guard tap(name, exact: true, timeout: 8) else { XCTFail("no \(name)"); return }
            wait(9); shot("clock-\(name.prefix(5))")
        }
    }

    /// Whose Turn with a server: does it show what the server says, and the news after a tap on the arrow?
    func test4Real() throws {
        try tell("you", "Is the server heard?")
        XCUIApplication().launch()
        wait(2)
        XCUIDevice.shared.press(.home); wait(1.5)
        guard gallery("real") else { note("tree-real", home.debugDescription); shot("real-stuck"); XCTFail("no gallery"); return }
        for _ in 0 ..< 8 where !home.staticTexts["Whose Turn"].isHittable { home.swipeLeft(); wait(0.8) }
        home.swipeLeft(); wait(0.8); home.swipeLeft(); wait(2)
        guard tap("Add Widget") else { shot("real-stuck"); XCTFail("no button"); return }
        wait(1.5)
        if !tap("Done", exact: true, timeout: 3) { XCUIDevice.shared.press(.home) }
        XCTAssertTrue(home.staticTexts["Is the server heard?"].waitForExistence(timeout: 200)); shot("real-first")
        try tell("claude", "The server has news")
        home.buttons["Look again"].firstMatch.tap()
        XCTAssertTrue(home.staticTexts["The server has news"].waitForExistence(timeout: 60)); shot("real-news")
    }

    /// What C-Tower will do one day.
    private func tell(_ side: String, _ what: String) throws {
        var ask = URLRequest(url: URL(string: "http://127.0.0.1:8766/board")!)
        ask.httpMethod = "PUT"
        ask.setValue("Bearer only for this check, nothing secret", forHTTPHeaderField: "Authorization")
        let turn: [String: Any] = ["side": side, "what": what, "since": Date().timeIntervalSince1970 - 90]
        ask.httpBody = try JSONSerialization.data(withJSONObject: ["projects": [["id": "kite", "name": "Kite Club", "turn": turn]]])
        let told = expectation(description: "the server took it")
        URLSession.shared.dataTask(with: ask) { _, reply, _ in
            XCTAssertEqual((reply as? HTTPURLResponse)?.statusCode, 204)
            told.fulfill()
        }.resume()
        wait(for: [told], timeout: 10)
    }

    private func look(_ size: Int) {
        shot("widget-\(size)")
        burst(size)
    }

    /// Taps the water a few times. The number of bursts is on the tank. The film shows how they move.
    private func burst(_ size: Int) {
        let tank = home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Fish tank: '")).firstMatch
        // Until the widget is drawn, a tap would open the app.
        _ = tank.waitForExistence(timeout: 40)
        var story = "before: \(tank.value ?? "?")\n"
        let before = tank.value as? String
        for i in 0 ..< 4 {
            home.coordinate(withNormalizedOffset: CGVector(dx: size == 0 ? 0.24 : i % 2 == 0 ? 0.3 : 0.7, dy: 0.17)).tap()
            wait(3); shot("burst-\(size)-\(i)")
            story += "\(i): \(tank.exists ? tank.value ?? "?" : "gone") \(tank.exists ? tank.label : "")\n"
        }
        note("story-\(size)", story)
        XCTAssertNotEqual(tank.value as? String, before, "nothing moved")
        guard size == 3, tap("Show the album", exact: true, timeout: 4) else { return }
        // The crab leads to the album in the app.
        let app = XCUIApplication()
        XCTAssertTrue(app.navigationBars.matching(NSPredicate(format: "identifier CONTAINS 'caught'")).firstMatch.waitForExistence(timeout: 20))
        shot("album-from-widget")
        XCUIDevice.shared.press(.home); wait(2)
    }

    /// Holds the hook into the water for different times, until someone is caught.
    private func fishInApp(_ app: XCUIApplication) {
        app.buttons["fishing"].tap(); wait(0.5); shot("fishing-start")
        for i in 0 ..< 14 {
            let at = app.coordinate(withNormalizedOffset: CGVector(dx: 0.3 + 0.1 * Double(i % 4), dy: 0.35 + 0.08 * Double(i % 5)))
            at.press(forDuration: 2.2 + Double(i % 5) * 0.45)
            wait(1.1); shot("fishing-\(String(format: "%02d", i))")
        }
        app.buttons["album"].tap(); wait(1.2); shot("fishing-album")
        app.buttons["Done"].tap(); wait(0.8)
        app.buttons["fishing"].tap(); wait(0.4)
    }

    /// Long press, Edit, Add Widget, search, swipe to the size, Add Widget, Done.
    private func add(page: Int) -> Bool {
        guard gallery("\(page)") else { return false }
        for _ in 0 ..< page { home.swipeLeft(); wait(0.8) }
        shot("gallery")
        guard tap("Add Widget") else { return false }
        wait(1.5)
        if !tap("Done", exact: true, timeout: 3) { XCUIDevice.shared.press(.home) }
        return true
    }

    /// The gallery, opened at this app.
    private func gallery(_ step: String) -> Bool {
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.62)).press(forDuration: 2.2)
        wait(1)
        // A long press on an icon or a widget opens its menu first.
        let edit = home.buttons.matching(NSPredicate(format: "label == %@", "Edit Home Screen")).firstMatch
        if edit.exists { edit.tap(); wait(1.2) }
        shot("step-edit-\(step)")
        guard tap("Edit", exact: true) else { return false }
        wait(0.8)
        guard tap("Add Widget") else { return false }
        wait(2)
        shot("step-gallery-\(step)")
        let search = home.searchFields.firstMatch
        guard search.waitForExistence(timeout: 8) else { return false }
        search.tap(); wait(0.8); search.typeText("Nyx"); wait(1.5)
        shot("step-search-\(step)")
        // A phone that just met the app takes a while to find its widgets.
        for _ in 0 ..< 8 {
            if tap("Nyx Tank", timeout: 5) { wait(2); return true }
            search.typeText(XCUIKeyboardKey.delete.rawValue); wait(4); search.typeText("x")
        }
        return false
    }

    @discardableResult
    private func tap(_ label: String, exact: Bool = false, timeout: Double = 8) -> Bool {
        let match = NSPredicate(format: exact ? "label == %@" : "label CONTAINS %@", label), end = Date().addingTimeInterval(timeout)
        while Date() < end {
            for kind in [home.buttons, home.menuItems, home.cells, home.staticTexts, home.otherElements] {
                let found = kind.matching(match).allElementsBoundByIndex.last(where: \.isHittable)
                if let found { found.tap(); return true }
            }
            wait(0.4)
        }
        return false
    }
}
