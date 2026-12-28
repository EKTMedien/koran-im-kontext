import SwiftUI
import WebKit

// Zeigt die App-Dateien aus dem Paket (Ordner web). Es wird keine Internetseite geladen,
// nur die Tonaufnahmen kommen beim ersten Hören aus dem Netz.
final class Dateien: NSObject, WKURLSchemeHandler {
    static let schema = "tadabbur"
    static let start = URL(string: "tadabbur://app/index.html")!
    private let wurzel = (Bundle.main.resourceURL ?? Bundle.main.bundleURL).appendingPathComponent("web").standardizedFileURL
    private let typen = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
                         "png": "image/png", "woff2": "font/woff2", "webmanifest": "application/manifest+json"]

    func webView(_ webView: WKWebView, start aufgabe: WKURLSchemeTask) {
        guard let url = aufgabe.request.url else { return }
        let datei = wurzel.appendingPathComponent(url.path.count > 1 ? url.path : "index.html").standardizedFileURL
        guard datei.path.hasPrefix(wurzel.path + "/"), let inhalt = try? Data(contentsOf: datei),
              let antwort = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": typen[datei.pathExtension] ?? "application/octet-stream", "Content-Length": String(inhalt.count)]) else {
            aufgabe.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        aufgabe.didReceive(antwort); aufgabe.didReceive(inhalt); aufgabe.didFinish()
    }
    func webView(_ webView: WKWebView, stop aufgabe: WKURLSchemeTask) {}
}

final class Steuerung: NSObject, WKNavigationDelegate, WKUIDelegate {
    private let dateien = Dateien()

    @MainActor func neueAnsicht() -> WKWebView {
        let k = WKWebViewConfiguration()
        k.setURLSchemeHandler(dateien, forURLScheme: Dateien.schema)
        k.mediaTypesRequiringUserActionForPlayback = []
        #if os(iOS)
        k.allowsInlineMediaPlayback = true
        #endif
        let w = WKWebView(frame: .zero, configuration: k)
        w.navigationDelegate = self; w.uiDelegate = self
        #if os(iOS)
        w.isOpaque = false; w.backgroundColor = UIColor(named: "Grund"); w.scrollView.backgroundColor = UIColor(named: "Grund")
        w.scrollView.contentInsetAdjustmentBehavior = .never
        #endif
        w.load(URLRequest(url: Dateien.start))
        return w
    }

    // Links nach außen (quran.com, Quellen) öffnen im Browser, die App selbst bleibt stehen
    func webView(_ webView: WKWebView, decidePolicyFor aktion: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = aktion.request.url, url.scheme == "https" || url.scheme == "http" else { decisionHandler(.allow); return }
        oeffne(url); decisionHandler(.cancel)
    }
    func webView(_ webView: WKWebView, createWebViewWith k: WKWebViewConfiguration, for aktion: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = aktion.request.url, url.scheme == "https" { oeffne(url) }
        return nil
    }
    private func oeffne(_ url: URL) {
        #if os(iOS)
        UIApplication.shared.open(url)
        #else
        NSWorkspace.shared.open(url)
        #endif
    }
    // Beendet iOS den Anzeigeprozess im Hintergrund, wird neu geladen statt eine leere Fläche zu zeigen
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    #if os(iOS)
    // Kompass: Die Frage nach dem Bewegungssensor stellt die App nur sich selbst
    func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo,
                 decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        decisionHandler(origin.protocol == Dateien.schema ? .grant : .deny)
    }
    #endif
}

#if os(iOS)
struct AppAnsicht: UIViewRepresentable {
    func makeCoordinator() -> Steuerung { Steuerung() }
    func makeUIView(context: Context) -> WKWebView { context.coordinator.neueAnsicht() }
    func updateUIView(_ ansicht: WKWebView, context: Context) {}
}
#else
struct AppAnsicht: NSViewRepresentable {
    func makeCoordinator() -> Steuerung { Steuerung() }
    func makeNSView(context: Context) -> WKWebView { context.coordinator.neueAnsicht() }
    func updateNSView(_ ansicht: WKWebView, context: Context) {}
}
#endif
