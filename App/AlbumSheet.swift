import SwiftUI

/// Everyone who can be caught. Who wasn't yet is only a shadow.
struct AlbumSheet: View {
    let tank: Tank
    @Environment(\.dismiss) private var dismiss
    private let caught = Album.all

    var body: some View {
        let done = tank.running.filter { caught[$0.name] != nil }.count
        NavigationStack {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 10)], spacing: 14) {
                    ForEach(tank.running) { c in
                        let times = caught[c.name] ?? 0
                        VStack(spacing: 4) {
                            if times > 0 {
                                Image(uiImage: WhoIsHere.portrait(c, tank))
                            } else {
                                Image(uiImage: WhoIsHere.portrait(c, tank)).renderingMode(.template).foregroundStyle(.tertiary)
                            }
                            Text(times > 0 ? c.name : "?").font(.caption).lineLimit(1)
                            Text(times > 1 ? "\(times) times" : " ").font(.caption2).foregroundStyle(.secondary)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding()
            }
            .navigationTitle(done == tank.running.count && done > 0 ? "All \(done) caught!" : "\(done) of \(tank.running.count) caught")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }
}
