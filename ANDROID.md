# Noor Android APK

Noor is a Vite/React PWA using the existing Supabase project. Capacitor is configured with package id `com.noor.islamicplatform` and the official website URL. The generated Android project is in `android/`.

## Build a signed release

1. Install Android Studio and an Android SDK (this environment does not include the SDK).
2. Create a private signing keystore and configure Gradle signing locally; never commit the keystore or passwords.
3. Run `npm run build` and `npx cap sync android`.
4. Open `android/` in Android Studio and build a signed release APK, or run `cd android && ./gradlew assembleRelease` after signing is configured.
5. Upload the APK to an HTTPS location you control and set `VITE_ANDROID_APK_URL` in Vercel, then redeploy. The website keeps the button disabled until this variable is present, so no fake download link is shown.

The Android app uses the same website and Supabase project; no service-role key is included.
