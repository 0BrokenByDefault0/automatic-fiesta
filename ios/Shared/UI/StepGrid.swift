import SwiftUI

/// 6-lane × 16-step wireframe grid. Tap cycles a cell off → on → accent → off;
/// dragging paints. Canvas-rendered like the web app's GridCanvas.
struct StepGrid: View {
    @ObservedObject var vm: GrooveViewModel

    private let lanes = GrooveEngine.laneCount
    private let stepsPerLane = GrooveEngine.stepCount

    @State private var dragCell: Int? = nil
    @State private var dragValue: Float = 0
    @State private var didPaint = false

    var body: some View {
        // Lanes are rows, so their names sit beside the rows, not above the columns.
        HStack(spacing: 6) {
            VStack(spacing: 0) {
                ForEach(0..<lanes, id: \.self) { lane in
                    Text(GrooveEngine.laneNames[lane])
                        .font(.system(size: 7, weight: .bold, design: .monospaced))
                        .foregroundColor(ThirdEye.lanes[lane].opacity(0.9))
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .trailing)
                }
            }
            .frame(width: 36)
            TimelineView(.periodic(from: .now, by: 1.0 / 20.0)) { _ in
                Canvas { ctx, size in
                    draw(ctx: ctx, size: size, playStep: vm.engine.currentStep)
                }
            }
            .aspectRatio(CGFloat(stepsPerLane) / CGFloat(lanes) * 0.55, contentMode: .fit)
            .contentShape(Rectangle())
            .gesture(gridGesture)
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    // Lanes are rows; steps are columns.
    private func cellAt(_ p: CGPoint, in size: CGSize) -> (lane: Int, step: Int)? {
        let step = Int(p.x / size.width * CGFloat(stepsPerLane))
        let lane = Int(p.y / size.height * CGFloat(lanes))
        guard (0..<stepsPerLane).contains(step), (0..<lanes).contains(lane) else { return nil }
        return (lane, step)
    }

    private var gridGesture: some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { g in
                guard let box = gridSize else { return }
                guard let (lane, step) = cellAt(g.location, in: box) else { return }
                let idx = lane * stepsPerLane + step
                if dragCell == nil {
                    dragCell = idx
                    dragValue = vm.steps[idx] > 0 ? 0 : 0.85
                    didPaint = false
                } else if idx != dragCell {
                    // moved off the start cell: paint mode
                    if !didPaint, let start = dragCell {
                        vm.setStep(start, dragValue)
                        didPaint = true
                    }
                    vm.setStep(idx, dragValue)
                    dragCell = idx
                }
            }
            .onEnded { g in
                defer { dragCell = nil; didPaint = false }
                guard !didPaint, let box = gridSize,
                      let (lane, step) = cellAt(g.location, in: box) else { return }
                let idx = lane * stepsPerLane + step
                // Tap: cycle off → on → accent → off, and audition it
                let v = vm.steps[idx]
                let next: Float = v == 0 ? 0.85 : (v < 1 ? 1.15 : 0)
                vm.setStep(idx, next)
                if next > 0 { vm.engine.triggerLane(lane, vel: next) }
            }
    }

    @State private var gridSize: CGSize?

    private func draw(ctx: GraphicsContext, size: CGSize, playStep: Int) {
        DispatchQueue.main.async { if gridSize != size { gridSize = size } }
        let cw = size.width / CGFloat(stepsPerLane)
        let ch = size.height / CGFloat(lanes)

        // Beat-group tint
        for beat in 0..<4 where beat % 2 == 1 {
            let r = CGRect(x: CGFloat(beat) * cw * 4, y: 0, width: cw * 4, height: size.height)
            ctx.fill(Path(r), with: .color(Color.white.opacity(0.025)))
        }
        // Playhead beam
        if playStep >= 0 {
            let r = CGRect(x: CGFloat(playStep) * cw, y: 0, width: cw, height: size.height)
            ctx.fill(Path(r), with: .color(ThirdEye.gold.opacity(0.14)))
            ctx.stroke(Path(r), with: .color(ThirdEye.gold.opacity(0.6)), lineWidth: 1)
        }
        // Cells
        for lane in 0..<lanes {
            let color = ThirdEye.lanes[lane]
            for step in 0..<stepsPerLane {
                let v = vm.steps[lane * stepsPerLane + step]
                let r = CGRect(x: CGFloat(step) * cw + 1.5, y: CGFloat(lane) * ch + 1.5,
                               width: cw - 3, height: ch - 3)
                let cell = Path(roundedRect: r, cornerRadius: 3)
                if v > 0 {
                    ctx.fill(cell, with: .color(color.opacity(v >= 1.1 ? 0.95 : 0.65)))
                    ctx.stroke(cell, with: .color(color), lineWidth: 1)
                    if v >= 1.1 { // accent tick
                        let tick = CGRect(x: r.midX - 1.5, y: r.minY + 2, width: 3, height: 3)
                        ctx.fill(Path(ellipseIn: tick), with: .color(.white))
                    }
                } else {
                    let major = step % 4 == 0
                    ctx.stroke(cell, with: .color(ThirdEye.panelEdge.opacity(major ? 0.9 : 0.45)),
                               lineWidth: 0.8)
                }
            }
        }
    }
}
