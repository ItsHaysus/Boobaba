import SwiftUI
import WebKit

struct WebGameView: UIViewRepresentable {
    let gameDirectory: URL

    func makeCoordinator() -> Coordinator {
        Coordinator(gameDirectory: gameDirectory)
    }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.addUserScript(WKUserScript(
            source: "window.__BOOBABA_NATIVE__ = true; document.documentElement.classList.add('installed');",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))

        let configuration = WKWebViewConfiguration()
        configuration.userContentController = contentController

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 233 / 255, green: 247 / 255, blue: 255 / 255, alpha: 1)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        let page = gameDirectory.appendingPathComponent("index.html")
        webView.loadFileURL(page, allowingReadAccessTo: gameDirectory)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        private let gameDirectory: URL

        init(gameDirectory: URL) {
            self.gameDirectory = gameDirectory.standardizedFileURL
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url, url.isFileURL else {
                decisionHandler(.cancel)
                return
            }

            let destination = url.standardizedFileURL
            let isInGameDirectory = destination.path == gameDirectory.path
                || destination.path.hasPrefix(gameDirectory.path + "/")
            guard isInGameDirectory else {
                decisionHandler(.cancel)
                return
            }

            if navigationAction.navigationType == .linkActivated,
               destination.path == gameDirectory.path {
                webView.loadFileURL(
                    gameDirectory.appendingPathComponent("index.html"),
                    allowingReadAccessTo: gameDirectory
                )
                decisionHandler(.cancel)
                return
            }

            decisionHandler(.allow)
        }
    }
}
