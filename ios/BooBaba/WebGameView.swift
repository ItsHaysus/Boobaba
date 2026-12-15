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

private struct GameWebView: UIViewRepresentable {
    let gameDirectory: URL

    @Binding var loadState: GameLoadState

    func makeCoordinator() -> Coordinator {
        Coordinator(loadState: $loadState)
    }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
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
        webView.navigationDelegate = nil
        webView.stopLoading()
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var loadState: Binding<GameLoadState>

        init(loadState: Binding<GameLoadState>) {
            self.loadState = loadState
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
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
