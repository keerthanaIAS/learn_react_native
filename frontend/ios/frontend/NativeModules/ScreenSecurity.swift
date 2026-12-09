import Foundation
import UIKit
import React

@objc(ScreenSecurity)
class ScreenSecurity: RCTEventEmitter {

    private var isSecureEnabled = false
    private var hasListeners = false
    private var privacyShieldView: UIView?
    private var observersRegistered = false

    override static func requiresMainQueueSetup() -> Bool {
        return true
    }

    override func supportedEvents() -> [String]! {
        return ["onScreenshotTaken", "onScreenCaptureChanged"]
    }

    override func startObserving() {
        hasListeners = true
    }

    override func stopObserving() {
        hasListeners = false
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc
    func enableSecureScreen() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.isSecureEnabled = true
            self.registerObserversIfNeeded()
            self.updatePrivacyShield()
        }
    }

    @objc
    func disableSecureScreen() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.isSecureEnabled = false
            self.hidePrivacyShield()
        }
    }

    @objc(isSecureScreenEnabled:rejecter:)
    func isSecureScreenEnabled(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async { [weak self] in
            resolve(self?.isSecureEnabled ?? false)
        }
    }

    @objc(isScreenCaptured:rejecter:)
    func isScreenCaptured(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        DispatchQueue.main.async { [weak self] in
            resolve(self?.currentScreenCapturedState() ?? false)
        }
    }

    private func registerObserversIfNeeded() {
        guard !observersRegistered else { return }
        observersRegistered = true

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleScreenCaptureChanged(_:)),
            name: UIScreen.capturedDidChangeNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleWillResignActive(_:)),
            name: UIApplication.willResignActiveNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleDidBecomeActive(_:)),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleUserDidTakeScreenshot(_:)),
            name: UIApplication.userDidTakeScreenshotNotification,
            object: nil
        )
    }

    @objc private func handleScreenCaptureChanged(_ notification: Notification) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.isSecureEnabled else { return }
            let captured = self.currentScreenCapturedState()
            if self.hasListeners {
                self.sendEvent(withName: "onScreenCaptureChanged", body: ["captured": captured])
            }
            self.updatePrivacyShield()
        }
    }

    @objc private func handleWillResignActive(_ notification: Notification) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.isSecureEnabled else { return }
            self.showPrivacyShield(reason: "Protected Screen")
        }
    }

    @objc private func handleDidBecomeActive(_ notification: Notification) {
        DispatchQueue.main.async { [weak self] in
            self?.updatePrivacyShield()
        }
    }

    @objc private func handleUserDidTakeScreenshot(_ notification: Notification) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.isSecureEnabled else { return }
            if self.hasListeners {
                self.sendEvent(
                    withName: "onScreenshotTaken",
                    body: ["timestamp": Date().timeIntervalSince1970 * 1000.0]
                )
            }
        }
    }

    private func updatePrivacyShield() {
        guard isSecureEnabled else {
            hidePrivacyShield()
            return
        }

        if currentScreenCapturedState() {
            showPrivacyShield(reason: "Screen Recording / Mirroring Blocked")
        } else {
            hidePrivacyShield()
        }
    }

    private func showPrivacyShield(reason: String) {
        guard let window = activeKeyWindow() else { return }

        if let existing = privacyShieldView {
            if let label = existing.viewWithTag(9001) as? UILabel {
                label.text = reason
            }
            window.bringSubviewToFront(existing)
            return
        }

        let shield = UIView(frame: window.bounds)
        shield.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        shield.backgroundColor = UIColor.black

        let label = UILabel()
        label.tag = 9001
        label.translatesAutoresizingMaskIntoConstraints = false
        label.text = reason
        label.textColor = .white
        label.font = UIFont.boldSystemFont(ofSize: 17)
        label.numberOfLines = 0
        label.textAlignment = .center

        shield.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: shield.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: shield.centerYAnchor),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: shield.leadingAnchor, constant: 24),
            label.trailingAnchor.constraint(lessThanOrEqualTo: shield.trailingAnchor, constant: -24)
        ])

        window.addSubview(shield)
        window.bringSubviewToFront(shield)
        privacyShieldView = shield
    }

    private func hidePrivacyShield() {
        privacyShieldView?.removeFromSuperview()
        privacyShieldView = nil
    }

    private func currentScreenCapturedState() -> Bool {
        if let scene = activeWindowScene() {
            return scene.screen.isCaptured
        }
        return UIScreen.main.isCaptured
    }

    private func activeWindowScene() -> UIWindowScene? {
        return UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
            ?? UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
    }

    private func activeKeyWindow() -> UIWindow? {
        guard let scene = activeWindowScene() else { return nil }
        return scene.windows.first(where: { $0.isKeyWindow }) ?? scene.windows.first
    }
}