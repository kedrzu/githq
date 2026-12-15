import ObjectiveC
import Tauri
import UIKit
import WebKit

/// The name of the class standing in for the web view's content view: `WKContentView` with no input accessory view.
private let contentViewClassName = "GithqContentViewWithoutAccessory"

/// Sets the app's web view up as a phone app's screen as it loads (mobile D54).
class WebViewKeyboardPlugin: Plugin {
  private var offsetObservation: NSKeyValueObservation?

  @objc public override func load(webview: WKWebView) {
    // The shell is fixed and scrolls inside its own containers; the page itself never scrolls or bounces, so with the
    // keyboard up it can't be dragged until the focused field hides behind the keyboard. Inner containers keep theirs.
    webview.scrollView.isScrollEnabled = false
    webview.scrollView.bounces = false
    // Nor does WebKit move it: revealing a focused field, it pans the page by the keyboard's height whatever
    // `isScrollEnabled` says, which slid the top bar under the status bar and left the window's bottom — under the
    // keyboard's rounded corners — with nothing of the page behind it. A field the page keeps on the keyboard itself
    // (a sheet from below, the composer's dock) has nothing to reveal.
    offsetObservation = webview.scrollView.observe(\.contentOffset) { scrollView, _ in
      if scrollView.contentOffset != .zero {
        scrollView.contentOffset = .zero
      }
    }
    hideInputAccessoryView(in: webview)
  }

  /// The bar of ∧ ∨ ✓ over the keyboard is the input accessory view of the web view's content view (`WKContentView`,
  /// private), which has no setting for it: the content view's class is swapped for a subclass, made once at run time,
  /// whose `inputAccessoryView` is `nil`.
  private func hideInputAccessoryView(in webview: WKWebView) {
    guard
      let contentView = webview.scrollView.subviews.first(where: {
        String(describing: type(of: $0)).hasPrefix("WKContent")
      }),
      let subclass = makeClassWithoutAccessory(from: type(of: contentView))
    else {
      return
    }

    object_setClass(contentView, subclass)
  }

  private func makeClassWithoutAccessory(from base: AnyClass) -> AnyClass? {
    if let existing = NSClassFromString(contentViewClassName) {
      return existing
    }

    guard let subclass = objc_allocateClassPair(base, contentViewClassName, 0) else {
      return nil
    }

    let noAccessory: @convention(block) (AnyObject) -> UIView? = { _ in nil }
    let selector = #selector(getter: UIResponder.inputAccessoryView)
    guard let method = class_getInstanceMethod(UIView.self, selector) else {
      return nil
    }

    class_addMethod(
      subclass, selector, imp_implementationWithBlock(noAccessory), method_getTypeEncoding(method))
    objc_registerClassPair(subclass)
    return subclass
  }
}

@_cdecl("init_plugin_web_view_keyboard")
public func initPlugin() -> Plugin {
  return WebViewKeyboardPlugin()
}
