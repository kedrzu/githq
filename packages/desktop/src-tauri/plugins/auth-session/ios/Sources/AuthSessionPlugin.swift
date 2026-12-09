import AuthenticationServices
import Tauri
import UIKit

/// Where GitHub sends the sheet back to: `OAUTH_PHONE_CALLBACK_URL` (`packages/github/src/oauth.ts`). The sheet catches
/// it itself, as githq.dev is one of the app's associated domains (`webcredentials:githq.dev`).
private let callbackHost = "githq.dev"
private let callbackPath = "/auth/phone/callback"

struct StartArgs: Decodable {
  let url: String
}

struct StartAnswer: Encodable {
  let url: String
}

/// iOS's sign-in sheet (`ASWebAuthenticationSession`) over the app, one at a time: a new `start` cancels the sheet
/// still open, whose `start` then rejects `cancelled`.
class AuthSessionPlugin: Plugin, ASWebAuthenticationPresentationContextProviding {
  private var session: ASWebAuthenticationSession?

  /// Opens `url` in the sheet; resolves `{ url }` with the address GitHub sent it back to, rejects with the code
  /// `cancelled` when the user cancelled iOS's alert or the sheet, `failed` for anything else.
  @objc public func start(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(StartArgs.self)
    guard let url = URL(string: args.url) else {
      invoke.reject("Not an address", code: "failed")
      return
    }

    // The app's minimum (`tauri.ios.conf.json`); the Swift build targets an older iOS, so it asks.
    guard #available(iOS 17.4, *) else {
      invoke.reject("iOS 17.4 or later is needed", code: "failed")
      return
    }

    DispatchQueue.main.async {
      self.session?.cancel()
      let session = ASWebAuthenticationSession(
        url: url,
        callback: .https(host: callbackHost, path: callbackPath)
      ) { callbackUrl, error in
        if let callbackUrl = callbackUrl {
          invoke.resolve(StartAnswer(url: callbackUrl.absoluteString))
        } else if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin,
          (error as NSError).localizedFailureReason == nil
        {
          // The user's own Cancel carries no reason. iOS reports a refused https callback (the app not associated
          // with githq.dev) as `canceledLogin` too, but with its reason: that one is a failure.
          invoke.reject("Cancelled", code: "cancelled")
        } else {
          invoke.reject(error?.localizedDescription ?? "No address came back", code: "failed")
        }
      }
      session.presentationContextProvider = self
      // Safari's cookies: someone signed in to GitHub there only taps Authorize (mobile D8).
      session.prefersEphemeralWebBrowserSession = false
      self.session = session
      if !session.start() {
        self.session = nil
        invoke.reject("The sheet did not open", code: "failed")
      }
    }
  }

  func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
    if let window = manager.viewController?.view.window {
      return window
    }
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
    return scene?.keyWindow ?? scene?.windows.first ?? ASPresentationAnchor()
  }
}

@_cdecl("init_plugin_auth_session")
public func initPlugin() -> Plugin {
  return AuthSessionPlugin()
}
