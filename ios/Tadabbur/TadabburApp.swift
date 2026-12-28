import SwiftUI
import AVFoundation

@main
struct TadabburApp: App {
    init() {
        #if os(iOS)
        // Rezitation läuft weiter, wenn der Bildschirm aus ist, und auch bei stummgeschaltetem Klingelton
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        #endif
    }
    var body: some Scene {
        WindowGroup {
            AppAnsicht().ignoresSafeArea().background(Color("Grund").ignoresSafeArea()).preferredColorScheme(.dark)
        }
    }
}
