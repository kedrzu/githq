// swift-tools-version:5.9

import PackageDescription

let package = Package(
  name: "tauri-plugin-web-view-keyboard",
  platforms: [
    // The app's minimum (`tauri.ios.conf.json`).
    .iOS("17.4")
  ],
  products: [
    .library(
      name: "tauri-plugin-web-view-keyboard",
      type: .static,
      targets: ["tauri-plugin-web-view-keyboard"])
  ],
  dependencies: [
    // Copied here by `tauri-plugin`'s build step.
    .package(name: "Tauri", path: "../.tauri/tauri-api")
  ],
  targets: [
    .target(
      name: "tauri-plugin-web-view-keyboard",
      dependencies: [
        .byName(name: "Tauri")
      ],
      path: "Sources")
  ]
)
