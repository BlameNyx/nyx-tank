import Foundation

/// Everyone ever caught, and how often.
enum Album {
    private static let key = "album"
    static var all: [String: Int] { UserDefaults.standard.dictionary(forKey: key) as? [String: Int] ?? [:] }

    static func add(_ name: String) -> Int {
        var album = all
        album[name, default: 0] += 1
        UserDefaults.standard.set(album, forKey: key)
        return album[name]!
    }

    // Fishing used to be on the widget, and app and widget can't read each other's notes. So whoever comes
    // from the widget brings its old album along. Taking it twice changes nothing.

    /// Opens the app, or right the album in it.
    static func door(album open: Bool) -> URL {
        var url = URLComponents()
        url.scheme = "nyxtank"; url.host = open ? "album" : "tank"
        if !all.isEmpty, let data = try? JSONEncoder().encode(all) { url.queryItems = [URLQueryItem(name: "caught", value: data.base64EncodedString())] }
        return url.url!
    }

    static func take(from url: URL) {
        guard let text = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "caught" })?.value,
              let data = Data(base64Encoded: text), let old = try? JSONDecoder().decode([String: Int].self, from: data) else { return }
        UserDefaults.standard.set(all.merging(old, uniquingKeysWith: max), forKey: key)
    }
}
