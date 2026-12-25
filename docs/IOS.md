# The iPhone app

`ios/` is a small native shell around the game. It shows the built `index.html` in a full-screen web view and tells the
page things a browser cannot know: where the fold and the cameras are, and when to pause. All of the game itself is in
the web page.

| File | Job |
|---|---|
| `ios/App/AppDelegate.swift` | Start-up, sound rules, and leaving and returning to the app |
| `ios/App/GameViewController.swift` | The web view, screen settings, and messages to and from the page |
| `ios/App/StageView.swift` | Reads size, safe area, fold, cameras and hinge |
| `ios/App/GameFiles.swift` | Serves the game to the web view from inside the app |
| `ios/App/Haptics.swift` | Vibration lengths to Taptic Engine hits |
| `ios/App/StatusProbe.swift` | Debug builds only: lets the tests read the page's state |
| `ios/UITests/PoseTests.swift` | Runs the app in every pose and keeps screenshots |
| `ios/ci/` | Helper scripts for the cloud checks |

It runs on iOS 17 and later, on iPhone and iPad. Building needs Xcode 27.1 or later, because the app has to be built with
the iOS 27.1 SDK to fill the iPhone Duo's screens. The project takes `index.html` and `icons/` straight from the
repository root, so run `npm run build` before building the app.

## Saved scores

The page is loaded from `ftw://game/index.html`, an address the app answers itself. WebKit files `localStorage` under the
page's address. A `file://` address contains the app's folder, and iOS moves that folder on every update. `ftw://game`
never changes, so scores and settings survive launches and updates. Changing the scheme or the host would lose them.

The older test app (same bundle id, 17 December and before) used a `file://` page. On the first launch `OldScores.swift` opens
an empty page at that old address, reads its best score, best time, sound, guide, hand and vibration settings, and hands them
to the game. A record is only ever raised and a setting only filled in where there is none.

Browsers do not count `ftw://` as a secure address, so service workers, `crypto.subtle` and AudioWorklet are not available
to the page inside the app.

## Bridge

### Page to app

- `webkit.messageHandlers.haptic.postMessage(ms)`: one hit, by strength.

  | ms | Hit |
  |---|---|
  | under 15 | light |
  | 15 to 39 | medium |
  | 40 to 75 | heavy |
  | 76 and up | rigid, full strength |

  Up to 75 the strength is 0.12 + ms / 68, at most 1, as in the older app. The page already takes the player's off, light or full
  into account.

- `webkit.messageHandlers.game.postMessage({ type: 'mode', mode })` with `'title'`, `'play'`, `'pause'` or `'over'`. In
  `'play'` only, the screen stays awake and the first swipe from a screen edge goes to the game instead of to iOS. iOS
  allows that only while the home indicator is showing, so the indicator is hidden in the other modes and dimmed in `'play'`.
- `window.__ftwReady = true` once the game is running. The app does not use it, but the tests wait for it.

### App to page

- `window.__ftwNative = { v: 1 }` is set before any of the page's own scripts run.
- `window.__ftwDeviceState` is set at the same moment, then replaced on every change. If `window.__ftwDevice` is a
  function, it is called with the same object, at most once per display frame. It is also called once when the page has
  finished loading.

  ```
  { v: 1, w, h, safe: { t, r, b, l },
    fold: null | { x, y, w, h, axis: 'v' | 'h', active },
    blocked: [{ x, y, w, h }],
    angle: null | number }
  ```

  Everything is in points, measured in the web view, so one point is one CSS pixel.
  - `fold.axis` is the direction the fold runs: `'v'` from top to bottom (book), `'h'` from side to side (laptop).
  - `fold.active` is true while the phone is half folded. When it is flat, `fold` is still there with `active: false`,
    and its thickness **can be 0**. Its position is always right.
  - `fold` is null when the phone is shut, has no hinge, or shows the game in Split View, where the fold is the edge of the
    window.
  - `fold` and `blocked` already include the margin that Apple asks for around them.
  - `blocked` lists the cameras and window controls that cover the page now. The inner camera is only there while in use.
  - `angle` is in **degrees**. 180 is flat. It is null when the phone is shut or has no hinge. Use it for effects, never
    for layout: Apple gives no promise about how often it arrives.
  - `fold`, `blocked` and `angle` need iOS 27.1. On older versions they are null, `[]` and null.
- `window.__ftwPause()` is called, if it exists, when the app stops being active: leaving the app, Control Center, Siri, a
  call.

The page must keep `viewport-fit=cover` and `user-scalable=no` in its viewport tag.

## Behaviour worth knowing

- Sound uses the `ambient` category: the ring switch silences the game, and the player's own music keeps playing.
- If iOS throws the page away to free memory, the app loads it again. The run is lost, saved scores are not.
- `CADisableMinimumFrameDurationOnPhone` is set, but WebKit itself still holds web views to 60 frames a second and has no
  public switch for it ([WebKit bug 294338](https://bugs.webkit.org/show_bug.cgi?id=294338)).
- The privacy manifest declares no tracking, no collected data, and one restricted API: UserDefaults, for the app's own
  data only (reason CA92.1), which `OldScores.swift` reads.

## Cloud checks

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main` and `claude/**`.

1. **Web game**: types, tests, build, and that the committed `index.html` and `sw.js` match the source.
2. **iPhone app**: builds the app, its tests and the App Store version, without signing.
3. **Every turn on the iPhone Duo** and **Every turn on an ordinary iPhone**: each on a machine of its own, runs that app
   through `PoseTests`. The `screenshots-…` artifacts hold the pictures. The run's summary page lists the size, fold and
   safe area seen in each pose.

A test cannot fold the simulated Duo: `XCUIDevice.hinge` calls it "unsupported on this device", and trying ends the test.
So the cloud only sees the phone shut, turned every way. The layouts it never saw show as `MISSING` lines. The open and
half-open ones are checked in the browser (`npm run e2e`) and, before a release, by folding a simulator or a phone by hand.

To open the game in a set state in a debug build or a simulator: `-ftwQuery "autoplay=1&seed=7"`. The cloud checks add
`fps=4` to stay light: those machines draw without a graphics chip.

## TestFlight

This needs the owner's Mac and Apple account. The cloud never signs or uploads anything.

The owner's Mac mini uploads by itself. Its upload tool has an entry `forthewaves-rebuild` that looks every ten minutes at the
local `main` of its own clone, and builds, signs and uploads when that branch has moved. It never fetches, so a new build
starts with a fast-forward of that `main`. It sets the build number itself, from the date and hour.

By hand:

1. `npm ci && npm run build`
2. Open `ios/ForTheWaves.xcodeproj`. In the project's build settings, raise Current Project Version. Each upload needs a new
   number.
3. Choose **Any iOS Device** as the destination, then **Product > Archive**.
4. In the Organizer: **Distribute App > App Store Connect > Upload**. The team (8SV935F747) and automatic signing are set.

To play it on a phone without TestFlight, connect the phone, choose it as the destination and press Run.

## Only a real phone can settle these

- How the vibrations feel, the ring switch, and sound after a call
- Frame rate and heat, above all on an iPhone 12
- Folding by hand: how smoothly the angle arrives and when the phone changes screens
- Tent, where the phone also uses gravity to choose the screen
- Split View, which nothing can set up from a test
- The inner camera while it is in use
