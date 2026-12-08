import Foundation
import ReplayKit
import UIKit

@objc(ScreenShare)
class ScreenShare: NSObject {

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return true
    }

    @objc(enableScreenShareService:rejecter:)
    func enableScreenShareService(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        WebRTCModuleOptions.sharedInstance().enableMultitaskingCameraAccess = true
        resolve(true)
    }

    @objc(getScreenShareStatus:rejecter:)
    func getScreenShareStatus(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        let info = Bundle.main.infoDictionary
        let appGroup = info?["RTCAppGroupIdentifier"] as? String
        let extensionId = info?["RTCScreenSharingExtension"] as? String

        #if targetEnvironment(simulator)
        let isSimulator = true
        #else
        let isSimulator = false
        #endif

        resolve([
            "isSimulator": isSimulator,
            "hasAppGroup": !(appGroup ?? "").isEmpty,
            "hasExtension": !(extensionId ?? "").isEmpty,
            "appGroupIdentifier": appGroup ?? "",
            "extensionBundleIdentifier": extensionId ?? ""
        ])
    }

    @objc(showScreenSharePicker:rejecter:)
    func showScreenSharePicker(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async {
            let picker = RPSystemBroadcastPickerView(frame: CGRect(x: 0, y: 0, width: 44, height: 44))
            let info = Bundle.main.infoDictionary
            if let extensionId = info?["RTCScreenSharingExtension"] as? String, !extensionId.isEmpty {
                picker.preferredExtension = extensionId
            }
            picker.showsMicrophoneButton = false

            guard let button = picker.subviews.compactMap({ $0 as? UIButton }).first else {
                reject("PICKER_ERROR", "Unable to locate RPSystemBroadcastPickerView trigger button.", nil)
                return
            }

            button.sendActions(for: .touchUpInside)
            resolve(true)
        }
    }
}
