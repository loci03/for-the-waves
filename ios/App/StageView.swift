import UIKit

/// What the page needs to know about the screen it is on, in web view points.
struct DeviceState {
  struct Fold {
    var frame: CGRect
    var isVertical: Bool
    var isActive: Bool
  }

  var size: CGSize
  var safe: UIEdgeInsets
  var fold: Fold?
  var blocked: [CGRect] = []
  /// Degrees: 180 is flat. Nil when shut or when the phone has no hinge.
  var angle: CGFloat?

  /// Keys are sorted and numbers rounded, so two equal states always give equal text.
  var json: String {
    var object: [String: Any] = [
      "v": 1,
      "w": Self.number(size.width),
      "h": Self.number(size.height),
      "safe": [
        "t": Self.number(safe.top), "r": Self.number(safe.right),
        "b": Self.number(safe.bottom), "l": Self.number(safe.left),
      ],
      "fold": NSNull(),
      "blocked": blocked.map(Self.box),
      "angle": NSNull(),
    ]
    if let fold {
      var region: [String: Any] = Self.box(fold.frame)
      region["axis"] = fold.isVertical ? "v" : "h"
      region["active"] = fold.isActive
      object["fold"] = region
    }
    if let angle { object["angle"] = Double(angle.rounded()) }
    let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
    return data.map { String(decoding: $0, as: UTF8.self) } ?? "null"
  }

  private static func box(_ frame: CGRect) -> [String: Double] {
    ["x": number(frame.minX), "y": number(frame.minY), "w": number(frame.width), "h": number(frame.height)]
  }

  private static func number(_ value: CGFloat) -> Double {
    value.isFinite ? (Double(value) * 10).rounded() / 10 : 0
  }
}

/// The full-screen view behind the page. It fills the same rectangle as the web view, so its points are the page's points.
final class StageView: UIView {
  /// Called whenever something about the screen may have changed. Can be called many times in one frame.
  var onChange: (() -> Void)?

  private var hingeAngle: CGFloat?

  override class var requiresConstraintBasedLayout: Bool { true }

  init() {
    super.init(frame: .zero)
    if #available(iOS 27.1, *) {
      addInteraction(UIHingeInteraction { [weak self] _, update in
        self?.hingeMoved(update.hinge)
      })
    }
  }

  required init?(coder: NSCoder) {
    fatalError("StageView is only made in code")
  }

  var state: DeviceState {
    var state = DeviceState(size: bounds.size, safe: safeAreaInsets, angle: hingeAngle)
    if #available(iOS 27.1, *) {
      state.fold = reservedRegions(kind: .division, options: .includeInactive).compactMap { fold($0) }.first
      // Sorted, so the same regions in another order do not look like a change.
      state.blocked = reservedRegions(kind: .occlusion).map { $0.frame }.sorted { ($0.minX, $0.minY) < ($1.minX, $1.minY) }
    }
    return state
  }

  // UIKit notes which reserved regions are read in here and runs it again when they change.
  override func updateConstraints() {
    _ = state
    onChange?()
    super.updateConstraints()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    onChange?()
  }

  override func safeAreaInsetsDidChange() {
    super.safeAreaInsetsDidChange()
    onChange?()
  }

  @available(iOS 27.1, *)
  private func fold(_ region: UIView.ReservedRegion) -> DeviceState.Fold? {
    // A flat fold has no width of its own, so compare the sides instead of testing for an empty frame.
    let isVertical = region.frame.height > region.frame.width
    let middle = isVertical ? region.frame.midX / bounds.width : region.frame.midY / bounds.height
    // In Split View the fold runs along the edge of the window, where it divides nothing.
    guard middle > 0.1, middle < 0.9 else { return nil }
    return DeviceState.Fold(frame: region.frame, isVertical: isVertical, isActive: region.isActive)
  }

  @available(iOS 27.1, *)
  private func hingeMoved(_ hinge: UIHinge?) {
    // Some phones without a hinge report a shut one (seen on iOS 27.3), so only an open hinge counts.
    if let hinge, hinge.status == .partiallyOpen || hinge.status == .fullyOpen {
      hingeAngle = hinge.angle * 180 / .pi
    } else {
      hingeAngle = nil
    }
    onChange?()
  }
}
