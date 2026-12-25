# Backspin

A music time machine for Spotify: browse by year and season, explore every song by the artists you like, and see your listening stats.

- `mobile/` is the React Native (Expo) app for Android and iPhone.
- `src/` is the web app.
- `shared/` holds the logic both use.

## What it does

- Spin a full-height wheel through every year since 1950, then pick a season and filter by genre, length, guests or songs you have not heard.
- See every song by the artists you like, including the ones they only guest on.
- Get listening stats: top artists, habits, streaks, milestones, team-ups and favourites you left behind.
- Build a temporary mixtape or save a playlist to Spotify.
- Turn on shuffle and shake the phone to change the song.
- Light and dark mode, animation and vibration throughout.

Playback goes through the Spotify app and needs Spotify Premium.

## Download

Get `backspin.apk` from the [latest release](https://github.com/Darkace01/backspin/releases/latest) and open it on your Android phone. You need Spotify Premium and the Spotify app. For now, the developer has to add your Spotify account before you can sign in.

## Mobile app

Copy `mobile/.env.example` to `mobile/.env` and put your Spotify Client ID in it before you build. Git ignores `.env`. Never put the Client Secret in this file: the app does not need it.

```
EXPO_PUBLIC_SPOTIFY_CLIENT_ID=your-client-id
```

Add `backspin://callback` to the redirect addresses in the Spotify dashboard. The app needs an installed build, because Expo Go cannot receive that address.

To install a build that can sign in on Android (needs a free Expo account):

```
npm run eas -- login
npm run build:android
```

Git ignores `.env`, so it is not uploaded. Add `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` to the preview environment with `npm run eas -- env:create` first.

Expo builds it online and gives you a link and QR code. Open it on the phone to install. The app then runs on its own, without your computer.

### Release on GitHub

Pushing app changes to `main` runs `.github/workflows/release.yml`, which tests the app, builds a signed APK and publishes a release. To start one yourself, open **Actions**, choose **Release Android app**, then **Run workflow**.

It needs one repository secret, `EXPO_TOKEN`: an access token from https://expo.dev/settings/access-tokens. The signing key and Client ID stay in your Expo account.

To name a new version, change `version` in `mobile/app.json`. Otherwise the release gets a build number, such as `v1.1.0-build.7`.

### Build the APK on Windows without Expo

Windows path limits break the build in a deep folder, so copy `mobile/` and `shared/` side by side into a short folder such as `C:\bs`, then:

```
cd C:\bs\mobile
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease bundleRelease "-Pexpo.android.cmakeObjectPathMax=0" "-PreactNativeArchitectures=arm64-v8a"
```

The APK is written to `app\build\outputs\apk\release` and the AAB to `app\build\outputs\bundle\release`. Both are signed with the debug key: the APK is for your own phones, and the AAB needs your own upload key before the Play Store accepts it.

To sign the AAB for the Play Store, copy it to `builds\backspin.aab` and run this from the project folder:

```
powershell -ExecutionPolicy Bypass -File mobile\scripts\sign.ps1
```

The first run creates your upload key in your home folder and asks you to choose a password. Back up both, and never commit the key. Upload `builds\backspin-play.aab`.

For iPhone, run `npm run eas -- build --platform ios --profile preview` (needs a paid Apple Developer account).

Use these scripts rather than `eas` directly: they include the `shared/` folder in the upload.


The phone app controls playback in the Spotify app, so Spotify must be installed and you need Premium.

## Web app

```
npm install
npm run dev
```

Open http://127.0.0.1:5173 (Spotify does not accept `localhost`). Its redirect address is `http://127.0.0.1:5173/callback`.

## Connect Spotify

1. Create an app at https://developer.spotify.com/dashboard. The app owner needs Spotify Premium.
2. Add the redirect address for each app you use.
3. Tick Web API and Web Playback SDK.
4. Paste the Client ID into the welcome screen. The Client Secret is never needed.

Up to five other people can use it once you add them under User Management in the dashboard.

## Know the limits

- Spotify shares only the last 50 plays. Backspin checks while it is open. Import your extended streaming history in Settings for everything else.
- Spotify search returns 10 songs per request, so year and season results load in small batches.
- Many older songs only have a release year, so they can't be placed in a season.
- All data stays on the device. Disconnecting deletes it.
- Spotify's developer policy restricts usage statistics, stored data and commercial playback. Read it before making this public.

## Test

```
npm test
npm run build
cd mobile && npm run typecheck
```
