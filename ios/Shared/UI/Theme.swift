import SwiftUI

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255)
    }
}

/// "Third Eye" theme: cosmic void + acid neon wireframes + pyramid gold.
enum ThirdEye {
    static let void_ = Color(hex: 0x0A0714)       // deep space
    static let panel = Color(hex: 0x151029)       // raised surfaces
    static let panelEdge = Color(hex: 0x2C2352)   // wireframe strokes
    static let magenta = Color(hex: 0xFF2FB3)     // hot pink walls
    static let acid = Color(hex: 0xB7FF2E)        // wireframe figure green
    static let cyan = Color(hex: 0x57F7FF)        // starlight
    static let violet = Color(hex: 0x8B7BFF)      // wireframe head
    static let gold = Color(hex: 0xF5C242)        // pyramid / playhead beam
    static let ember = Color(hex: 0xFF5A2E)       // comet tails
    static let textDim = Color(hex: 0x9A8FC7)

    /// Kick, Snare, Clap, Hat C, Hat O, Perc
    static let lanes: [Color] = [magenta, gold, ember, acid, cyan, violet]
}
