# macOS distribution

IMGer supports two macOS distribution modes:

1. **Developer ID signed and notarized** when all Apple credentials are available.
2. **Unsigned community build** when credentials are unavailable.

The unsigned mode ad-hoc signs the app (`identity: "-"`) and disables Hardened Runtime. Apple silicon refuses to run code with no signature at all, and ad-hoc signing with Hardened Runtime would make library validation reject the pre-signed Electron framework. Ad-hoc signing is not a Developer ID signature, so Gatekeeper still requires Open Anyway.

## User installation

Signed and notarized builds should open normally after being copied to Applications.

For an unsigned build downloaded from this repository:

1. Move `IMGer.app` to Applications and try to open it once.
2. Open **System Settings > Privacy & Security**.
3. Scroll to Security and choose **Open Anyway** for IMGer.
4. Confirm with your Mac login password.

Only approve a build downloaded from the official IMGer GitHub release page. Do not disable Gatekeeper globally.

## Signed release prerequisites

1. Join the Apple Developer Program.
2. Create a **Developer ID Application** certificate for direct distribution.
3. Export the certificate and private key from Keychain Access as a password-protected `.p12` file.
4. Create an App Store Connect API key with Developer access and download its `.p8` file.

## GitHub Actions secrets

Add these repository secrets under **Settings > Secrets and variables > Actions**:

| Secret | Value |
| --- | --- |
| `MAC_CSC_LINK` | Base64-encoded `.p12` Developer ID certificate |
| `MAC_CSC_KEY_PASSWORD` | Password used when exporting the `.p12` |
| `APPLE_API_KEY` | Base64-encoded App Store Connect `.p8` key |
| `APPLE_API_KEY_ID` | App Store Connect key ID |
| `APPLE_API_ISSUER` | App Store Connect issuer ID |

PowerShell examples for encoding files without printing their contents:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('DeveloperID.p12')) | Set-Clipboard
[Convert]::ToBase64String([IO.File]::ReadAllBytes('AuthKey_KEYID.p8')) | Set-Clipboard
```

When all five secrets exist, the release workflow signs, notarizes, and verifies the Mac app. If any secret is missing, CI emits a warning and uses the explicit unsigned scripts.

## Verification performed for signed builds

```bash
codesign --verify --deep --strict --verbose=2 IMGer.app
spctl --assess --verbose=2 --type execute IMGer.app
xcrun stapler validate IMGer.app
```

Every build also runs the packaged media smoke test before its artifacts are uploaded.

References: [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution), [Apple Open Anyway](https://support.apple.com/en-us/102445), [electron-builder macOS](https://www.electron.build/mac/).
