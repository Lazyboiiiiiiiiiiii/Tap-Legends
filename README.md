# Tap Legends: Pixel Realms

A portrait-mode Expo / React Native idle RPG prototype for iOS and Android.

## Included
- Battle loop, bosses every 10 stages, gold and gems
- Recruitable and upgradeable heroes
- Randomized hero summons
- Weapon and armor upgrades, pet companion
- Multiple worlds, dungeon floors, quests, ascension
- Local save data using AsyncStorage
- Offline gold calculation on next launch (up to 8 hours)

## Run it on your phone (quick preview)
1. Install Node.js LTS on a computer.
2. Install Expo tooling: `npm install`
3. Start the development server: `npx expo start`
4. Install **Expo Go** on your iPhone or Android phone.
5. Scan the QR code shown by Expo while your phone and computer are on the same Wi-Fi network.

## Build an installable app
Install EAS CLI and sign in:
```bash
npm install -g eas-cli
eas login
eas build:configure
```

For an Android installable preview:
```bash
eas build --platform android --profile preview
```

For an iOS build:
```bash
eas build --platform ios --profile production
```

iOS distribution and App Store submission require an Apple Developer Program membership, an app-specific bundle identifier, app icons/screenshots, privacy disclosures, and App Store Connect setup. Android publishing requires a Google Play developer account and store listing. EAS Build will guide you through signing credentials.

## Before publishing
- Replace `com.example.taplegendspixelrealms` in `app.json` with a bundle/package ID you own.
- Add original app icon, splash screen, screenshots, and store description.
- Review game balance, accessibility, privacy policy, age rating, and monetization disclosures.
- Test on real devices and fix any issues found by store review.
- This is a playable starter project, not a signed IPA/APK and not yet submitted to either store.

## Save data
Progress is stored locally on the device. It is not cloud-synced or transferable between devices in this starter build.
