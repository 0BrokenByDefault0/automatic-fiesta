import SwiftUI
import AudioToolbox

/// Bridges SwiftUI to the engine. When hosted as an AUv3, knob moves go through
/// the parameter tree so hosts can record automation; standalone writes direct.
final class GrooveViewModel: ObservableObject {
    let engine: GrooveEngine
    let tree: AUParameterTree?

    @Published var steps: [Float]
    @Published var chordDegrees: [Int]
    @Published var playing = false {
        didSet {
            engine.playRequested = playing
            engine.playing = playing // standalone; the AU recomputes this per buffer
            push(.play, playing ? 1 : 0)
        }
    }
    @Published var bpm: Float { didSet { push(.bpm, bpm); engine.bpm = bpm } }
    @Published var swing: Float { didSet { push(.swing, swing); engine.swing = swing } }
    @Published var drive: Float { didSet { push(.drive, drive); engine.fx.drive = drive } }
    @Published var crush: Float { didSet { push(.crush, crush); engine.fx.crush = crush } }
    @Published var dust: Float { didSet { push(.dust, dust); engine.fx.dust = dust; engine.fx.updateDust() } }
    @Published var keyRoot: Int { didSet { engine.keyRoot = keyRoot } }
    @Published var minorKey: Bool { didSet { engine.minorKey = minorKey } }

    init(engine: GrooveEngine, tree: AUParameterTree? = nil) {
        self.engine = engine
        self.tree = tree
        steps = engine.steps
        chordDegrees = engine.chordDegrees
        bpm = engine.bpm
        swing = engine.swing
        drive = engine.fx.drive
        crush = engine.fx.crush
        dust = engine.fx.dust
        keyRoot = engine.keyRoot
        minorKey = engine.minorKey
    }

    private func push(_ p: GrooveParam, _ v: AUValue) {
        tree?.parameter(withAddress: p.rawValue)?.value = v
    }

    func setStep(_ index: Int, _ value: Float) {
        steps[index] = value
        engine.steps[index] = value
    }

    func setChord(bar: Int, degree: Int) {
        chordDegrees[bar] = degree
        engine.chordDegrees[bar] = degree
        if degree >= 0 { // audition
            for n in Theory.chordNotes(degree: degree, root: keyRoot, minor: minorKey) {
                engine.noteOn(n, vel: 0.7, durationSamples: 22050)
            }
        }
    }

    func loadDrums(_ preset: DrumPreset) {
        engine.loadDrumPreset(preset)
        steps = engine.steps
    }

    func loadProgression(_ preset: ChordPreset) {
        for (bar, d) in preset.degrees.enumerated() where bar < chordDegrees.count {
            chordDegrees[bar] = d
            engine.chordDegrees[bar] = d
        }
    }

    func clear() {
        engine.clearDrums()
        steps = engine.steps
    }
}

struct MainView: View {
    @ObservedObject var vm: GrooveViewModel

    var body: some View {
        ZStack {
            CosmicBackground()
            ScrollView(showsIndicators: false) {
                VStack(spacing: 14) {
                    header
                    transport
                    panel { StepGrid(vm: vm).padding(10) }
                    panel { knobRow.padding(.vertical, 10) }
                    panel { chordRow.padding(10) }
                    patternChips
                    Text("TAP · PAINT · HOLD THE GROOVE")
                        .font(.system(size: 8, weight: .bold, design: .monospaced))
                        .foregroundColor(ThirdEye.textDim.opacity(0.6))
                        .padding(.bottom, 8)
                }
                .padding(.horizontal, 12)
                .padding(.top, 8)
            }
        }
        .preferredColorScheme(.dark)
    }

    private func panel<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        content()
            .background(ThirdEye.panel.opacity(0.72))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(ThirdEye.panelEdge, lineWidth: 1))
            .cornerRadius(10)
    }

    private var header: some View {
        HStack {
            Text("GROOVE")
                .font(.system(size: 20, weight: .black, design: .monospaced))
                .foregroundColor(.white)
            + Text("BOX")
                .font(.system(size: 20, weight: .black, design: .monospaced))
                .foregroundColor(ThirdEye.magenta)
            Spacer()
            Text("◬ THIRD EYE")
                .font(.system(size: 10, weight: .bold, design: .monospaced))
                .foregroundColor(ThirdEye.gold)
                .shadow(color: ThirdEye.gold.opacity(0.7), radius: 6)
        }
    }

    private var transport: some View {
        HStack(spacing: 14) {
            EyePlayButton(playing: $vm.playing)
            VStack(alignment: .leading, spacing: 2) {
                Text("TEMPO")
                    .font(.system(size: 8, weight: .bold, design: .monospaced))
                    .foregroundColor(ThirdEye.textDim)
                HStack(spacing: 8) {
                    stepperButton("−") { vm.bpm = max(40, vm.bpm - 1) }
                    Text("\(Int(vm.bpm))")
                        .font(.system(size: 22, weight: .bold, design: .monospaced))
                        .foregroundColor(ThirdEye.cyan)
                        .frame(minWidth: 52)
                        .gesture(DragGesture().onChanged { g in
                            vm.bpm = min(220, max(40, vm.bpm - Float(g.translation.height / 12)))
                        })
                    stepperButton("+") { vm.bpm = min(220, vm.bpm + 1) }
                }
            }
            Spacer()
            keyPicker
        }
        .padding(12)
        .background(ThirdEye.panel.opacity(0.72))
        .overlay(RoundedRectangle(cornerRadius: 10).stroke(ThirdEye.panelEdge, lineWidth: 1))
        .cornerRadius(10)
    }

    private func stepperButton(_ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 16, weight: .bold, design: .monospaced))
                .foregroundColor(ThirdEye.textDim)
                .frame(width: 28, height: 28)
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(ThirdEye.panelEdge, lineWidth: 1))
        }
    }

    private var keyPicker: some View {
        VStack(spacing: 4) {
            Menu {
                ForEach(0..<12, id: \.self) { k in
                    Button(Theory.keyNames[k]) { vm.keyRoot = k }
                }
            } label: {
                Text(Theory.keyNames[vm.keyRoot])
                    .font(.system(size: 16, weight: .bold, design: .monospaced))
                    .foregroundColor(ThirdEye.acid)
                    .frame(width: 44, height: 30)
                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(ThirdEye.acid.opacity(0.5), lineWidth: 1))
            }
            Button {
                vm.minorKey.toggle()
            } label: {
                Text(vm.minorKey ? "MIN" : "MAJ")
                    .font(.system(size: 9, weight: .bold, design: .monospaced))
                    .foregroundColor(ThirdEye.violet)
            }
        }
    }

    private var knobRow: some View {
        HStack(spacing: 0) {
            Knob(label: "SWING", value: $vm.swing, maxValue: 60, color: ThirdEye.acid)
                .frame(maxWidth: .infinity)
            Knob(label: "DRIVE", value: $vm.drive, color: ThirdEye.magenta)
                .frame(maxWidth: .infinity)
            Knob(label: "CRUSH", value: $vm.crush, color: ThirdEye.ember)
                .frame(maxWidth: .infinity)
            Knob(label: "DUST", value: $vm.dust, color: ThirdEye.gold)
                .frame(maxWidth: .infinity)
        }
    }

    private var chordRow: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("CHORDS — ONE PER BAR")
                .font(.system(size: 8, weight: .bold, design: .monospaced))
                .foregroundColor(ThirdEye.textDim)
            HStack(spacing: 8) {
                ForEach(0..<GrooveEngine.barCount, id: \.self) { bar in
                    Menu {
                        Button("· rest") { vm.setChord(bar: bar, degree: -1) }
                        ForEach(0..<7, id: \.self) { d in
                            Button(Theory.numeral(degree: d, minor: vm.minorKey)) {
                                vm.setChord(bar: bar, degree: d)
                            }
                        }
                    } label: {
                        let d = vm.chordDegrees[bar]
                        Text(Theory.numeral(degree: d, minor: vm.minorKey))
                            .font(.system(size: 15, weight: .bold, design: .serif))
                            .foregroundColor(d >= 0 ? ThirdEye.violet : ThirdEye.textDim.opacity(0.5))
                            .frame(maxWidth: .infinity, minHeight: 40)
                            .background(
                                vm.engine.currentBar == bar && vm.playing
                                    ? ThirdEye.violet.opacity(0.15) : Color.clear)
                            .overlay(RoundedRectangle(cornerRadius: 8)
                                .stroke(d >= 0 ? ThirdEye.violet.opacity(0.6) : ThirdEye.panelEdge,
                                        lineWidth: 1))
                    }
                }
            }
        }
    }

    private var patternChips: some View {
        VStack(alignment: .leading, spacing: 8) {
            chipRow(title: "DRUM RITUALS", items: Patterns.drums.map(\.name)) { i in
                vm.loadDrums(Patterns.drums[i])
            }
            chipRow(title: "PROGRESSIONS", items: Patterns.progressions.map(\.name)) { i in
                vm.loadProgression(Patterns.progressions[i])
            }
            HStack {
                Spacer()
                Button { vm.clear() } label: {
                    Text("⌫ CLEAR GRID")
                        .font(.system(size: 9, weight: .bold, design: .monospaced))
                        .foregroundColor(ThirdEye.ember.opacity(0.8))
                }
            }
        }
    }

    private func chipRow(title: String, items: [String], action: @escaping (Int) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title)
                .font(.system(size: 8, weight: .bold, design: .monospaced))
                .foregroundColor(ThirdEye.textDim)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(items.indices, id: \.self) { i in
                        Button { action(i) } label: {
                            Text(items[i])
                                .font(.system(size: 10, weight: .semibold, design: .monospaced))
                                .foregroundColor(ThirdEye.cyan)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(ThirdEye.panel.opacity(0.8))
                                .overlay(Capsule().stroke(ThirdEye.cyan.opacity(0.35), lineWidth: 1))
                                .clipShape(Capsule())
                        }
                    }
                }
            }
        }
    }
}

/// Play button: golden triangle with an eye that opens when playing.
struct EyePlayButton: View {
    @Binding var playing: Bool

    var body: some View {
        Button { playing.toggle() } label: {
            ZStack {
                Triangle()
                    .stroke(ThirdEye.gold, lineWidth: 2)
                    .frame(width: 54, height: 48)
                    .shadow(color: ThirdEye.gold.opacity(playing ? 0.9 : 0.3),
                            radius: playing ? 12 : 4)
                if playing {
                    Circle().stroke(ThirdEye.cyan, lineWidth: 1.5).frame(width: 16, height: 16)
                    Circle().fill(ThirdEye.magenta).frame(width: 7, height: 7)
                        .shadow(color: ThirdEye.magenta, radius: 5)
                } else {
                    Capsule().fill(ThirdEye.cyan.opacity(0.7)).frame(width: 16, height: 2.5)
                        .offset(y: 4)
                }
            }
            .frame(width: 64, height: 58)
        }
    }
}

struct Triangle: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.midX, y: rect.minY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        p.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        p.closeSubpath()
        return p
    }
}
