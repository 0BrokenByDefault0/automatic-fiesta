import CoreAudioKit
import SwiftUI

/// AUv3 factory + UI. The host calls createAudioUnit(with:); the SwiftUI
/// interface is embedded once both the view and the audio unit exist.
public class AudioUnitViewController: AUViewController, AUAudioUnitFactory {
    private var audioUnit: GrooveBoxAudioUnit?
    private var hosting: UIHostingController<MainView>?

    public func createAudioUnit(with componentDescription: AudioComponentDescription) throws -> AUAudioUnit {
        let au = try GrooveBoxAudioUnit(componentDescription: componentDescription, options: [])
        audioUnit = au
        DispatchQueue.main.async { [weak self] in self?.embedUI() }
        return au
    }

    public override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.04, green: 0.03, blue: 0.08, alpha: 1)
        preferredContentSize = CGSize(width: 390, height: 720)
        embedUI()
    }

    private func embedUI() {
        guard isViewLoaded, hosting == nil, let au = audioUnit else { return }
        let vm = GrooveViewModel(engine: au.engine, tree: au.parameterTree)
        let host = UIHostingController(rootView: MainView(vm: vm))
        host.view.backgroundColor = .clear
        addChild(host)
        view.addSubview(host.view)
        host.view.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            host.view.topAnchor.constraint(equalTo: view.topAnchor),
            host.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            host.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            host.view.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        host.didMove(toParent: self)
        hosting = host
    }
}
