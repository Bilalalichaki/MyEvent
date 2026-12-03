#!/usr/bin/env bash
# GitHub Actions is script ko chalata hai: web files se Android APK banata hai.
set -euo pipefail

rm -rf www && mkdir www
cp index.html app.js style.css manifest.json firebase-config.js www/
echo "window.APP_BUILD=${GITHUB_RUN_NUMBER:-0};" > www/version.js

cat > capacitor.config.json <<'EOF'
{
  "appId": "com.bilal.myevent",
  "appName": "MyEvent",
  "webDir": "www",
  "backgroundColor": "#ffffff"
}
EOF

npm init -y >/dev/null
npm i @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7 \
      @capacitor/local-notifications@7 @capacitor/app@7 @capacitor/status-bar@7 \
      @capacitor-community/contacts@7

# Firebase ko app ke andar bundle karo (internet se load nahi hota, is liye app tez khulti hai)
(
  npm i firebase@10.12.2 esbuild
  cat > fb-entry.js <<'EOF'
export * as app from 'firebase/app';
export * as auth from 'firebase/auth';
export * as firestore from 'firebase/firestore';
EOF
  npx esbuild fb-entry.js --bundle --format=esm --minify --outfile=www/fb.js
) || echo "Firebase bundle skip ho gaya (app internet se load kare gi)"

npx cap add android

# App ke andar update download/install karne wala native hissa
J=android/app/src/main/java/com/bilal/myevent
cp ApkUpdaterPlugin.java MainActivity.java "$J/"

# Notification, alarm aur contacts ki permissions
M=android/app/src/main/AndroidManifest.xml
for p in POST_NOTIFICATIONS USE_EXACT_ALARM SCHEDULE_EXACT_ALARM VIBRATE RECEIVE_BOOT_COMPLETED WAKE_LOCK READ_CONTACTS WRITE_CONTACTS REQUEST_INSTALL_PACKAGES; do
  if ! grep -q "android.permission.$p" "$M"; then
    sed -i "s#<application#<uses-permission android:name=\"android.permission.$p\" />\n    <application#" "$M"
  fi
done

# App icon (agar ye step fail ho to bhi APK ban jaye gi)
(
  python3 -c "import PIL" 2>/dev/null || pip install -q pillow --break-system-packages
  python3 make_icon.py
  npx --yes @capacitor/assets@3 generate --android
) || echo "Icon step skip ho gaya"

npx cap sync android

# Har build ek hi key se sign ho aur versionCode barhe, taake nayi APK purani par update ho jaye
G=android/app/build.gradle
sed -i "s/versionCode [0-9]*/versionCode ${GITHUB_RUN_NUMBER:-1}/; s/versionName \"[^\"]*\"/versionName \"1.6.${GITHUB_RUN_NUMBER:-0}\"/" "$G"
sed -i "0,/^android {/s//android {\n    signingConfigs {\n        debug {\n            storeFile file('..\/..\/myevent.keystore')\n            storePassword 'myevent123'\n            keyAlias 'myevent'\n            keyPassword 'myevent123'\n        }\n    }/" "$G"
grep -n "versionCode\|storeFile" "$G"

cd android
chmod +x gradlew
./gradlew assembleDebug
