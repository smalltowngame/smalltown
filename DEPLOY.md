# Small Town — Guía de Deploy (Web + OTA + Android + iOS)

## 1. Web + PWA + Manifiesto OTA (Cloudflare Pages + D1)

`cloudflare/build.sh` genera **dos bundles** en un solo paso:
- `cloudflare/dist/` → Web/PWA en **`https://smltown.pages.dev/`** (rutas API relativas).
- `cloudflare/dist/ota/bundle-<version>.zip` + `cloudflare/dist/ota/latest.json` → bundle nativo OTA (apuntando a `https://smltown.pages.dev`, con checksum SHA-256).

```bash
bash cloudflare/build.sh
cd cloudflare && npx -y wrangler@latest pages deploy dist --project-name=smltown --branch=main
```

Si es una base D1 nueva desde cero, aplica primero `cloudflare/schema.sql` con `wrangler d1 execute` y actualiza `database_id` en `cloudflare/wrangler.toml`.

---

## 2. OTA Self-Hosted gratis (`@capgo/capacitor-updater`)

- Configurado en `web/capacitor.config.ts` (`autoUpdate: false`, `statsUrl: ''`) y `web/src/utils/ota.ts`.
- En arranque y al volver de segundo plano, la app comprueba `https://smltown.pages.dev/ota/latest.json`.
- Si hay una versión nueva, descarga el `.zip`, valida el SHA-256 y la deja en cola (`CapacitorUpdater.next`) para aplicarla al siguiente cambio de app o reinicio (sin cortar partidas activas y manteniendo arranque offline local).
- **Importante:** la primera versión enviada a Google Play (`versionCode 1`, `2.0.0`) se compiló antes de añadir `@capgo/capacitor-updater`. El plugin entra en vigor a partir del próximo `.aab` nativo (`versionCode 2`, p. ej. `2.1.0`). A partir de ese build, los cambios de UI/JS se actualizan solos desplegando en Cloudflare Pages.

---

## 3. Android (`.aab` local + Google Play API)

Compilar y firmar localmente (requiere Java 21 + Android SDK 36 + `web/android/key.properties`, todo ya configurado localmente y gitignored):

```bash
cd web
npm run build:android
cd android && ./gradlew bundleRelease --no-daemon
```

Salida: `web/android/app/build/outputs/bundle/release/app-release.aab` (`town.sml.app`, `minSdkVersion 24`, `targetSdkVersion 36`, Play App Signing activado en Coreada).

Para subir cambios de ficha/imágenes o futuros `.aab` sin navegador, la service account `play-deployer@routinehero.iam.gserviceaccount.com` ya tiene permisos sobre todas las apps de **Coreada** (`8894344220133815790`).

*(Antes de subir una nueva versión nativa a Play Store, incrementa `versionCode` y `versionName` en `web/android/app/build.gradle`.)*

---

## 4. iOS en la nube desde Linux (GitHub Actions o Codemagic)

EAS Build / EAS Update solo sirven para Expo/React Native; para **Capacitor** hay dos workflows listos:

- **GitHub Actions:** `.github/workflows/ios-build.yml` (`workflow_dispatch`, runner `macos-15`).
  - Por defecto hace build de simulador sin firma para verificar compilación.
  - Con `upload_testflight: true` archiva y sube a TestFlight usando los secrets `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_API_KEY_BASE64` (el `.p8` en base64) y `APPLE_TEAM_ID`.
- **Codemagic:** `codemagic.yaml` (workflow `smalltown-ios`, `mac_mini_m2` con minutos gratuitos mensuales).
  - Conecta la integración `app_store_connect` en el panel de Codemagic reutilizando tu clave `.p8` de App Store Connect.
