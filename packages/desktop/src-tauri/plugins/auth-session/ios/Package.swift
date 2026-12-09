// swift-tools-version:5.9

import PackageDescription

let package = Package(
  name: "tauri-plugin-auth-session",
  platforms: [
    // `ASWebAuthenticationSession.Callback.https(host:path:)`, the app's minimum (`tauri.ios.conf.json`).
    .iOS("17.4")
  ],
  products: [
    .library(
      name: "tauri-plugin-auth-session",
      type: .static,
      targets: ["tauri-plugin-auth-session"])
  ],
  dependencies: [
    // Copied here by `tauri-plugin`'s build step.
    .package(name: "Tauri", path: "../.tauri/tauri-api")
  ],
  targets: [
    .target(
      name: "tauri-plugin-auth-session",
      dependencies: [
        .byName(name: "Tauri")
      ],
      path: "Sources")
  ]
)
