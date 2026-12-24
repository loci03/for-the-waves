import UIKit

/// Turns the game's vibration lengths, in milliseconds, into taps on the Taptic Engine.
@MainActor
final class Haptics {
  private let light = UIImpactFeedbackGenerator(style: .light)
  private let medium = UIImpactFeedbackGenerator(style: .medium)
  private let heavy = UIImpactFeedbackGenerator(style: .heavy)
  private let rigid = UIImpactFeedbackGenerator(style: .rigid)

  /// Wakes the Taptic Engine so the first hit of a run is not late.
  func prepare() {
    [light, medium, heavy, rigid].forEach { $0.prepare() }
  }

  /// The game sends 6 for a ring, up to 28 for a landing, 8 to 36 for the shark's heartbeat, and up to 120 for bites and
  /// wrecks. At the light setting it is a bit under half of that, so the strength has to follow the number all the way.
  func play(milliseconds: Double) {
    guard milliseconds.isFinite, milliseconds > 0 else { return }
    let strength = min(1, 0.12 + milliseconds / 68)
    switch milliseconds {
    case ..<15: hit(light, strength)
    case ..<40: hit(medium, strength)
    case ..<76: hit(heavy, strength)
    default: hit(rigid, 1)
    }
  }

  private func hit(_ generator: UIImpactFeedbackGenerator, _ strength: CGFloat) {
    generator.impactOccurred(intensity: strength)
    generator.prepare()
  }
}
