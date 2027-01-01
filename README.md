# 🗺️ TraceMap

**Visualize your adventures on the map**

[![License: MIT](https://img.shields.io/badge/License-MIT-orange.svg)](https://opensource.org/licenses/MIT)
[![Expo](https://img.shields.io/badge/Expo-000020?style=flat&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white)](https://supabase.com/)

> **TraceMap** is a personal activity tracking app for runners and cyclists. Unlike Strava, TraceMap focuses on **stunning map visualizations** — every activity becomes a visual masterpiece.

---

## ✨ Features

### 🗺️ Maps
- **All your routes on one map**, one colour per activity; tap a trace to open it
- **Heatmap** of the places you go most
- **Tilted view** (perspective only: there is no 3D terrain)
- **Replay** that moves along the route on the map, with speed, elevation and heart rate

### 📊 Activity analytics
- Distance, duration, elevation gain, speed, heart rate
- Elevation profile, speed chart, heart rate zones and evolution
- Splits per kilometre or mile

### 📅 Calendar and trends
- Month calendar of your activities
- This month against the previous one, and distance over six months
- Date filter on the feed and the map: everything, 7, 30 or 90 days, or two dates

### 📁 Recording, import, export
- GPS recording with pause and resume, which keeps running with the screen off (with a notification)
- GPX import, with the activity type read from the file
- Rename, change the type, delete
- Export to GPX or TCX

### 🌍 Languages
- English and French, following the phone's language or chosen in the profile

### 🔐 Privacy
- No social network, no data sharing
- Email and password accounts, Supabase Row Level Security

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** 22.13+
- **Docker** (local Supabase database)
- **Android Studio** (SDK, and a phone or an emulator)
- A free [MapTiler](https://www.maptiler.com/) key

The app uses native modules (MapLibre), so it does not run in Expo Go.

### Installation

```bash
git clone https://github.com/Roromainn/TraceMap.git
cd TraceMap
npm install
cp .env.example .env
```

Fill in `.env`:

```env
EXPO_PUBLIC_MAPTILER_TOKEN=your-maptiler-token
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_ANON_KEY=key-shown-by-npx-supabase-status
```

### Run

```bash
npm run db        # starts Supabase and forwards it to the Android device
npm run android   # builds and installs the app
```

After pulling new database changes, apply them with `npx supabase migration up`.

### Windows: long paths

The build can fail with `ninja: error: mkdir(...)` because the `ninja` shipped with the Android SDK (1.10) cannot create paths longer than 260 characters. Download [ninja 1.12 or later](https://github.com/ninja-build/ninja/releases), then save this as `ninja.gradle` outside the repository, with your own path:

```groovy
allprojects { p ->
  p.afterEvaluate {
    def android = p.extensions.findByName('android')
    if (android != null) {
      android.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_MAKE_PROGRAM=C:/tools/ninja/ninja.exe'
    }
  }
}
```

Build with it from the `android/` folder, then install the APK:

```powershell
./gradlew assembleDebug --init-script C:/tools/ninja.gradle
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

A debug build loads its code from Metro: start it from the repository root with `npm start`, and run `adb reverse tcp:8081 tcp:8081`.

### Tests

```bash
npm test -- --coverage
npx tsc --noEmit
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| App | Expo, React Native, TypeScript |
| Maps | MapLibre Native, MapTiler outdoor style |
| Backend | Supabase (PostgreSQL, Auth) |
| State | Zustand |
| Charts | Victory Native |
| GPX parsing | `fast-xml-parser` |

---

## 📂 Project Structure

```
src/
├── app/            # Screens (Expo Router): auth, tabs (feed, map, record, stats, profile), activity detail
├── components/     # map/, activity/, auth/, ui/
├── services/       # Supabase, activities, GPS tracking, GPX parsing, export
├── stores/         # Zustand stores
├── utils/          # Units, formats, analysis, trends, date filter
└── __tests__/
supabase/migrations/   # Database schema
docs/superpowers/      # Design spec and plan
```

The database has two tables, `activities` and `activity_points`; see `supabase/migrations/`.

---

## 🎯 Roadmap

### ✅ Done
- [x] Recording, GPX import, export to GPX/TCX
- [x] Activity editing and deletion
- [x] Trace map, heatmap, animated replay
- [x] Charts, splits, heart rate analysis
- [x] Calendar, trends, date filter
- [x] Unit preferences (min/km, km/h, min/mile, mph)

### 📅 Not done
- [ ] 3D terrain (MapLibre Native has no terrain layer)
- [ ] Google sign-in (needs OAuth credentials)
- [ ] Garmin Connect sync (needs Garmin developer access)
- [ ] Offline maps

---

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/amazing-feature`)
3. **Commit your changes** (`git commit -m 'Add amazing feature'`)
4. **Push to the branch** (`git push origin feature/amazing-feature`)
5. **Open a Pull Request**

### Development Guidelines

- **TypeScript** — All code must be typed
- **Tests** — Every function is covered by a test (enforced by CI)
- **Performance** — Optimize for large activities (5000+ points)
- **Privacy** — Never share user data

---

## 📝 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

```
Copyright (c) 2026 TraceMap

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software...
```

---

## 🙏 Acknowledgments

- **[MapLibre](https://maplibre.org/)** — Open-source mapping library
- **[MapTiler](https://www.maptiler.com/)** — Beautiful map tiles
- **[Supabase](https://supabase.com/)** — Open-source Firebase alternative
- **[Expo](https://expo.dev/)** — React Native development platform
- **[Victory Native](https://commerce.nearform.com/open-source/victory-native/)** — Data visualization

---

## 📬 Contact

- **Project Link:** [https://github.com/Roromainn/TraceMap](https://github.com/Roromainn/TraceMap)
- **Issues:** [GitHub Issues](https://github.com/Roromainn/TraceMap/issues)

---

<div align="center">

**Made with ❤️ for runners and cyclists**

[⬆️ Back to top](#-tracemap)

</div>
