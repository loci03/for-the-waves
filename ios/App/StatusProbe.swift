#if DEBUG
import UIKit
import WebKit

/// How the UI tests see into the page: an invisible point whose accessibility value is the game's own report of itself.
/// Debug builds only.
final class StatusProbe: UIView {
  static let startScript = """

    window.__ftwErrors = [];
    addEventListener('error', e => window.__ftwErrors.push(e.message + ' at line ' + e.lineno));
    addEventListener('unhandledrejection', e => window.__ftwErrors.push(String(e.reason)));
    localStorage.setItem('ftw_test_launches', 1 + Number(localStorage.getItem('ftw_test_launches')));
    """

  private weak var game: GameViewController?
  private var timer: Timer?

  init(game: GameViewController) {
    self.game = game
    super.init(frame: CGRect(x: 0, y: 0, width: 1, height: 1))
    isUserInteractionEnabled = false
    isAccessibilityElement = true
    accessibilityIdentifier = "ftw.status"
    timer = Timer.scheduledTimer(
      timeInterval: 0.25, target: self, selector: #selector(readPage), userInfo: nil, repeats: true)
  }

  required init?(coder: NSCoder) {
    fatalError("StatusProbe is only made in code")
  }

  @objc private func readPage() {
    guard let game else {
      timer?.invalidate()
      return
    }
    let script = """
      JSON.stringify({
        ready: window.__ftwReady === true, mode: '\(game.mode.rawValue)', loads: \(game.pageLoads),
        w: innerWidth, h: innerHeight, state: window.__ftwDeviceState || null, errors: window.__ftwErrors || [],
        launches: Number(localStorage.getItem('ftw_test_launches')), hi: Number(localStorage.getItem('ftw_hi')),
        moved: \(OldScores.areMoved),
      })
      """
    game.web.evaluateJavaScript(script) { [weak self] value, _ in
      self?.accessibilityValue = value as? String
    }
  }
}
#endif
