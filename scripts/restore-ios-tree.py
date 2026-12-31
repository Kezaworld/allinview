#!/usr/bin/env python3
"""Restore the iOS tree flattened by GitHub web uploads.

On GitHub main the iOS native files (Podfile, AppDelegate.swift,
AllinViewStoreKit.swift, Info.plist, storyboards, asset catalog) were
uploaded flat at the repo root; only ios/App/App.xcodeproj/project.pbxproj
landed at its correct path. `npx cap sync ios` then dies reading
ios/App/Podfile, and Xcode cannot find the Swift/plist/storyboard files
the pbxproj references.

Run BEFORE `npx cap sync ios` (wired into both iOS Codemagic workflows).
Idempotent and non-destructive: copies each flattened root file to its
correct ios/ path only when the destination is missing; never overwrites
a file already in place, never deletes the root copies. Contents.json
files and the Podfile have exact embedded fallbacks, so the build also
works if the root copies are later cleaned up. Fails loudly listing any
required file it could not restore.
"""
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# destination (repo-relative) -> flattened root filename on GitHub main
COPIES = {
    "ios/App/Podfile": "Podfile",
    "ios/App/App/AppDelegate.swift": "AppDelegate.swift",
    "ios/App/App/AllinViewStoreKit.swift": "AllinViewStoreKit.swift",
    "ios/App/App/Info.plist": "Info.plist",
    "ios/App/App/Base.lproj/Main.storyboard": "Main.storyboard",
    "ios/App/App/Base.lproj/LaunchScreen.storyboard": "LaunchScreen.storyboard",
    "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png": "AppIcon-512@2x.png",
    "ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png": "splash-2732x2732.png",
    "ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-1.png": "splash-2732x2732-1.png",
    "ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-2.png": "splash-2732x2732-2.png",
    "ios/App/App.xcworkspace/xcshareddata/IDEWorkspaceChecks.plist": "IDEWorkspaceChecks.plist",
}

# Exact small text files, generated when missing (the three root
# Contents*.json uploads are ambiguous by name, so do not guess from them).
GENERATED = {
    "ios/.gitignore": (
        "App/build\nApp/Pods\nApp/output\nApp/App/public\nDerivedData\n"
        "xcuserdata\n\n# Cordova plugins for Capacitor\n"
        "capacitor-cordova-ios-plugins\n\n# Generated Config files\n"
        "App/App/capacitor.config.json\nApp/App/config.xml\n"
    ),
    "ios/App/App/Assets.xcassets/Contents.json": (
        '{\n  "info" : {\n    "version" : 1,\n    "author" : "xcode"\n  }\n}\n'
    ),
    "ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json": (
        '{\n  "images" : [\n    {\n      "filename" : "AppIcon-512@2x.png",\n'
        '      "idiom" : "universal",\n      "platform" : "ios",\n'
        '      "size" : "1024x1024"\n    }\n  ],\n  "info" : {\n'
        '    "author" : "xcode",\n    "version" : 1\n  }\n}\n'
    ),
    "ios/App/App/Assets.xcassets/Splash.imageset/Contents.json": (
        '{\n  "images" : [\n    {\n      "idiom" : "universal",\n'
        '      "filename" : "splash-2732x2732-2.png",\n      "scale" : "1x"\n'
        '    },\n    {\n      "idiom" : "universal",\n'
        '      "filename" : "splash-2732x2732-1.png",\n      "scale" : "2x"\n'
        '    },\n    {\n      "idiom" : "universal",\n'
        '      "filename" : "splash-2732x2732.png",\n      "scale" : "3x"\n'
        '    }\n  ],\n  "info" : {\n    "version" : 1,\n'
        '    "author" : "xcode"\n  }\n}\n'
    ),
    # Fallback only if the root Podfile copy is ever removed; identical to
    # ios/App/Podfile (cap sync rewrites the capacitor_pods block itself).
    "ios/App/Podfile": (
        "require_relative '../../node_modules/@capacitor/ios/scripts/pods_helpers'\n\n"
        "platform :ios, '14.0'\nuse_frameworks!\n\n"
        "# workaround to avoid Xcode caching of Pods that requires\n"
        "# Product -> Clean Build Folder after new Cordova plugins installed\n"
        "# Requires CocoaPods 1.6 or newer\n"
        "install! 'cocoapods', :disable_input_output_paths => true\n\n"
        "def capacitor_pods\n"
        "  pod 'Capacitor', :path => '../../node_modules/@capacitor/ios'\n"
        "  pod 'CapacitorCordova', :path => '../../node_modules/@capacitor/ios'\n"
        "  pod 'CapacitorLocalNotifications', :path => '../../node_modules/@capacitor/local-notifications'\n"
        "  pod 'CapacitorPreferences', :path => '../../node_modules/@capacitor/preferences'\n"
        "end\n\ntarget 'App' do\n  capacitor_pods\n  # Add your Pods here\nend\n\n"
        "post_install do |installer|\n  assertDeploymentTarget(installer)\nend\n"
    ),
}


def main() -> int:
    restored, present, missing = [], [], []
    for dest_rel, src_name in COPIES.items():
        dest = ROOT / dest_rel
        if dest.exists():
            present.append(dest_rel)
            continue
        src = ROOT / src_name
        if src.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dest)
            restored.append(f"{src_name} -> {dest_rel}")
        elif dest_rel in GENERATED:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(GENERATED[dest_rel])
            restored.append(f"(generated) -> {dest_rel}")
        else:
            missing.append(dest_rel)
    for dest_rel, content in GENERATED.items():
        dest = ROOT / dest_rel
        if dest.exists():
            if dest_rel not in present:
                present.append(dest_rel)
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(content)
        restored.append(f"(generated) -> {dest_rel}")

    for line in restored:
        print("restored:", line)
    print(f"iOS tree: {len(present)} already in place, {len(restored)} restored.")
    if missing:
        print("ERROR: could not restore (no flattened root copy found):", file=sys.stderr)
        for path in missing:
            print("  MISSING", path, file=sys.stderr)
        return 1
    # Hard requirements for cap sync + Xcode archive.
    for required in ("ios/App/Podfile", "ios/App/App/AppDelegate.swift",
                     "ios/App/App/AllinViewStoreKit.swift", "ios/App/App/Info.plist",
                     "ios/App/App.xcodeproj/project.pbxproj"):
        if not (ROOT / required).exists():
            print(f"ERROR: required file still missing: {required}", file=sys.stderr)
            return 1
    print("iOS tree OK: Podfile, AppDelegate, StoreKit, Info.plist, pbxproj present.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
