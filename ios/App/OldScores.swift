import Foundation
import WebKit

/// Brings over what the app before this one saved.
///
/// That app opened its page as a file, so its records belong to file://, where a page at ftw://game cannot see them. An
/// empty page opened the same way reads them out once, and the game's page then keeps the better of each record.
@MainActor
final class OldScores: NSObject, WKNavigationDelegate {
  private static let movedKey = "oldScoresMoved"
  private static let lateKey = "oldScoresLate"

  static var areMoved: Bool {
    get { UserDefaults.standard.bool(forKey: movedKey) }
    set { UserDefaults.standard.set(newValue, forKey: movedKey) }
  }

  /// What came in after the game had started without it, as a script for the next launch.
  static var lateScript: String? {
    get { UserDefaults.standard.string(forKey: lateKey) }
    set { UserDefaults.standard.set(newValue, forKey: lateKey) }
  }

  #if DEBUG
  /// Tests: -ftwOldScore 1234 leaves a record behind the way the old app did, for the next launch to find.
  static let recordToLeave: Int? = {
    let arguments = ProcessInfo.processInfo.arguments
    guard let flag = arguments.firstIndex(of: "-ftwOldScore"), flag + 1 < arguments.count else { return nil }
    return Int(arguments[flag + 1])
  }()
  #endif

  private let web = WKWebView(frame: .zero)
  private var completion: ((String?) -> Void)?

  /// Answers once: with a script for the game's page, or with nil if the old records could not be read in time.
  /// Hold on to the reader after a nil: a late answer is kept as `lateScript`.
  func read(completion: @escaping (String?) -> Void) {
    self.completion = completion
    guard let page = Bundle.main.url(forResource: "old-scores", withExtension: "html") else { return finish(nil) }
    web.navigationDelegate = self
    web.loadFileURL(page, allowingReadAccessTo: page)
    #if DEBUG
    if Self.recordToLeave != nil { return }
    #endif
    // Nobody should wait at a dark screen for an old score. If it comes later than this, the next launch brings it over.
    Task { [weak self] in
      try? await Task.sleep(for: .seconds(3))
      self?.finish(nil)
    }
  }

  private func finish(_ script: String?) {
    if let completion {
      completion(script)
    } else if let script {
      Self.lateScript = script
    }
    completion = nil
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    #if DEBUG
    if let score = Self.recordToLeave {
      webView.evaluateJavaScript("localStorage.setItem('ftw_hi', '\(score)')") { [weak self] _, _ in self?.finish(nil) }
      return
    }
    #endif
    let names = "['ftw_hi', 'ftw_time', 'ftw_mute', 'ftw_guide', 'ftw_duo_hand', 'ftw_duo_haptics']"
    let script = "JSON.stringify(Object.fromEntries(\(names).map(name => [name, localStorage.getItem(name)])))"
    webView.evaluateJavaScript(script) { [weak self] value, _ in
      self?.finish((value as? String).map { Self.keepBetter(than: $0) })
    }
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
    finish(nil)
  }

  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
    finish(nil)
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    finish(nil)
  }

  /// Safe to run any number of times: a record is only ever raised, and a setting only filled in where there is none.
  private static func keepBetter(than json: String) -> String {
    """

      {
        const old = \(json);
        for (const name of ['ftw_hi', 'ftw_time'])
          if (Number(old[name]) > Number(localStorage.getItem(name))) localStorage.setItem(name, old[name]);
        for (const name of ['ftw_mute', 'ftw_guide', 'ftw_duo_hand', 'ftw_duo_haptics'])
          if (old[name] !== null && localStorage.getItem(name) === null) localStorage.setItem(name, old[name]);
      }
      """
  }
}
