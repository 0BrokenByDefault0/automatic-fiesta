import Foundation

/// Master "texture" chain, port of the web app's SP-404-style grime bus:
/// drive (tanh) -> crush (amplitude quantize) -> dust (lowpass) -> limiter.
/// All controls are 0...100 to match the GrooveBox knobs.
struct FXChain {
    var drive: Float = 30
    var crush: Float = 25
    var dust: Float = 40

    private var lpState: Float = 0
    private var lpCoeff: Float = 0
    private var sr: Float = 44100

    mutating func prepare(_ sampleRate: Float) {
        sr = sampleRate
        updateDust()
    }

    mutating func updateDust() {
        // 16 kHz down to 1.4 kHz, exponential taper (same curve as the web app)
        let fc = 16000 * pow(1400 / 16000, dust / 100)
        lpCoeff = exp(-2 * .pi * fc / sr)
    }

    mutating func process(_ input: Float) -> Float {
        var x = input
        // Drive: wet mix follows the knob, amount 0.3..0.8
        let dWet = drive / 100
        if dWet > 0.001 {
            let amount = 0.3 + 0.5 * dWet
            let driven = tanh(x * (1 + amount * 6)) * (1 - amount * 0.3)
            x = driven * dWet + x * (1 - dWet)
        }
        // Crush: 12 bits down to 4 bits
        let cWet = crush / 100
        if cWet > 0.001 {
            let bits = 12 - 8 * cWet
            let levels = pow(2, bits)
            let crushed = (x * levels).rounded() / levels
            x = crushed * cWet + x * (1 - cWet)
        }
        // Dust: one-pole lowpass
        lpState = x + lpCoeff * (lpState - x)
        x = lpState
        // Glue + limiter
        return tanh(x * 1.3) * 0.85
    }
}
