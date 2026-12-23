import Foundation
import WebKit

/// Serves the game out of the app itself, at an address that never changes.
///
/// Saved scores and settings belong to the page's address. A file address contains the app's folder, which moves with
/// every update; ftw://game stays put, so what the player saved is still there after an update.
final class GameFiles: NSObject, WKURLSchemeHandler {
  static let scheme = "ftw"

  static var page: URL {
    var address = "\(scheme)://game/index.html"
    #if DEBUG || targetEnvironment(simulator)
    // Screenshots and tests: -ftwQuery "autoplay=1&seed=7"
    let arguments = ProcessInfo.processInfo.arguments
    if let flag = arguments.firstIndex(of: "-ftwQuery"), flag + 1 < arguments.count {
      address += "?" + arguments[flag + 1]
    }
    #endif
    return URL(string: address)!
  }

  private static let types = [
    "html": "text/html; charset=utf-8",
    "js": "text/javascript; charset=utf-8",
    "webmanifest": "application/manifest+json",
    "png": "image/png",
  ]

  func webView(_ webView: WKWebView, start urlSchemeTask: any WKURLSchemeTask) {
    guard let url = urlSchemeTask.request.url, let resources = Bundle.main.resourceURL?.standardizedFileURL else {
      urlSchemeTask.didFailWithError(URLError(.badURL))
      return
    }
    let file = resources.appendingPathComponent(url.path).standardizedFileURL
    let type = Self.types[file.pathExtension]
    var data: Data?
    if type != nil, file.path.hasPrefix(resources.path + "/") { data = try? Data(contentsOf: file) }
    let headers = ["Content-Type": type ?? "text/plain", "Cache-Control": "no-store"]
    let status = data == nil ? 404 : 200
    guard let answer = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else {
      urlSchemeTask.didFailWithError(URLError(.cannotParseResponse))
      return
    }
    urlSchemeTask.didReceive(answer)
    urlSchemeTask.didReceive(data ?? Data())
    urlSchemeTask.didFinish()
  }

  // Every answer above is given in one go, so there is never anything left to stop.
  func webView(_ webView: WKWebView, stop urlSchemeTask: any WKURLSchemeTask) {}
}
