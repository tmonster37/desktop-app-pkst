# Day 35.2 — Windows Desktop Final Release Report

- **Product Name**: `MAIN Smart Parking Preview` (`vn.parking.desktop.preview`)
- **Version**: `1.0.1-preview.35.2`
- **Build Configuration**: `desktop/electron-builder.day35.2.yml` (extending `desktop/electron-builder.yml`)
- **Output Directory**: `desktop/release/day35.2/`
- **Isolated Runtime User-Data**: `.runtime/desktop-preview352` (does not overwrite stable user profile)
- **Code Signing**: Not signed (`no code signing certificate configured` — tracked in `14-production-backlog.md`)

## 1. Release Artifacts & SHA-256 Checksums (`desktop/release/day35.2/SHA256SUMS.txt`)
| Artifact | Size (Bytes) | SHA-256 |
|---|---|---|
| `MAIN-Smart-Parking-Setup-1.0.1-preview.35.2-x64.exe` (NSIS Installer) | `128,005,545` (~122.1 MB) | `14ab9f913370058df0053c17913ef9b35a6071d2a58272a04fcf618ee3bfcc11` |
| `MAIN-Smart-Parking-Portable-1.0.1-preview.35.2-x64.exe` (Portable x64) | `114,761,412` (~109.4 MB) | `feac6a7aebe14e5bdd826257f31145bf44a37a8ab6807b0c19fb62b4469f1fd1` |
| `win-unpacked/MainSmartParking.exe` (Unpacked Executable) | `247,796,224` (~236.3 MB) | `3d05c085f9f04880dc5920d1052051525a504beca827648a86d885526c8c2f95` |

## 2. Packaging Hygiene & Verification
- ASAR bundling enabled (`asar: true`), source maps excluded (`!out/**/*.map`), zero `.env`, `.runtime`, test credentials, or device keys bundled.
- Unpacked executable launched on Windows (`PID 24312`, `MainWindowTitle: MAIN Smart Parking`, `MainWindowHandle: 35850720`, total multi-process working set `411.3 MB`) against `http://127.0.0.1:18300` without `npm dev` server.
- Clean VM NSIS installer/uninstaller test remains `BLOCKED (NO CLEAN VM)` and recorded transparently.
