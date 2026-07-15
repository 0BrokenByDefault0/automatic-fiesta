import SwiftUI

/// Neon arc knob, drag vertically to change. Value range is 0...max.
struct Knob: View {
    let label: String
    @Binding var value: Float
    var maxValue: Float = 100
    var color: Color = ThirdEye.cyan
    var unit: String = "%"

    @State private var dragStart: Float?

    private var frac: Double { Double(value / maxValue) }

    var body: some View {
        VStack(spacing: 6) {
            ZStack {
                Circle()
                    .stroke(ThirdEye.panelEdge, lineWidth: 3)
                Circle()
                    .trim(from: 0, to: 0.75 * frac)
                    .stroke(color, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                    .rotationEffect(.degrees(135))
                    .shadow(color: color.opacity(0.8), radius: 4)
                Circle()
                    .fill(ThirdEye.panel)
                    .padding(7)
                Rectangle()
                    .fill(color)
                    .frame(width: 2, height: 10)
                    .offset(y: -12)
                    .rotationEffect(.degrees(135 + 270 * frac))
            }
            .frame(width: 52, height: 52)
            .contentShape(Circle())
            .gesture(
                DragGesture(minimumDistance: 1)
                    .onChanged { g in
                        if dragStart == nil { dragStart = value }
                        let delta = Float(-g.translation.height / 150) * maxValue
                        value = min(maxValue, max(0, (dragStart ?? 0) + delta))
                    }
                    .onEnded { _ in dragStart = nil })
            Text(label)
                .font(.system(size: 9, weight: .bold, design: .monospaced))
                .foregroundColor(ThirdEye.textDim)
            Text("\(Int(value))\(unit)")
                .font(.system(size: 10, weight: .semibold, design: .monospaced))
                .foregroundColor(color)
        }
    }
}
