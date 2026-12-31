import AVFoundation
import SwiftUI
import WebKit

private enum GameURL {
    static let scheme = "boobaba"
    static let host = "app"

    static func make(path: String) -> URL? {
        var components = URLComponents()
        components.scheme = scheme
        components.host = host
        components.path = path
        return components.url
    }
}

struct WebGameView: View {
    let gameDirectory: URL
    @State private var loadState = GameLoadState.loading
    @State private var attempt = UUID()

    var body: some View {
        ZStack {
            GameWebView(gameDirectory: gameDirectory, loadState: $loadState)
                .id(attempt)
                .ignoresSafeArea()
                .opacity(loadState == .ready ? 1 : 0)
                .allowsHitTesting(loadState == .ready)
                .accessibilityHidden(loadState != .ready)

            if loadState != .ready {
                GameLoadingView(loadState: loadState) {
                    loadState = .loading
                    // Recreate the web view, including its content process, on retry.
                    attempt = UUID()
                }
            }
        }
        .background(Color(uiColor: .systemBackground))
    }
}

private enum GameLoadState {
    case loading
    case ready
    case failed
}

private struct GameLoadingView: View {
    let loadState: GameLoadState
    let retry: () -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Image(systemName: "train.side.front.car")
                    .font(.largeTitle)
                    .accessibilityHidden(true)
                if loadState == .loading {
                    ProgressView("Getting your train ready…")
                } else {
                    Text("Let’s try again")
                        .font(.title2)
                    Text("The game couldn’t keep going. Try again to return to the games.")
                    Button("Try Again", action: retry)
                        .buttonStyle(.borderedProminent)
                        .controlSize(.large)
                }
            }
            .multilineTextAlignment(.center)
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .defaultScrollAnchor(.center)
    }
}

// Keep the train and overlapping effects in one audio session. Looping a web
// media element can leave a gap when WebKit seeks back to the beginning.
@MainActor
private final class GameAudio: NSObject, WKScriptMessageHandlerWithReply, AVAudioPlayerDelegate {
    private struct Playback {
        let player: AVAudioPlayer
        let complete: (Any?, String?) -> Void
    }

    private let directory: URL
    private var channels: [String: Playback] = [:]

    init(directory: URL) {
        self.directory = directory
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let request = message.body as? [String: String],
              let action = request["action"] else {
            replyHandler(nil, "Invalid audio request")
            return
        }
        if action == "stopAll" {
            stopAll()
            replyHandler(nil, nil)
            return
        }
        guard let channel = request["channel"], ["engine", "voice", "feedback", "whistle", "tap"].contains(channel) else {
            replyHandler(nil, "Unknown audio channel")
            return
        }
        if action == "stop" {
            stop(channel)
            replyHandler(nil, nil)
            return
        }
        guard action == "play", let name = request["name"], !name.isEmpty,
              name.allSatisfy({ $0.isLetter || $0 == "-" }) else {
            replyHandler(nil, "Invalid audio clip")
            return
        }
        // A second tap can arrive while the same effect is still playing.
        if ["engine", "whistle", "tap"].contains(channel), channels[channel]?.player.isPlaying == true {
            replyHandler(nil, nil)
            return
        }

        stop(channel)
        do {
            let url = directory.appendingPathComponent(name).appendingPathExtension("mp3")
            let player = try AVAudioPlayer(contentsOf: url)
            player.delegate = self
            player.numberOfLoops = channel == "engine" ? -1 : 0
            guard player.play() else {
                replyHandler(nil, "Unable to start \(name)")
                return
            }
            channels[channel] = Playback(player: player, complete: replyHandler)
        } catch {
            replyHandler(nil, error.localizedDescription)
        }
    }

    private func stop(_ channel: String) {
        guard let playback = channels.removeValue(forKey: channel) else { return }
        playback.player.stop()
        playback.complete(nil, nil)
    }

    func stopAll() {
        for channel in Array(channels.keys) { stop(channel) }
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        guard let channel = channels.first(where: { $0.value.player === player })?.key else { return }
        channels.removeValue(forKey: channel)?.complete(nil, flag ? nil : "Audio playback failed")
    }
}

private struct GameWebView: UIViewRepresentable {
    let gameDirectory: URL

    @Binding var loadState: GameLoadState

    func makeCoordinator() -> Coordinator {
        Coordinator(loadState: $loadState, audio: GameAudio(directory: gameDirectory.appendingPathComponent("audio")))
    }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.addScriptMessageHandler(context.coordinator.audio, contentWorld: .page, name: "gameAudio")
        contentController.addUserScript(WKUserScript(
            source: "window.__BOOBABA_NATIVE__ = true;",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))

        let configuration = WKWebViewConfiguration()
        configuration.userContentController = contentController
        configuration.setURLSchemeHandler(
            GameURLSchemeHandler(gameDirectory: gameDirectory),
            forURLScheme: GameURL.scheme
        )

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 233 / 255, green: 247 / 255, blue: 255 / 255, alpha: 1)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        if let page = GameURL.make(path: "/index.html") {
            webView.load(URLRequest(url: page))
        } else {
            NSLog("Boo-baba could not create the game URL.")
            loadState = .failed
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.loadState = $loadState
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        coordinator.audio.stopAll()
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "gameAudio", contentWorld: .page)
        webView.navigationDelegate = nil
        webView.stopLoading()
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var loadState: Binding<GameLoadState>
        let audio: GameAudio

        init(loadState: Binding<GameLoadState>, audio: GameAudio) {
            self.loadState = loadState
            self.audio = audio
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            audio.stopAll()
            loadState.wrappedValue = .loading
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            webView.scrollView.isScrollEnabled = webView.url?.path == "/privacy.html"
            loadState.wrappedValue = .ready
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handleFailure(error)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handleFailure(error)
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            audio.stopAll()
            NSLog("Boo-baba web content process terminated.")
            loadState.wrappedValue = .failed
        }

        private func handleFailure(_ error: Error) {
            let error = error as NSError
            // Replaced navigations can be cancelled during normal navigation.
            guard !(error.domain == NSURLErrorDomain && error.code == NSURLErrorCancelled) else { return }
            NSLog("Boo-baba failed to load: %@", error.localizedDescription)
            loadState.wrappedValue = .failed
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url,
                  url.scheme == GameURL.scheme,
                  url.host == GameURL.host else {
                decisionHandler(.cancel)
                return
            }

            decisionHandler(.allow)
        }
    }
}

private final class GameURLSchemeHandler: NSObject, WKURLSchemeHandler {
    private let gameDirectory: URL

    init(gameDirectory: URL) {
        self.gameDirectory = gameDirectory.standardizedFileURL
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url,
              url.scheme == GameURL.scheme,
              url.host == GameURL.host else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        let requestedPath = url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let resource = gameDirectory.appendingPathComponent(requestedPath).standardizedFileURL
        guard resource.path.hasPrefix(gameDirectory.path + "/") else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        do {
            let values = try resource.resourceValues(forKeys: [.isRegularFileKey])
            guard values.isRegularFile == true else {
                urlSchemeTask.didFailWithError(URLError(.fileDoesNotExist))
                return
            }

            let data = try Data(contentsOf: resource)
            let (mimeType, encoding) = Self.contentType(for: resource.pathExtension)
            let contentType = encoding.map { "\(mimeType); charset=\($0)" } ?? mimeType
            guard let response = HTTPURLResponse(
                url: url,
                statusCode: 200,
                httpVersion: "HTTP/1.1",
                headerFields: [
                    "Content-Type": contentType,
                    "Content-Length": String(data.count),
                    "Access-Control-Allow-Origin": "*"
                ]
            ) else {
                urlSchemeTask.didFailWithError(URLError(.cannotParseResponse))
                return
            }
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(data)
            urlSchemeTask.didFinish()
        } catch {
            NSLog("Boo-baba could not load bundled resource %@: %@", requestedPath, error.localizedDescription)
            urlSchemeTask.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private static func contentType(for fileExtension: String) -> (String, String?) {
        switch fileExtension.lowercased() {
        case "html":
            return ("text/html", "utf-8")
        case "css":
            return ("text/css", "utf-8")
        case "js":
            return ("text/javascript", "utf-8")
        case "json", "webmanifest":
            return ("application/json", "utf-8")
        case "png":
            return ("image/png", nil)
        case "webp":
            return ("image/webp", nil)
        case "svg":
            return ("image/svg+xml", "utf-8")
        case "mp3":
            return ("audio/mpeg", nil)
        default:
            return ("application/octet-stream", nil)
        }
    }
}
