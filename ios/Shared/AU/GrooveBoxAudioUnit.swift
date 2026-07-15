import AudioToolbox
import AVFoundation
import CoreAudioKit

public enum GrooveParam: AUParameterAddress {
    case bpm = 0, swing = 1, drive = 2, crush = 3, dust = 4, play = 5
}

/// AUv3 music device wrapping GrooveEngine. The extension UI talks to the same
/// engine instance in-process; hosts see a standard parameter tree + MIDI input.
public class GrooveBoxAudioUnit: AUAudioUnit {
    public let engine = GrooveEngine()

    private var outputBusArray: AUAudioUnitBusArray!
    private var outputBus: AUAudioUnitBus!
    private var maxFrames: AUAudioFrameCount = 4096
    private var scratchL = [Float](repeating: 0, count: 4096)
    private var scratchR = [Float](repeating: 0, count: 4096)
    private var renderMusicalContext: AUHostMusicalContextBlock?
    private var renderTransportState: AUHostTransportStateBlock?

    public override init(componentDescription: AudioComponentDescription,
                         options: AudioComponentInstantiationOptions = []) throws {
        try super.init(componentDescription: componentDescription, options: options)
        let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
        outputBus = try AUAudioUnitBus(format: format)
        outputBusArray = AUAudioUnitBusArray(audioUnit: self, busType: .output, busses: [outputBus])
        parameterTree = Self.makeParameterTree(engine: engine)
        maximumFramesToRender = 4096
    }

    public override var outputBusses: AUAudioUnitBusArray { outputBusArray }

    public override func allocateRenderResources() throws {
        try super.allocateRenderResources()
        maxFrames = maximumFramesToRender
        scratchL = [Float](repeating: 0, count: Int(maxFrames))
        scratchR = [Float](repeating: 0, count: Int(maxFrames))
        engine.prepare(sampleRate: outputBus.format.sampleRate)
        renderMusicalContext = musicalContextBlock
        renderTransportState = transportStateBlock
    }

    public override func deallocateRenderResources() {
        super.deallocateRenderResources()
        renderMusicalContext = nil
        renderTransportState = nil
    }

    public override var internalRenderBlock: AUInternalRenderBlock {
        let engine = self.engine
        return { [weak self] _, _, frameCount, _, outputData, realtimeEventListHead, _ in
            guard let self else { return kAudioUnitErr_NoConnection }
            let frames = Int(frameCount)
            guard frames <= Int(self.maxFrames) else { return kAudioUnitErr_TooManyFramesToProcess }

            // Host sync: follow tempo; host transport OR the play param runs the sequencer.
            if let ctx = self.renderMusicalContext {
                var tempo = 0.0
                if ctx(&tempo, nil, nil, nil, nil, nil), tempo > 0 {
                    engine.hostTempo = Float(tempo)
                }
            }
            var hostMoving = false
            if let ts = self.renderTransportState {
                var flags = AUHostTransportStateFlags()
                if ts(&flags, nil, nil, nil) {
                    hostMoving = flags.contains(.moving)
                }
            }
            engine.playing = engine.playRequested || hostMoving

            // Consume the realtime event list (parameters + MIDI).
            var event = realtimeEventListHead?.pointee
            while let e = event {
                switch e.head.eventType {
                case .parameter, .parameterRamp:
                    let p = e.parameter
                    self.applyParameter(address: p.parameterAddress, value: p.value)
                case .MIDI:
                    let midi = e.MIDI
                    let status = midi.data.0 & 0xF0
                    let d1 = Int(midi.data.1), d2 = Int(midi.data.2)
                    if status == 0x90 && d2 > 0 {
                        engine.midiNoteOn(d1, velocity: d2)
                    } else if status == 0x80 || (status == 0x90 && d2 == 0) {
                        engine.midiNoteOff(d1)
                    }
                default:
                    break
                }
                event = e.head.next?.pointee
            }

            self.scratchL.withUnsafeMutableBufferPointer { lBuf in
                self.scratchR.withUnsafeMutableBufferPointer { rBuf in
                    engine.render(left: lBuf.baseAddress!, right: rBuf.baseAddress!, frameCount: frames)
                    let abl = UnsafeMutableAudioBufferListPointer(outputData)
                    for (i, src) in [lBuf, rBuf].enumerated() where i < abl.count {
                        if abl[i].mData == nil {
                            abl[i].mData = UnsafeMutableRawPointer(mutating: src.baseAddress!)
                        } else {
                            abl[i].mData!.assumingMemoryBound(to: Float.self)
                                .update(from: src.baseAddress!, count: frames)
                        }
                        abl[i].mDataByteSize = UInt32(frames * MemoryLayout<Float>.size)
                    }
                }
            }
            return noErr
        }
    }

    // MARK: - Parameters

    private func applyParameter(address: AUParameterAddress, value: AUValue) {
        switch GrooveParam(rawValue: address) {
        case .bpm: engine.bpm = value
        case .swing: engine.swing = value
        case .drive: engine.fx.drive = value
        case .crush: engine.fx.crush = value
        case .dust: engine.fx.dust = value; engine.fx.updateDust()
        case .play: engine.playRequested = value > 0.5
        case .none: break
        }
    }

    private static func makeParameterTree(engine: GrooveEngine) -> AUParameterTree {
        func param(_ id: String, _ name: String, _ addr: GrooveParam,
                   _ min: AUValue, _ max: AUValue, _ unit: AudioUnitParameterUnit) -> AUParameter {
            AUParameterTree.createParameter(
                withIdentifier: id, name: name, address: addr.rawValue,
                min: min, max: max, unit: unit, unitName: nil,
                flags: [.flag_IsWritable, .flag_IsReadable, .flag_CanRamp],
                valueStrings: nil, dependentParameters: nil)
        }
        let bpm = param("bpm", "Tempo", .bpm, 40, 220, .BPM)
        let swing = param("swing", "Swing", .swing, 0, 60, .percent)
        let drive = param("drive", "Drive", .drive, 0, 100, .percent)
        let crush = param("crush", "Crush", .crush, 0, 100, .percent)
        let dust = param("dust", "Dust", .dust, 0, 100, .percent)
        let play = param("play", "Play", .play, 0, 1, .boolean)
        bpm.value = 90; swing.value = 22; drive.value = 30; crush.value = 25; dust.value = 40

        let tree = AUParameterTree.createTree(withChildren: [bpm, swing, drive, crush, dust, play])
        tree.implementorValueObserver = { [weak engine] param, value in
            guard let engine else { return }
            switch GrooveParam(rawValue: param.address) {
            case .bpm: engine.bpm = value
            case .swing: engine.swing = value
            case .drive: engine.fx.drive = value
            case .crush: engine.fx.crush = value
            case .dust: engine.fx.dust = value; engine.fx.updateDust()
            case .play: engine.playRequested = value > 0.5
            case .none: break
            }
        }
        tree.implementorValueProvider = { [weak engine] param in
            guard let engine else { return 0 }
            switch GrooveParam(rawValue: param.address) {
            case .bpm: return engine.bpm
            case .swing: return engine.swing
            case .drive: return engine.fx.drive
            case .crush: return engine.fx.crush
            case .dust: return engine.fx.dust
            case .play: return engine.playing ? 1 : 0
            case .none: return 0
            }
        }
        return tree
    }

    // MARK: - State saving (host sessions keep the pattern)

    public override var fullState: [String: Any]? {
        get {
            var state = super.fullState ?? [:]
            state["gb.steps"] = engine.steps.map { NSNumber(value: $0) }
            state["gb.chords"] = engine.chordDegrees.map { NSNumber(value: $0) }
            state["gb.key"] = NSNumber(value: engine.keyRoot)
            state["gb.minor"] = NSNumber(value: engine.minorKey)
            return state
        }
        set {
            super.fullState = newValue
            guard let state = newValue else { return }
            if let s = state["gb.steps"] as? [NSNumber], s.count == engine.steps.count {
                engine.steps = s.map { $0.floatValue }
            }
            if let c = state["gb.chords"] as? [NSNumber], c.count == engine.chordDegrees.count {
                engine.chordDegrees = c.map { $0.intValue }
            }
            if let k = state["gb.key"] as? NSNumber { engine.keyRoot = k.intValue }
            if let m = state["gb.minor"] as? NSNumber { engine.minorKey = m.boolValue }
        }
    }
}
