# ◆ SITH SANCTUM

**[Download SITH-SANCTUM.apk](https://github.com/apotheon369-lang/sith-sanctum/releases/latest/download/SITH-SANCTUM.apk)** (Android 7 or newer). All Sith apps: https://apotheon369-lang.github.io/sith-os/

A neon markdown notes app for Android. Notes are plain `.md` files in `Documents/SITH SANCTUM`, so any app (or Linux) can read them.

The app is a WebView (`app/assets`: marked, DOMPurify, highlight.js, a library of fonts) with a small Java bridge for files (`app/java`).

## Build

No Gradle and no aapt2: `tools/apkres.py` writes the binary manifest and resources itself.
Needs JDK 17, python-pillow and `~/android-sdk/{android-34/android.jar, android-14/lib/d8.jar, android-14/lib/apksigner.jar}`.

```
VCODE=2 VNAME=1.1 ./build.sh   # → dist/SITH-SANCTUM.apk
```
