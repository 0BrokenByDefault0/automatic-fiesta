import SwiftUI

/// Decorative backdrop: starfield, a perspective corridor (walls of neon),
/// and a faint wireframe pyramid with an all-seeing eye at the horizon.
struct CosmicBackground: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [Color(hex: 0x120A26), ThirdEye.void_, Color(hex: 0x05030A)],
                startPoint: .top, endPoint: .bottom)
            Canvas { ctx, size in
                let w = size.width, h = size.height
                var seed: UInt32 = 0xB00B1E5

                func rand() -> CGFloat {
                    seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5
                    return CGFloat(seed % 10000) / 10000
                }

                // Starfield
                for _ in 0..<90 {
                    let x = rand() * w, y = rand() * h
                    let r = 0.4 + rand() * 1.3
                    let colors: [Color] = [.white, ThirdEye.cyan, ThirdEye.magenta, ThirdEye.gold]
                    let c = colors[Int(rand() * 3.99)]
                    ctx.fill(Path(ellipseIn: CGRect(x: x, y: y, width: r, height: r)),
                             with: .color(c.opacity(0.25 + Double(rand()) * 0.5)))
                }

                // Perspective corridor converging on the upper third
                let vp = CGPoint(x: w / 2, y: h * 0.3)
                for i in 0..<7 {
                    let t = CGFloat(i) / 6
                    var p = Path()
                    p.move(to: CGPoint(x: -w * 0.1 + t * w * 1.2, y: h))
                    p.addLine(to: vp)
                    let c = i % 2 == 0 ? ThirdEye.magenta : ThirdEye.violet
                    ctx.stroke(p, with: .color(c.opacity(0.10)), lineWidth: 1)
                }
                for i in 1..<5 {
                    let t = CGFloat(i) / 5
                    let y = vp.y + (h - vp.y) * t * t
                    var p = Path()
                    p.move(to: CGPoint(x: 0, y: y))
                    p.addLine(to: CGPoint(x: w, y: y))
                    ctx.stroke(p, with: .color(ThirdEye.acid.opacity(0.06)), lineWidth: 1)
                }

                // Wireframe pyramid + eye
                let apex = CGPoint(x: w / 2, y: h * 0.06)
                let base = h * 0.42
                var pyr = Path()
                pyr.move(to: apex)
                pyr.addLine(to: CGPoint(x: w * 0.18, y: base))
                pyr.addLine(to: CGPoint(x: w * 0.82, y: base))
                pyr.closeSubpath()
                ctx.stroke(pyr, with: .color(ThirdEye.gold.opacity(0.16)), lineWidth: 1)

                let eyeC = CGPoint(x: w / 2, y: h * 0.22)
                let eyeW: CGFloat = w * 0.13
                var eye = Path()
                eye.move(to: CGPoint(x: eyeC.x - eyeW, y: eyeC.y))
                eye.addQuadCurve(to: CGPoint(x: eyeC.x + eyeW, y: eyeC.y),
                                 control: CGPoint(x: eyeC.x, y: eyeC.y - eyeW * 0.9))
                eye.addQuadCurve(to: CGPoint(x: eyeC.x - eyeW, y: eyeC.y),
                                 control: CGPoint(x: eyeC.x, y: eyeC.y + eyeW * 0.9))
                ctx.stroke(eye, with: .color(ThirdEye.cyan.opacity(0.22)), lineWidth: 1)
                ctx.stroke(
                    Path(ellipseIn: CGRect(x: eyeC.x - eyeW * 0.3, y: eyeC.y - eyeW * 0.3,
                                           width: eyeW * 0.6, height: eyeW * 0.6)),
                    with: .color(ThirdEye.magenta.opacity(0.25)), lineWidth: 1)

                // Triangulated mesh flecks (wireframe-head texture)
                for _ in 0..<26 {
                    let cx = rand() * w, cy = rand() * h * 0.5
                    let s = 6 + rand() * 16
                    var tri = Path()
                    tri.move(to: CGPoint(x: cx, y: cy))
                    tri.addLine(to: CGPoint(x: cx + s, y: cy + s * 0.6))
                    tri.addLine(to: CGPoint(x: cx - s * 0.4, y: cy + s))
                    tri.closeSubpath()
                    ctx.stroke(tri, with: .color(ThirdEye.violet.opacity(0.08)), lineWidth: 0.7)
                }
            }
        }
        .ignoresSafeArea()
    }
}
