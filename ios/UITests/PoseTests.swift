import UIKit
import XCTest

/// Runs the real app, turns the phone every way the simulator can be turned, and keeps a picture of each.
/// `fps=4` keeps the game light enough for a cloud machine, which draws it without a graphics chip.
@MainActor
final class PoseTests: XCTestCase {
  func testPlayingInEveryPose() throws {
    try tour("play", query: "autoplay=1&seed=7&fps=4")
  }

  func testTitleInEveryPose() throws {
    try tour("title", query: "seed=7&fps=4")
  }

  func testLeavingPausesAndProgressIsKept() throws {
    let app = launch(query: "autoplay=1&seed=7&fps=4")
    let first = try waitUntilReady(app)
    XCTAssertNotNil(poll(app, seconds: 20) { $0.mode == "play" }, "The game never said that a run had started")

    leave(app)
    XCTAssertNotEqual(app.state, .runningForeground, "Neither the Home button nor another app sent the game away")
    app.activate()
    let paused = poll(app, seconds: 40) { $0.mode == "pause" }
    let last = report(app)?.raw ?? "nothing at all"
    XCTAssertNotNil(paused, "Leaving the app did not pause the run. The page last said: \(last)")

    // WebKit writes saved data to disk a moment later, so give it that moment before closing the app for good.
    idle(3)
    app.terminate()
    let second = try waitUntilReady(launch(query: "seed=7&fps=4"))
    XCTAssertGreaterThan(second.launches, first.launches, "What the page saved was lost when the app closed")
  }

  /// The simulated iPhone Duo does not always listen to the Home button, so another app is the second way out.
  private func leave(_ app: XCUIApplication) {
    XCUIDevice.shared.press(.home)
    if goesAway(app, seconds: 10) { return }
    XCUIApplication(bundleIdentifier: "com.apple.Preferences").activate()
    _ = goesAway(app, seconds: 30)
  }

  private func goesAway(_ app: XCUIApplication, seconds: Double) -> Bool {
    let end = Date(timeIntervalSinceNow: seconds)
    while app.state == .runningForeground, Date() < end { idle(0.5) }
    return app.state != .runningForeground
  }

  func testOldRecordsComeAlong() throws {
    let record = 87_654_321
    let before = launch(query: "seed=7&fps=4", more: ["-ftwOldScore", String(record)])
    XCTAssertLessThan(try waitUntilReady(before).hi, record)
    idle(3)
    before.terminate()

    // The app starts without the old records after three seconds, and the next launch then brings them over. A cloud
    // machine can be that slow, so a launch that did not wait for them gets its next one here too.
    var after: Status
    var tries = 0
    repeat {
      tries += 1
      let app = launch(query: "seed=7&fps=4")
      after = try waitUntilReady(app)
      idle(3)
      after = report(app) ?? after
      app.terminate()
    } while !after.moved && tries < 4
    XCTAssertEqual(after.hi, record, "The old app's best score was lost. After \(tries) launches: \(after.raw)")
    XCTAssertEqual(try waitUntilReady(launch(query: "seed=7&fps=4")).hi, record, "The best score was gone a launch later")
  }

  // MARK: The tour

  /// No fold here: a test cannot move the hinge of the simulated iPhone Duo. `XCUIDevice.hinge` calls it "unsupported on
  /// this device", and trying ends the test on the spot. The open layouts are checked in the browser (tools/e2e.mjs).
  private let turns: [(name: String, orientation: UIDeviceOrientation)] = [
    ("upright", .portrait), ("left", .landscapeLeft), ("upside-down", .portraitUpsideDown), ("right", .landscapeRight),
  ]

  private func tour(_ screen: String, query: String) throws {
    continueAfterFailure = true
    let app = launch(query: query)
    _ = try waitUntilReady(app)
    var seen = Set<String>()
    var table = ""

    for (index, pose) in turns.enumerated() {
      XCUIDevice.shared.orientation = pose.orientation
      guard let status = settled(app), let state = status.state else {
        XCTFail("\(pose.name): the game stopped answering")
        continue
      }
      XCTAssertEqual(status.errors, [], pose.name)
      XCTAssertEqual(status.loads, 1, "\(pose.name): the page was loaded again, which loses the run")
      XCTAssertEqual(state.w, status.w, accuracy: 1, "\(pose.name): the app and the page disagree about the width")
      XCTAssertEqual(state.h, status.h, accuracy: 1, "\(pose.name): the app and the page disagree about the height")

      let fold = state.fold.map { $0.active ? "folded" : "open" } ?? "single"
      seen.insert("\(fold) \(state.w > state.h ? "wide" : "tall")")
      table += "\(screen) \(pose.name): \(status.raw)\n"
      keepScreens("\(screen)-0\(index + 1)-\(pose.name)-\(Int(state.w))x\(Int(state.h))")
    }

    // A pose the simulator would not take is not a fault in the app, so it is reported instead of failing the test.
    let isDuo = ProcessInfo.processInfo.environment["SIMULATOR_DEVICE_NAME"]?.contains("Duo") == true
    let wanted = ["single tall", "single wide"] + (isDuo ? ["open tall", "open wide", "folded tall", "folded wide"] : [])
    for layout in wanted where !seen.contains(layout) {
      table += "MISSING \(screen): no picture of the \(layout) layout\n"
    }
    keep(XCTAttachment(string: table), "\(screen)-poses")
    XCUIDevice.shared.orientation = .portrait
  }

  private func keepScreens(_ name: String) {
    let screens = XCUIScreen.screens
    for (index, screen) in screens.enumerated() {
      keep(XCTAttachment(screenshot: screen.screenshot()), screens.count > 1 ? "\(name)-screen\(index + 1)" : name)
    }
  }

  private func keep(_ attachment: XCTAttachment, _ name: String) {
    attachment.name = name
    attachment.lifetime = .keepAlways
    add(attachment)
  }

  // MARK: The game's own report

  private struct Status: Decodable {
    struct Fold: Decodable, Equatable {
      var x, y, w, h: Double
      var axis: String
      var active: Bool
    }

    struct State: Decodable, Equatable {
      var w, h: Double
      var fold: Fold?
      var angle: Double?
    }

    var ready: Bool
    var mode: String
    var loads: Int
    var launches: Int
    var hi: Int
    var moved: Bool
    var w, h: Double
    var state: State?
    var errors: [String]
    var raw = ""

    private enum CodingKeys: String, CodingKey {
      case ready, mode, loads, launches, hi, moved, w, h, state, errors
    }
  }

  private func launch(query: String, more arguments: [String] = []) -> XCUIApplication {
    let app = XCUIApplication()
    app.launchArguments = ["-ftwQuery", query] + arguments
    app.launch()
    return app
  }

  private func waitUntilReady(_ app: XCUIApplication) throws -> Status {
    let status = poll(app, seconds: 90) { $0.ready }
    if status == nil {
      keepScreens("never-ready")
      let last = report(app)?.raw ?? "nothing at all"
      return try XCTUnwrap(status, "window.__ftwReady never became true. The page last said: \(last)")
    }
    return try XCTUnwrap(status)
  }

  private func report(_ app: XCUIApplication) -> Status? {
    let probe = app.descendants(matching: .any).matching(identifier: "ftw.status").firstMatch
    guard probe.exists, let text = probe.value as? String, let data = text.data(using: .utf8) else { return nil }
    var status = try? JSONDecoder().decode(Status.self, from: data)
    status?.raw = text
    return status
  }

  private func poll(_ app: XCUIApplication, seconds: Double, until isTrue: (Status) -> Bool) -> Status? {
    let end = Date(timeIntervalSinceNow: seconds)
    repeat {
      if let status = report(app), isTrue(status) { return status }
      idle(0.5)
    } while Date() < end
    return nil
  }

  /// Waits until the page has reported the same size and fold for a second and a half.
  private func settled(_ app: XCUIApplication) -> Status? {
    let end = Date(timeIntervalSinceNow: 20)
    idle(1.5)
    var last = report(app)
    var same = 0
    while same < 3, Date() < end {
      idle(0.5)
      let next = report(app)
      same = next != nil && next?.state == last?.state && next?.w == last?.w && next?.h == last?.h ? same + 1 : 0
      last = next
    }
    return last
  }

  private func idle(_ seconds: Double) {
    RunLoop.current.run(until: Date(timeIntervalSinceNow: seconds))
  }
}
