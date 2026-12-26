#if targetEnvironment(simulator)
import SwiftUI

/// The widget's scene inside the app, for the check only: a simulated Home Screen shows a tapped widget without its
/// animation, and here the film can see it. Opens with the launch argument `-burst`.
struct BurstPreview: View {
    static var isOn: Bool { ProcessInfo.processInfo.arguments.contains("-burst") }
    @State private var burst = Burst()
    private let kit = Kit.of(.packed, CGSize(width: 382, height: 806))

    var body: some View {
        TankScene(kit: kit, mood: .day, line: "Step \(burst.step)", burst: burst, family: "")
            .contentShape(Rectangle())
            .onTapGesture { burst = Burst(step: burst.step + 1, finger: $0) }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(.black)
    }
}
#endif
