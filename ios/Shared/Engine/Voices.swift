import Foundation

// Real-time-safe DSP building blocks. Everything here is a value type with no
// allocations in the render path — mirrors src/audio/instruments.ts voicings.

/// Xorshift white noise, allocation-free.
struct NoiseGen {
    private var state: UInt32 = 0x9E37_79B9
    mutating func next() -> Float {
        state ^= state << 13
        state ^= state >> 17
        state ^= state << 5
        return Float(Int32(bitPattern: state)) / Float(Int32.max)
    }
}

/// One-multiply exponential decay envelope.
struct DecayEnv {
    private(set) var level: Float = 0
    private var coeff: Float = 0.999
    mutating func setTau(_ seconds: Float, sampleRate: Float) {
        coeff = exp(-1.0 / max(0.0005, seconds * sampleRate))
    }
    mutating func trigger(_ v: Float) { level = v }
    mutating func next() -> Float { level *= coeff; return level }
    mutating func choke() { level *= 0.1 }
}

/// RBJ biquad, transposed direct form II.
struct Biquad {
    private var b0: Float = 1, b1: Float = 0, b2: Float = 0, a1: Float = 0, a2: Float = 0
    private var z1: Float = 0, z2: Float = 0

    mutating func setLowpass(_ fc: Float, q: Float, sampleRate: Float) {
        let w = 2 * Float.pi * min(fc, sampleRate * 0.45) / sampleRate
        let alpha = sin(w) / (2 * q), cw = cos(w)
        let a0 = 1 + alpha
        b0 = ((1 - cw) / 2) / a0; b1 = (1 - cw) / a0; b2 = b0
        a1 = (-2 * cw) / a0; a2 = (1 - alpha) / a0
    }

    mutating func setBandpass(_ fc: Float, q: Float, sampleRate: Float) {
        let w = 2 * Float.pi * min(fc, sampleRate * 0.45) / sampleRate
        let alpha = sin(w) / (2 * q), cw = cos(w)
        let a0 = 1 + alpha
        b0 = alpha / a0; b1 = 0; b2 = -alpha / a0
        a1 = (-2 * cw) / a0; a2 = (1 - alpha) / a0
    }

    mutating func process(_ x: Float) -> Float {
        let y = b0 * x + z1
        z1 = b1 * x - a1 * y + z2
        z2 = b2 * x - a2 * y
        return y
    }
}

/// Deep saggy kick: sine with fast pitch drop (MembraneSynth port).
struct KickVoice {
    private var phase: Float = 0
    private var amp = DecayEnv(), pitch = DecayEnv()
    private var sr: Float = 44100
    mutating func prepare(_ sampleRate: Float) {
        sr = sampleRate
        amp.setTau(0.16, sampleRate: sr)
        pitch.setTau(0.045, sampleRate: sr)
    }
    mutating func trigger(_ vel: Float) {
        amp.trigger(vel)
        pitch.trigger(1)
        phase = 0
    }
    mutating func render() -> Float {
        let f = 46 + 280 * pitch.next()
        phase += 2 * .pi * f / sr
        if phase > 2 * .pi { phase -= 2 * .pi }
        return sin(phase) * amp.next()
    }
}

/// Dark snare: lowpassed noise burst + short 110 Hz body.
struct SnareVoice {
    private var noise = NoiseGen()
    private var filter = Biquad()
    private var noiseEnv = DecayEnv(), toneEnv = DecayEnv()
    private var phase: Float = 0
    private var sr: Float = 44100
    mutating func prepare(_ sampleRate: Float) {
        sr = sampleRate
        filter.setLowpass(4200, q: 0.7, sampleRate: sr)
        noiseEnv.setTau(0.06, sampleRate: sr)
        toneEnv.setTau(0.03, sampleRate: sr)
    }
    mutating func trigger(_ vel: Float) {
        noiseEnv.trigger(vel)
        toneEnv.trigger(vel * 0.6)
        phase = 0
    }
    mutating func render() -> Float {
        let n = filter.process(noise.next()) * noiseEnv.next()
        phase += 2 * .pi * 110 / sr
        if phase > 2 * .pi { phase -= 2 * .pi }
        return n * 0.5 + sin(phase) * toneEnv.next() * 0.4
    }
}

/// Clap: bandpassed pink-ish noise, slower decay.
struct ClapVoice {
    private var noise = NoiseGen()
    private var filter = Biquad()
    private var env = DecayEnv()
    private var pink: Float = 0
    mutating func prepare(_ sampleRate: Float) {
        filter.setBandpass(1100, q: 1.4, sampleRate: sampleRate)
        env.setTau(0.09, sampleRate: sampleRate)
    }
    mutating func trigger(_ vel: Float) { env.trigger(vel) }
    mutating func render() -> Float {
        pink = pink * 0.9 + noise.next() * 0.35 // cheap pinking
        return filter.process(pink + noise.next() * 0.4) * env.next() * 0.55
    }
}

/// Hats: bandpassed noise at 6.5 kHz; closed chokes open (handled by engine).
struct HatVoice {
    private var noise = NoiseGen()
    private var filter = Biquad()
    private var env = DecayEnv()
    mutating func prepare(_ sampleRate: Float, tau: Float) {
        filter.setBandpass(6500, q: 1.0, sampleRate: sampleRate)
        env.setTau(tau, sampleRate: sampleRate)
    }
    mutating func trigger(_ vel: Float) { env.trigger(vel) }
    mutating func choke() { env.choke() }
    mutating func render() -> Float {
        filter.process(noise.next()) * env.next() * 0.32
    }
}

/// Perc: short pitched blip around D3.
struct PercVoice {
    private var phase: Float = 0
    private var amp = DecayEnv(), pitch = DecayEnv()
    private var sr: Float = 44100
    mutating func prepare(_ sampleRate: Float) {
        sr = sampleRate
        amp.setTau(0.05, sampleRate: sr)
        pitch.setTau(0.02, sampleRate: sr)
    }
    mutating func trigger(_ vel: Float) {
        amp.trigger(vel)
        pitch.trigger(1)
        phase = 0
    }
    mutating func render() -> Float {
        let f = 146.8 + 200 * pitch.next()
        phase += 2 * .pi * f / sr
        if phase > 2 * .pi { phase -= 2 * .pi }
        return sin(phase) * amp.next() * 0.5
    }
}

/// One voice of the chord synth: soft triangle + gentle 3rd harmonic, ADSR.
struct SynthVoice {
    enum Stage { case idle, attack, decay, sustain, release }
    private(set) var note: Int = -1
    private var stage: Stage = .idle
    private var level: Float = 0
    private var phase: Float = 0
    private var freq: Float = 440
    private var vel: Float = 0
    private var gateSamples: Int = 0 // auto-release for sequenced chords; -1 = held by MIDI
    private var sr: Float = 44100

    var active: Bool { stage != .idle }
    var amplitude: Float { level }

    mutating func prepare(_ sampleRate: Float) { sr = sampleRate }

    mutating func noteOn(_ midiNote: Int, vel v: Float, durationSamples: Int) {
        note = midiNote
        freq = 440 * pow(2, (Float(midiNote) - 69) / 12)
        vel = min(1, v)
        gateSamples = durationSamples
        stage = .attack
    }

    mutating func noteOff() { if stage != .idle { stage = .release } }

    mutating func render() -> Float {
        guard stage != .idle else { return 0 }
        // ADSR: a 0.02, d 0.3 to s 0.4, r 0.6 (matches the web PolySynth patch)
        switch stage {
        case .attack:
            level += 1 / (0.02 * sr)
            if level >= 1 { level = 1; stage = .decay }
        case .decay:
            level += (0.4 - level) / (0.3 * sr) * 5
            if level <= 0.405 { stage = .sustain }
        case .sustain:
            break
        case .release:
            level -= level / (0.6 * sr) * 5
            if level < 0.001 { level = 0; stage = .idle; note = -1; return 0 }
        case .idle:
            return 0
        }
        if gateSamples > 0 {
            gateSamples -= 1
            if gateSamples == 0 { stage = .release }
        }
        phase += freq / sr
        if phase >= 1 { phase -= 1 }
        let tri = 2 * abs(2 * (phase - floor(phase + 0.5))) - 1
        let third = sin(phase * 3 * 2 * .pi) * 0.12
        return (tri * 0.7 + third) * level * vel
    }
}
