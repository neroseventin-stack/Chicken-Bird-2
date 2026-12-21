# Android APK build

This repository is a Vite + React web game wrapped with Capacitor.

## Automatic debug APK

A GitHub Actions workflow builds an installable **debug APK** after relevant pushes to `main`, or when manually started from the Actions tab:

1. Open the repository on GitHub.
2. Select **Actions** → **Build Android APK**.
3. Select **Run workflow** if needed.
4. Open the completed run and download the `flying-chicken-debug-apk` artifact.

The debug APK is suitable for device testing. It is not the signed release artifact intended for publishing on Cafe Bazaar.

## Release signing

For publishing, create and retain your own Android upload/release keystore in a secure place. Never commit the keystore or its passwords to this repository, and never send them in chat. Configure the signing workflow with GitHub Actions secrets only after a separate release-signing workflow has been reviewed and added.

The Android application ID is `com.neroseventin.chickenbird`. Keep it unchanged after publishing, because app updates must use the same application ID and signing identity.
