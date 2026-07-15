import AVFoundation

/// Standalone playback: the same GrooveEngine fed through an AVAudioSourceNode,
/// so the app sounds identical to the plugin.
final class StandaloneEngine: ObservableObject {
    let groove = GrooveEngine()
    private let avEngine = AVAudioEngine()
    private var sourceNode: AVAudioSourceNode?

    init() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .default)
        try? session.setActive(true)

        let sampleRate = session.sampleRate > 0 ? session.sampleRate : 44100
        groove.prepare(sampleRate: sampleRate)

        let format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 2)!
        let groove = self.groove
        let node = AVAudioSourceNode(format: format) { _, _, frameCount, audioBufferList -> OSStatus in
            let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
            guard abl.count >= 2,
                  let l = abl[0].mData?.assumingMemoryBound(to: Float.self),
                  let r = abl[1].mData?.assumingMemoryBound(to: Float.self) else { return noErr }
            groove.render(left: l, right: r, frameCount: Int(frameCount))
            return noErr
        }
        sourceNode = node
        avEngine.attach(node)
        avEngine.connect(node, to: avEngine.mainMixerNode, format: format)
        try? avEngine.start()
    }
}
