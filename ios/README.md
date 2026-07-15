# GrooveBox: Third Eye — iOS AUv3

Native iPhone port of the GrooveBox web app as an **AUv3 instrument** (works in
AUM, Loopy Pro, GarageBand, Cubasis, Logic for iPad…) plus a standalone app.
Same brain as the web version: 16-step × 6-lane drum sequencer, 4-bar diatonic
chord track, and the SP-404-style **Drive → Crush → Dust** grime bus — rewritten
as allocation-free Swift DSP running in the AU render block.

The look is "Third Eye": cosmic void, neon wireframe pyramid + all-seeing eye,
acid-green/magenta/gold lanes.

## Build & install (needs a Mac with Xcode 15+)

1. `open ios/GrooveBox.xcodeproj`
2. Select the **GrooveBox** scheme, pick your iPhone, and set your team under
   *Signing & Capabilities* (both targets, automatic signing).
3. Run once on the device — installing the app registers the AUv3 with iOS.
4. Open your host (AUM, GarageBand…) and add **Fmth: GrooveBox Third Eye**
   under Audio Unit Extensions → Instruments.

If the plugin doesn't appear immediately, launch the standalone app once more
and/or restart the host — iOS refreshes its AU registry lazily.

## What's inside

| Piece | Purpose |
| --- | --- |
| `Shared/Engine/` | Pure-Swift DSP: voices (kick/snare/clap/hats/perc + 8-voice chord synth), FX chain, sequencer, bundled patterns & music theory |
| `Shared/AU/GrooveBoxAudioUnit.swift` | `AUAudioUnit` subclass: render block, parameter tree (Tempo/Swing/Drive/Crush/Dust/Play), GM drum MIDI in, host tempo + transport sync, session state save/restore |
| `Shared/UI/` | SwiftUI interface shared by app and plugin |
| `App/` | Standalone app (same engine through `AVAudioSourceNode`) |
| `AUv3/` | Extension entry: `AUAudioUnitFactory` + hosted SwiftUI |

## Playing it

- **Grid**: tap a cell to cycle off → on → accent (white tick); drag to paint.
- **Play**: the gold pyramid — its eye opens while running. In a host, starting
  the host transport also runs the sequencer, synced to host tempo.
- **Chords**: one roman-numeral slot per bar, diatonic to the chosen key
  (MAJ/MIN toggle). Progression chips fill all four bars.
- **MIDI in**: GM drums (36 kick, 38/40 snare, 39 clap, 42/44 closed hat,
  46 open hat, perc on 37/43/45/47/50); other notes play the chord synth.
- **Knobs**: Swing plus the grime bus — Drive (tanh saturation), Crush
  (12→4-bit), Dust (darkening lowpass). All automatable from the host.

`project.yml` is an XcodeGen spec kept as a fallback — regenerate the project
with `xcodegen` if the `.xcodeproj` ever gets mangled.
