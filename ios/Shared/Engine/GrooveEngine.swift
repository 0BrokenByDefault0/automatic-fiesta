import Foundation

/// The whole GrooveBox instrument: 16-step × 6-lane drum sequencer, a 4-bar
/// chord track, and the master grime chain. One instance is shared between the
/// render thread (render(left:right:frameCount:)) and the UI thread (everything
/// else). Shared state is plain Floats/Ints written whole — benign for this use.
public final class GrooveEngine {
    public static let laneCount = 6
    public static let stepCount = 16
    public static let barCount = 4
    public static let laneNames = ["KICK", "SNARE", "CLAP", "HAT C", "HAT O", "PERC"]

    // MARK: - Shared state (UI writes, render reads)

    /// Velocity per cell, 0 = off. Index = lane * stepCount + step.
    public var steps = [Float](repeating: 0, count: laneCount * stepCount)
    /// Scale degree per bar, -1 = rest.
    public var chordDegrees = [Int](repeating: -1, count: barCount)
    public var keyRoot: Int = 0
    public var minorKey: Bool = false

    public var bpm: Float = 90
    public var swing: Float = 22   // 0...60 %
    /// UI/parameter play request; in the AU, `playing` is recomputed per buffer
    /// as `playRequested || host transport moving`.
    public var playRequested: Bool = false
    public var playing: Bool = false
    /// Host tempo pushed from the AU render block; overrides bpm when > 0.
    public var hostTempo: Float = 0

    public var fx = FXChain()

    /// For the UI playhead. -1 when stopped.
    public private(set) var currentStep: Int = -1
    public private(set) var currentBar: Int = 0

    // MARK: - Voices

    private var kick = KickVoice()
    private var snare = SnareVoice()
    private var clap = ClapVoice()
    private var hatClosed = HatVoice()
    private var hatOpen = HatVoice()
    private var perc = PercVoice()
    private var synthVoices = [SynthVoice](repeating: SynthVoice(), count: 8)

    private var sampleRate: Float = 44100
    private var samplesToNextStep: Double = 0
    private var wasPlaying = false

    public init() {}

    public func prepare(sampleRate sr: Double) {
        sampleRate = Float(sr)
        kick.prepare(sampleRate)
        snare.prepare(sampleRate)
        clap.prepare(sampleRate)
        hatClosed.prepare(sampleRate, tau: 0.014)
        hatOpen.prepare(sampleRate, tau: 0.12)
        perc.prepare(sampleRate)
        for i in synthVoices.indices { synthVoices[i].prepare(sampleRate) }
        fx.prepare(sampleRate)
    }

    // MARK: - Triggers (render thread, or UI thread for audition)

    public func triggerLane(_ lane: Int, vel: Float) {
        let v = min(1.2, vel)
        switch lane {
        case 0: kick.trigger(v)
        case 1: snare.trigger(v)
        case 2: clap.trigger(v)
        case 3: hatOpen.choke(); hatClosed.trigger(v)
        case 4: hatOpen.trigger(v)
        case 5: perc.trigger(v)
        default: break
        }
    }

    public func noteOn(_ note: Int, vel: Float, durationSamples: Int = -1) {
        // Steal the quietest idle-most voice
        var target = 0
        var lowest = Float.greatestFiniteMagnitude
        for i in synthVoices.indices {
            if !synthVoices[i].active { target = i; lowest = -1; break }
            if synthVoices[i].amplitude < lowest { lowest = synthVoices[i].amplitude; target = i }
        }
        synthVoices[target].noteOn(note, vel: vel, durationSamples: durationSamples)
    }

    public func noteOff(_ note: Int) {
        for i in synthVoices.indices where synthVoices[i].note == note {
            synthVoices[i].noteOff()
        }
    }

    /// GM-style drum mapping so any host MIDI clip plays the kit.
    public func midiNoteOn(_ note: Int, velocity: Int) {
        let v = Float(velocity) / 127
        switch note {
        case 35, 36: triggerLane(0, vel: v)
        case 38, 40: triggerLane(1, vel: v)
        case 39: triggerLane(2, vel: v)
        case 42, 44: triggerLane(3, vel: v)
        case 46: triggerLane(4, vel: v)
        case 37, 43, 45, 47, 50: triggerLane(5, vel: v)
        default: noteOn(note, vel: v)
        }
    }

    public func midiNoteOff(_ note: Int) {
        switch note {
        case 35...47, 50: break // one-shot drums, nothing to release
        default: noteOff(note)
        }
    }

    // MARK: - Presets

    public func loadDrumPreset(_ p: DrumPreset) {
        for i in 0..<(Self.laneCount * Self.stepCount) { steps[i] = 0 }
        for h in p.hits { steps[h.lane * Self.stepCount + h.step] = h.vel }
    }

    public func clearDrums() {
        for i in 0..<(Self.laneCount * Self.stepCount) { steps[i] = 0 }
    }

    // MARK: - Render (audio thread)

    public func render(left: UnsafeMutablePointer<Float>, right: UnsafeMutablePointer<Float>, frameCount: Int) {
        let effectiveBpm = hostTempo > 0 ? hostTempo : bpm
        let baseStepDur = Double(sampleRate) * 60.0 / Double(max(40, min(220, effectiveBpm))) / 4.0
        let swingAmt = Double(swing) / 100.0 * 0.5

        if playing && !wasPlaying {
            currentStep = -1
            currentBar = Self.barCount - 1 // wraps to 0 on the first downbeat
            samplesToNextStep = 0
        }
        if !playing && wasPlaying {
            currentStep = -1
            for i in synthVoices.indices { synthVoices[i].noteOff() }
        }
        wasPlaying = playing

        for frame in 0..<frameCount {
            if playing {
                samplesToNextStep -= 1
                if samplesToNextStep <= 0 {
                    currentStep = (currentStep + 1) % Self.stepCount
                    if currentStep == 0 {
                        currentBar = (currentBar + 1) % Self.barCount
                        triggerChord(bar: currentBar, stepDur: baseStepDur)
                    }
                    // Swing: even 16ths long, odd 16ths short
                    let isEven = currentStep % 2 == 0
                    samplesToNextStep += baseStepDur * (isEven ? (1 + swingAmt) : (1 - swingAmt))
                    for lane in 0..<Self.laneCount {
                        let v = steps[lane * Self.stepCount + currentStep]
                        if v > 0 { triggerLane(lane, vel: v) }
                    }
                }
            }

            var s: Float = 0
            s += kick.render() * 0.95
            s += snare.render()
            s += clap.render()
            s += hatClosed.render()
            s += hatOpen.render()
            s += perc.render()
            var synth: Float = 0
            for i in synthVoices.indices { synth += synthVoices[i].render() }
            s += synth * 0.28

            let out = fx.process(s)
            left[frame] = out
            right[frame] = out
        }
    }

    private func triggerChord(bar: Int, stepDur: Double) {
        let degree = chordDegrees[bar]
        guard degree >= 0 else { return }
        let barSamples = Int(stepDur * Double(Self.stepCount) * 0.95)
        for note in Theory.chordNotes(degree: degree, root: keyRoot, minor: minorKey) {
            noteOn(note, vel: 0.8, durationSamples: barSamples)
        }
    }
}
