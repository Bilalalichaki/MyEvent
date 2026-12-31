#!/usr/bin/env bash
# GitHub Actions is script ko chalata hai: web files se Android APK banata hai.
set -euo pipefail

rm -rf www && mkdir www
cp index.html app.js theme-init.js style.css manifest.json firebase-config.js www/
cp -r js www/
cp -r fonts www/
cp -r img www/
echo "window.APP_BUILD=${GITHUB_RUN_NUMBER:-0};" > www/version.js

cat > capacitor.config.json <<'EOF'
{
  "appId": "com.bilal.myevent",
  "appName": "MyEvent",
  "webDir": "www",
  "backgroundColor": "#f6f5f0",
  "android": { "allowMixedContent": false, "webContentsDebuggingEnabled": false },
  "plugins": {
    "LocalNotifications": { "smallIcon": "ic_stat_myevent", "iconColor": "#0f766e" }
  }
}
EOF

npm init -y >/dev/null
npm i @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7 \
      @capacitor/local-notifications@7 @capacitor/app@7 @capacitor/status-bar@7 \
      @capacitor-community/contacts@7 @ebarooni/capacitor-calendar@7.5.0 \
      @capacitor/share@7 @capacitor/filesystem@7

# Push (FCM): sirf tab jab google-services.json repo mein ho (warna plugin hi nahi lagta, app crash nahi hoti)
if [ -f google-services.json ]; then npm i @capacitor/push-notifications@7; fi

# Firebase ko app ke andar bundle karo (internet se load nahi hota, is liye app tez khulti hai)
(
  npm i firebase@10.12.2 esbuild
  cat > fb-entry.js <<'EOF'
export * as app from 'firebase/app';
export * as auth from 'firebase/auth';
export * as firestore from 'firebase/firestore';
export * as functions from 'firebase/functions';
EOF
  npx esbuild fb-entry.js --bundle --format=esm --minify --outfile=www/fb.js
) || echo "Firebase bundle skip ho gaya (app internet se load kare gi)"

# JS ko bundle + minify + obfuscate karo (source code APK mein plain-text na rahe, Android 8+ par bhi tez chale)
(
  npm i javascript-obfuscator
  npx esbuild app.js --bundle --minify --drop:console --target=es2017 --format=esm --external:./fb.js --external:../fb.js --outfile=www/app.raw.js
  npx javascript-obfuscator www/app.raw.js --output www/app.bundle.js \
    --compact true \
    --identifier-names-generator hexadecimal \
    --string-array true \
    --string-array-encoding base64 \
    --disable-console-output true \
    --control-flow-flattening false \
    --dead-code-injection false
  rm -f www/app.raw.js www/app.js
  rm -rf www/js
  sed -i 's#<script type="module" src="app.js"></script>#<script type="module" src="app.bundle.js"></script>#' www/index.html
) || (
  for f in www/app.js www/js/*.js; do
    npx esbuild "$f" --minify --target=es2017 --format=esm --allow-overwrite --outfile="$f"
  done
) || echo "JS minify skip ho gaya"

npx cap add android

# App ke andar update download/install karne wala native hissa
J=android/app/src/main/java/com/bilal/myevent
cp ApkUpdaterPlugin.java MainActivity.java "$J/"

# Status bar notification ka chhota icon (calendar-tick), warning wala icon nahi
mkdir -p android/app/src/main/res/drawable
cat > android/app/src/main/res/drawable/ic_stat_myevent.xml <<'XML'
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF" android:pathData="M16.53,11.06L15.47,10l-4.88,4.88l-2.12,-2.12l-1.06,1.06L10.59,17l5.94,-5.94zM19,4h-1V2h-2v2H8V2H6v2H5c-1.11,0 -1.99,0.9 -1.99,2L3,20c0,1.1 0.89,2 2,2h14c1.1,0 2,-0.9 2,-2V6c0,-1.1 -0.9,-2 -2,-2zM19,20H5V9h14v11z"/>
</vector>
XML

# Notification, alarm aur contacts ki permissions + FCM default notification channel/icon
M=android/app/src/main/AndroidManifest.xml
for p in POST_NOTIFICATIONS USE_EXACT_ALARM SCHEDULE_EXACT_ALARM VIBRATE RECEIVE_BOOT_COMPLETED WAKE_LOCK READ_CONTACTS WRITE_CONTACTS REQUEST_INSTALL_PACKAGES REQUEST_IGNORE_BATTERY_OPTIMIZATIONS READ_CALENDAR WRITE_CALENDAR; do
  if ! grep -q "android.permission.$p" "$M"; then
    sed -i "s#<application#<uses-permission android:name=\"android.permission.$p\" />\n    <application#" "$M"
  fi
done
if ! grep -q "com.whatsapp" "$M"; then
  sed -i "s#<application#<queries><package android:name=\"com.whatsapp\" /><package android:name=\"com.whatsapp.w4b\" /></queries>\n    <application#" "$M"
fi
if ! grep -q "default_notification_channel_id" "$M"; then
  sed -i "s#</application>#    <meta-data android:name=\"com.google.firebase.messaging.default_notification_channel_id\" android:value=\"events_chime_v4\" />\n        <meta-data android:name=\"com.google.firebase.messaging.default_notification_icon\" android:resource=\"@drawable/ic_stat_myevent\" />\n    </application>#" "$M"
fi

# Notification awaaz (4 tones): agar ye step fail ho to default awaaz chalti hai
(
  mkdir -p android/app/src/main/res/raw
  python3 make_tone.py android/app/src/main/res/raw
) || echo "Tone step skip ho gaya"

# App icon (agar ye step fail ho to bhi APK ban jaye gi)
(
  python3 -c "import PIL" 2>/dev/null || pip install -q pillow --break-system-packages
  python3 make_logo.py
  npx --yes @capacitor/assets@3 generate --android
) || echo "Icon step skip ho gaya"

if [ -f google-services.json ]; then cp google-services.json android/app/google-services.json; echo "FCM: google-services.json laga diya"; else echo "FCM: google-services.json nahi mili, push band"; fi
npx cap sync android

# Har build ek hi key se sign ho aur versionCode barhe, taake nayi APK purani par update ho jaye
G=android/app/build.gradle
sed -i "s/versionCode [0-9]*/versionCode ${GITHUB_RUN_NUMBER:-1}/; s/versionName \"[^\"]*\"/versionName \"4.0.${GITHUB_RUN_NUMBER:-0}\"/" "$G"
# Signing key sirf GitHub Secrets (KEYSTORE_B64 + KS_PASS) se aati hai. Secrets na hon to build fail (kamzor fallback key nahi)
if [ -z "${KEYSTORE_B64:-}" ] || [ -z "${KS_PASS:-}" ]; then
  echo "ERROR: KEYSTORE_B64 / KS_PASS secrets set nahi hain. Build band." >&2
  exit 1
fi
echo "$KEYSTORE_B64" | base64 -d > myevent.keystore
KSP="$KS_PASS"
echo "Signing: secret key"
sed -i "0,/^android {/s//android {\n    signingConfigs {\n        debug {\n            storeFile file('..\/..\/myevent.keystore')\n            storePassword '${KSP}'\n            keyAlias 'myevent'\n            keyPassword '${KSP}'\n        }\n    }/" "$G"
# Security: APK debuggable na ho (adb se data nikalna band), aur Android auto-backup band
sed -i "0,/^android {/s//android {\n    buildTypes {\n        debug {\n            debuggable false\n        }\n    }/" "$G"
sed -i 's/android:allowBackup="true"/android:allowBackup="false"/' "$M"
# Security: asli signing certificate ka SHA-256 app mein daalo (badli hui APK band ho jati hai). Na mile to ye check skip.
KT=$(keytool -list -v -keystore myevent.keystore -alias myevent -storepass "$KSP" 2>/dev/null) || KT=""
CERT=$(printf '%s\n' "$KT" | sed -n 's/.*SHA256: *//p' | head -n1) || CERT=""
if [ -n "$CERT" ]; then sed -i "s/__CERT_SHA256__/$CERT/" "$J/MainActivity.java"; echo "Security: certificate check lag gaya"; else echo "ERROR: certificate nahi mila (keystore/password check karo). Build band." >&2; exit 1; fi
grep -q "play-services-auth" "$G" || sed -i "0,/^dependencies {/s//dependencies {\n    implementation 'com.google.android.gms:play-services-auth:21.2.0'/" "$G"
grep -q "androidx.biometric:biometric" "$G" || sed -i "0,/^dependencies {/s//dependencies {\n    implementation 'androidx.biometric:biometric:1.1.0'/" "$G"
grep -n "versionCode\|storeFile" "$G"

# Maven Central 429 rate-limit se bachne ke liye Google Maven mirror pehle lagao
sed -i 's#mavenCentral()#maven { url "https://maven-central.storage-download.googleapis.com/maven2" }\n        mavenCentral()#g' android/build.gradle

cd android
chmod +x gradlew
./gradlew assembleDebug --max-workers=2 || (sleep 10 && ./gradlew assembleDebug --max-workers=2)
