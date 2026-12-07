import AVFoundation
import SwiftUI

@main
struct BooBabaApp: App {
    init() {
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback)
        } catch {
            NSLog("Unable to configure Boo-baba audio playback: %@", error.localizedDescription)
        }
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea()
        }
    }
}

private struct ContentView: View {
    private let gameDirectory = Bundle.main.resourceURL?.appendingPathComponent("WebApp", isDirectory: true)

    var body: some View {
        Group {
            if let gameDirectory {
                WebGameView(gameDirectory: gameDirectory)
            } else {
                VStack(spacing: 12) {
                    Image(systemName: "train.side.front.car")
                        .font(.largeTitle)
                    Text("Boo-baba could not start")
                        .font(.title2)
                    Text("The bundled game files are missing.")
                }
            }
        }
    }
}
