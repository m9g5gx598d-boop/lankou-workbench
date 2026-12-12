#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ "$#" -ne 3 ]; then
  echo 'Usage: ./build-mac.sh /path/to/node-arm64 /path/to/node-x64 /path/to/node-LICENSE' >&2
  exit 1
fi

root="$(pwd)"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT HUP INT TERM
out="$root/dist"
app="$scratch/Lankou-工作台.app"
resources="$app/Contents/Resources"
bin="$app/Contents/MacOS"
mkdir -p "$bin" "$resources/Logos" "$out"
for arch in arm64 x86_64; do
    xcrun swiftc -target "$arch-apple-macosx14.0" -module-cache-path "$scratch/modules-$arch" \
        -parse-as-library Native.swift GitHubSkillCenter.swift -module-name PersonalWorkbench \
        -o "$scratch/PersonalWorkbench-$arch"
done
xcrun lipo -create "$scratch/PersonalWorkbench-arm64" "$scratch/PersonalWorkbench-x86_64" -output "$bin/PersonalWorkbench"
xcrun lipo -create "$1" "$2" -output "$bin/node"
cp "$3" "$resources/Node-LICENSE"
cp ../mobile-bridge.mjs ../bridge-runtime.mjs server.mjs Brand/LankouLogo.png Brand/AppIcon.icns Brand/intro.html Brand/PixelOffice*.png \
  Brand/OfficeSprite*.png Brand/ZodiacPet*.png "$resources/"
cp Brand/Logos/*.png "$resources/Logos/"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>PersonalWorkbench</string>
<key>CFBundleIdentifier</key><string>studio.lankou.community</string>
<key>CFBundleName</key><string>Lankou-工作台</string>
<key>CFBundleDisplayName</key><string>Lankou-工作台</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.3.2</string>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
codesign --force --sign - "$bin/node"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
ditto "$app" "$out/Lankou-工作台.app"
ln -s /Applications "$scratch/Applications"
mkdir -p "$scratch/payload"
mv "$app" "$scratch/Applications" "$scratch/payload/"
hdiutil create -ov -volname 'Lankou-工作台' -srcfolder "$scratch/payload" -format UDZO "$out/Lankou-Workbench-macOS-Universal.dmg"
hdiutil verify "$out/Lankou-Workbench-macOS-Universal.dmg"
