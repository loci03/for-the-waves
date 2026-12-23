import AVFoundation
import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    // The ring switch silences the game, and the player's own music keeps playing under it.
    try? AVAudioSession.sharedInstance().setCategory(.ambient)
    return true
  }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  private var game: GameViewController? { window?.rootViewController as? GameViewController }

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
    guard let windowScene = scene as? UIWindowScene else { return }
    let window = UIWindow(windowScene: windowScene)
    window.backgroundColor = .deepWater
    window.rootViewController = GameViewController()
    window.makeKeyAndVisible()
    self.window = window
  }

  // Also covers Control Center, Siri and call banners, which the page itself never hears about.
  func sceneWillResignActive(_ scene: UIScene) {
    game?.pauseGame()
  }

  func sceneWillEnterForeground(_ scene: UIScene) {
    game?.reloadIfLost()
  }
}

extension UIColor {
  /// #040B1A, the same as the launch screen, the page and the icon's edge, so nothing ever flashes white.
  static let deepWater = UIColor(red: 4 / 255, green: 11 / 255, blue: 26 / 255, alpha: 1)
}
