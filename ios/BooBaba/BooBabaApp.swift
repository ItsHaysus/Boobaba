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
        }
    }
}

private struct ContentView: View {
    private let gameDirectory = GameResources.validatedDirectory()

    var body: some View {
        Group {
            if let gameDirectory {
                WebGameView(gameDirectory: gameDirectory)
            } else {
                VStack(spacing: 12) {
                    Image(systemName: "train.side.front.car")
                        .font(.largeTitle)
                        .accessibilityHidden(true)
                    Text("Boo-baba could not start")
                        .font(.title2)
                    Text("Some game files are missing or unreadable. Please ask a grown-up to update the app.")
                }
                .multilineTextAlignment(.center)
                .padding()
            }
        }
    }
}

private enum GameResources {
    // Keep this list in sync with the game's bundled runtime dependencies.
    private static let requiredFiles = [
        "index.html", "privacy.html", "styles.css", "app.js", "album.js",
        "jigsaw.js", "jigsaw-view.js", "wash.js",
        "sound.js", "track.js", "train-transparent.png",
        "art/train/body.webp", "art/train/wheel.webp",
        "art/animals/bear.webp", "art/animals/cat.webp", "art/animals/fox.webp",
        "art/animals/frog.webp", "art/animals/panda.webp", "art/animals/rabbit.webp",
        "art/jigsaws/freight.webp", "art/jigsaws/passenger.webp", "art/jigsaws/steam.webp",
        "art/scenery/home.webp", "art/scenery/ride.webp", "art/scenery/ride-foreground.svg",
        "art/scenery/station.webp", "art/scenery/wash.webp",
        "art/tools/bubbles.webp", "art/tools/jigsaw.webp", "art/tools/rinse.webp", "art/tools/sponge.webp",
        "audio/all-aboard.mp3", "audio/arrival.mp3", "audio/bear.mp3", "audio/cat.mp3",
        "audio/fox.mp3", "audio/frog.mp3", "audio/panda.mp3",
        "audio/rabbit.mp3", "audio/tap.mp3", "audio/train.mp3",
        "audio/whistle.mp3"
    ]

    static func validatedDirectory(in bundle: Bundle = .main) -> URL? {
        guard let directory = bundle.resourceURL?.appendingPathComponent("WebApp", isDirectory: true) else {
            NSLog("Boo-baba game resource directory is unavailable.")
            return nil
        }

        let invalidFiles = requiredFiles.filter { path in
            let url = directory.appendingPathComponent(path)
            guard let values = try? url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey]),
                  values.isRegularFile == true,
                  let size = values.fileSize, size > 0 else {
                return true
            }
            return !FileManager.default.isReadableFile(atPath: url.path)
        }

        guard invalidFiles.isEmpty else {
            NSLog("Boo-baba game resources missing or unreadable: %@", invalidFiles.joined(separator: ", "))
            return nil
        }
        return directory
    }
}
