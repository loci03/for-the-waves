import UIKit
import WebKit

/// The whole app: the game's page, full screen, told about the device it is on.
final class GameViewController: UIViewController {
  enum Mode: String {
    case title, play, pause, over
  }

  let web: WKWebView
  private(set) var pageLoads = 0

  private let scripts = WKUserContentController()
  private let stage = StageView()
  private let haptics = Haptics()
  private var ticker: CADisplayLink?
  private var quietFrames = 0
  private var lastSent: String?
  private var pageIsLost = false
  private var oldScores: OldScores?
  private var oldScoresScript: String?

  private(set) var mode = Mode.title {
    didSet {
      guard mode != oldValue else { return }
      UIApplication.shared.isIdleTimerDisabled = mode == .play
      if mode == .play { haptics.prepare() }
      setNeedsUpdateOfHomeIndicatorAutoHidden()
      setNeedsUpdateOfScreenEdgesDeferringSystemGestures()
    }
  }

  init() {
    let config = WKWebViewConfiguration()
    config.userContentController = scripts
    config.setURLSchemeHandler(GameFiles(), forURLScheme: GameFiles.scheme)
    config.allowsInlineMediaPlayback = true
    config.allowsPictureInPictureMediaPlayback = false
    config.mediaTypesRequiringUserActionForPlayback = []
    config.dataDetectorTypes = []
    config.preferences.isTextInteractionEnabled = false
    web = WKWebView(frame: .zero, configuration: config)
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) {
    fatalError("GameViewController is only made in code")
  }

  override func loadView() {
    web.navigationDelegate = self
    web.allowsLinkPreview = false
    web.isOpaque = false
    web.backgroundColor = .deepWater
    web.underPageBackgroundColor = .deepWater
    web.scrollView.backgroundColor = .deepWater
    web.scrollView.isScrollEnabled = false
    web.scrollView.bounces = false
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.translatesAutoresizingMaskIntoConstraints = false

    let messages = Messages(game: self)
    scripts.add(messages, name: "haptic")
    scripts.add(messages, name: "game")

    stage.backgroundColor = .deepWater
    stage.addSubview(web)
    NSLayoutConstraint.activate([
      web.topAnchor.constraint(equalTo: stage.topAnchor), web.bottomAnchor.constraint(equalTo: stage.bottomAnchor),
      web.leftAnchor.constraint(equalTo: stage.leftAnchor), web.rightAnchor.constraint(equalTo: stage.rightAnchor),
    ])
    stage.onChange = { [weak self] in self?.watchDevice() }
    #if DEBUG
    web.isInspectable = true
    stage.addSubview(StatusProbe(game: self))
    #endif
    view = stage
  }

  // The first moment the real size and safe area are known, and the page is given both before it draws anything.
  override func viewIsAppearing(_ animated: Bool) {
    super.viewIsAppearing(animated)
    guard pageLoads == 0, oldScores == nil else { return }
    view.layoutIfNeeded()
    #if DEBUG
    // Any launch before this one has moved the records already, and then nothing would look at the old ones again.
    if OldScores.recordToLeave != nil {
      OldScores.areMoved = false
      OldScores.lateScript = nil
    }
    #endif
    if OldScores.areMoved {
      loadGame()
    } else if let late = OldScores.lateScript {
      oldScoresScript = late
      loadGame()
    } else {
      oldScores = OldScores()
      oldScores?.read { [weak self] script in
        self?.oldScoresScript = script
        self?.loadGame()
        if script != nil { self?.oldScores = nil }
      }
    }
  }

  override var prefersStatusBarHidden: Bool { true }
  override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .all }

  // Hiding the home indicator turns deferring off, so a stray swipe would end the run. Mid-run, deferring matters more.
  override var prefersHomeIndicatorAutoHidden: Bool { mode != .play }
  override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { mode == .play ? .all : [] }

  // MARK: Page

  private func loadGame() {
    pageLoads += 1
    pageIsLost = false
    lastSent = nil
    mode = .title
    scripts.removeAllUserScripts()
    scripts.addUserScript(WKUserScript(source: startScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web.load(URLRequest(url: GameFiles.page))
  }

  private var startScript: String {
    var script = """
      window.__ftwNative = { v: 1 };
      window.__ftwDeviceState = \(stage.state.json);
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      document.documentElement.style.webkitTouchCallout = 'none';
      document.documentElement.style.webkitUserSelect = 'none';
      """
    script += oldScoresScript ?? ""
    #if DEBUG
    script += StatusProbe.startScript
    #endif
    return script
  }

  func pauseGame() {
    run("if (typeof window.__ftwPause === 'function') window.__ftwPause();")
  }

  func reloadIfLost() {
    if pageIsLost { loadGame() }
  }

  private func run(_ script: String) {
    web.evaluateJavaScript(script, completionHandler: nil)
  }

  private static let privacyPolicy = URL(string: "https://wasabiari.com/for-the-waves/privacy/")!

  /// What the page has to say.
  fileprivate func received(_ name: String, _ body: Any) {
    if name == "haptic", let milliseconds = body as? Double {
      haptics.play(milliseconds: milliseconds)
    } else if let message = body as? [String: Any], message["type"] as? String == "privacy" {
      UIApplication.shared.open(Self.privacyPolicy)
    } else if let message = body as? [String: Any], message["type"] as? String == "mode",
              let next = (message["mode"] as? String).flatMap(Mode.init(rawValue:)) {
      mode = next
    }
  }

  // MARK: Device

  /// Looks at the device once per display frame until it has been still for a while, and tells the page what changed.
  /// The extra frames matter: the fold can go on reporting its old state shortly after the hinge has settled.
  private func watchDevice() {
    quietFrames = 0
    guard ticker == nil else { return }
    let link = CADisplayLink(target: self, selector: #selector(checkDevice))
    link.add(to: .main, forMode: .common)
    ticker = link
  }

  @objc private func checkDevice() {
    let json = stage.state.json
    if json == lastSent {
      quietFrames += 1
    } else {
      quietFrames = 0
      lastSent = json
      run("""
        window.__ftwDeviceState = \(json);
        if (typeof window.__ftwDevice === 'function') window.__ftwDevice(window.__ftwDeviceState);
        """)
    }
    if quietFrames > 60 {
      ticker?.invalidate()
      ticker = nil
    }
  }
}

extension GameViewController: WKNavigationDelegate {
  func webView(
    _ webView: WKWebView,
    decidePolicyFor navigationAction: WKNavigationAction,
    decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void
  ) {
    decisionHandler(navigationAction.request.url?.scheme == GameFiles.scheme ? .allow : .cancel)
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    webView.scrollView.pinchGestureRecognizer?.isEnabled = false
    webView.becomeFirstResponder() // so a keyboard's keys reach the game without a tap first
    if oldScoresScript != nil {
      OldScores.areMoved = true
      OldScores.lateScript = nil
    }
    lastSent = nil // anything sent while the page was still loading may have gone to the old one
    watchDevice()
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    mode = .title
    // iOS takes the page's memory back mostly while the app is away. Loading it again there would only repeat that.
    if UIApplication.shared.applicationState == .background {
      pageIsLost = true
    } else {
      loadGame()
    }
  }
}

/// WebKit holds on to message handlers for good, so it gets this instead of the view controller.
private final class Messages: NSObject, WKScriptMessageHandler {
  private weak var game: GameViewController?

  init(game: GameViewController) {
    self.game = game
  }

  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    game?.received(message.name, message.body)
  }
}
