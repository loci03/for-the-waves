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

  /// The game sends 8 for a soft landing, 22 for a hard one, about 30 to 60 for knocks, and 73 to 90 for bites and wrecks.
  func play(milliseconds: Double) {
    switch milliseconds {
    case ..<12: hit(light, 0.6)
    case ..<26: hit(light, 1)
    case ..<46: hit(medium, 0.9)
    case ..<76: hit(heavy, 1)
    default: hit(rigid, 1)
    }
  }

  private func hit(_ generator: UIImpactFeedbackGenerator, _ strength: CGFloat) {
    generator.impactOccurred(intensity: strength)
    generator.prepare()
  }
}
