# macOS signing and notarization

Public macOS releases must be signed with a Developer ID Application certificate, submitted to Apple’s notary service, and stapled. Without those steps, Gatekeeper can report the downloaded application as damaged even when the DMG itself downloaded correctly.

## Prerequisites

1. Join the Apple Developer Program.
2. Create a **Developer ID Application** certificate for direct distribution.
3. Export the certificate and private key from Keychain Access as a password-protected `.p12` file.
4. Create an App Store Connect API key with Developer access and download its `.p8` file.

## GitHub Actions secrets

Add these repository secrets under **Settings → Secrets and variables → Actions**:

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

The release workflow maps those secrets to the environment variables supported by electron-builder. Every Mac job fails before packaging when a secret is missing, including manual workflow runs, so an unsigned DMG cannot be mistaken for a public-ready artifact.

## Verification performed by CI

For tagged releases, CI runs:

```bash
codesign --verify --deep --strict --verbose=2 IMGer.app
spctl --assess --verbose=2 --type execute IMGer.app
xcrun stapler validate IMGer.app
```

Only after those checks and the packaged-media smoke test pass are artifacts attached to the draft release.

## Replacing the affected release

Release `v1.1.6` used application version `1.1.2` and was not signed or notarized. Do not reuse that tag. Configure the secrets, prepare version `1.1.7`, and push tag `v1.1.7`. Once CI succeeds, publish the generated draft release and mark `v1.1.6` as a pre-release or remove its unsigned Mac assets.

References: [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution), [electron-builder macOS signing](https://www.electron.build/docs/features/code-signing/code-signing-mac/), and [electron-builder notarization](https://www.electron.build/docs/notarization/).
