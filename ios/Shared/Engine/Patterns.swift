import Foundation

// Bundled patterns + music theory, ported from src/constants/patterns.ts
// and src/music/theory.ts. Lanes: 0 Kick, 1 Snare, 2 Clap, 3 Hat C, 4 Hat O, 5 Perc.

struct DrumHit {
    let lane: Int
    let step: Int
    let vel: Float
    init(_ lane: Int, _ step: Int, _ vel: Float) {
        self.lane = lane
        self.step = step
        self.vel = vel
    }
}

struct DrumPreset {
    let name: String
    let hits: [DrumHit]
}

struct ChordPreset {
    let name: String
    /// Scale degree (0-based) per bar, -1 = rest.
    let degrees: [Int]
}

enum Patterns {
    static let drums: [DrumPreset] = [
        DrumPreset(name: "Four on the Floor", hits: [
            DrumHit(0, 0, 1.0), DrumHit(0, 4, 1.0), DrumHit(0, 8, 1.0), DrumHit(0, 12, 1.0),
            DrumHit(2, 4, 0.85), DrumHit(2, 12, 0.85),
            DrumHit(3, 0, 0.85), DrumHit(3, 2, 0.6), DrumHit(3, 4, 0.85), DrumHit(3, 6, 0.6),
            DrumHit(3, 8, 0.85), DrumHit(3, 10, 0.6), DrumHit(3, 12, 0.85), DrumHit(3, 14, 0.6)
        ]),
        DrumPreset(name: "Classic House", hits: [
            DrumHit(0, 0, 1.0), DrumHit(0, 4, 1.0), DrumHit(0, 8, 1.0), DrumHit(0, 12, 1.0),
            DrumHit(2, 4, 0.85), DrumHit(2, 12, 0.85),
            DrumHit(4, 2, 0.7), DrumHit(4, 6, 0.7), DrumHit(4, 10, 0.7), DrumHit(4, 14, 0.7),
            DrumHit(3, 0, 0.55), DrumHit(3, 4, 0.55), DrumHit(3, 8, 0.55), DrumHit(3, 12, 0.55)
        ]),
        DrumPreset(name: "Boom Bap", hits: [
            DrumHit(0, 0, 1.0), DrumHit(0, 7, 0.8), DrumHit(0, 10, 0.9),
            DrumHit(1, 4, 0.95), DrumHit(1, 12, 0.95),
            DrumHit(3, 0, 0.8), DrumHit(3, 2, 0.55), DrumHit(3, 4, 0.8), DrumHit(3, 6, 0.55),
            DrumHit(3, 8, 0.8), DrumHit(3, 10, 0.55), DrumHit(3, 12, 0.8), DrumHit(3, 14, 0.55)
        ]),
        DrumPreset(name: "Trap (half-time)", hits: [
            DrumHit(0, 0, 1.0), DrumHit(0, 6, 0.85), DrumHit(0, 11, 0.8),
            DrumHit(1, 8, 1.0),
            DrumHit(3, 0, 0.8), DrumHit(3, 1, 0.45), DrumHit(3, 2, 0.45), DrumHit(3, 3, 0.45),
            DrumHit(3, 4, 0.8), DrumHit(3, 5, 0.45), DrumHit(3, 6, 0.45), DrumHit(3, 7, 0.45),
            DrumHit(3, 8, 0.8), DrumHit(3, 9, 0.45), DrumHit(3, 10, 0.45), DrumHit(3, 11, 0.45),
            DrumHit(3, 12, 0.8), DrumHit(3, 13, 0.45), DrumHit(4, 14, 0.7), DrumHit(3, 15, 0.45)
        ]),
        DrumPreset(name: "Basic Rock", hits: [
            DrumHit(0, 0, 1.0), DrumHit(0, 8, 1.0),
            DrumHit(1, 4, 0.95), DrumHit(1, 12, 0.95),
            DrumHit(3, 0, 0.7), DrumHit(3, 2, 0.7), DrumHit(3, 4, 0.7), DrumHit(3, 6, 0.7),
            DrumHit(3, 8, 0.7), DrumHit(3, 10, 0.7), DrumHit(3, 12, 0.7), DrumHit(3, 14, 0.7)
        ]),
        DrumPreset(name: "Dembow", hits: [
            DrumHit(0, 0, 1.0), DrumHit(0, 4, 1.0), DrumHit(0, 8, 1.0), DrumHit(0, 12, 1.0),
            DrumHit(1, 3, 0.85), DrumHit(1, 7, 0.85), DrumHit(1, 11, 0.85), DrumHit(1, 15, 0.85),
            DrumHit(5, 2, 0.6), DrumHit(5, 6, 0.6), DrumHit(5, 10, 0.6), DrumHit(5, 14, 0.6)
        ])
    ]

    static let progressions: [ChordPreset] = [
        ChordPreset(name: "I – V – vi – IV", degrees: [0, 4, 5, 3]),
        ChordPreset(name: "vi – IV – I – V", degrees: [5, 3, 0, 4]),
        ChordPreset(name: "ii – V – I – I", degrees: [1, 4, 0, 0]),
        ChordPreset(name: "I – vi – IV – V", degrees: [0, 5, 3, 4]),
        ChordPreset(name: "i – VI – III – VII", degrees: [0, 5, 2, 6])
    ]
}

enum Theory {
    static let keyNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    static let majorNumerals = ["I", "ii", "iii", "IV", "V", "vi", "vii°"]
    static let minorNumerals = ["i", "ii°", "III", "iv", "v", "VI", "VII"]
    static let majorScale = [0, 2, 4, 5, 7, 9, 11]
    static let minorScale = [0, 2, 3, 5, 7, 8, 10]

    /// Diatonic triad on a scale degree, voiced around C3-C4.
    static func chordNotes(degree: Int, root: Int, minor: Bool) -> [Int] {
        guard degree >= 0 else { return [] }
        let scale = minor ? minorScale : majorScale
        let base = 48 + root
        return [0, 2, 4].map { off in
            let idx = degree + off
            return base + scale[idx % 7] + 12 * (idx / 7)
        }
    }

    static func numeral(degree: Int, minor: Bool) -> String {
        guard degree >= 0 && degree < 7 else { return "·" }
        return (minor ? minorNumerals : majorNumerals)[degree]
    }
}
