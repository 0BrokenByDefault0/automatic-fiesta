import SwiftUI

@main
struct GrooveBoxApp: App {
    @StateObject private var standalone = StandaloneEngine()

    var body: some Scene {
        WindowGroup {
            MainView(vm: GrooveViewModel(engine: standalone.groove))
                .statusBarHidden(false)
        }
    }
}
