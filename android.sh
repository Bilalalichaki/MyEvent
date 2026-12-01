#!/usr/bin/env bash
# GitHub Actions is script ko chalata hai: web files se Android APK banata hai.
set -euo pipefail

rm -rf www && mkdir www
cp index.html app.js style.css manifest.json firebase-config.js www/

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
      @capacitor/local-notifications@7 @capacitor/app@7 @capacitor/status-bar@7
npx cap add android

# Notification aur alarm ki permissions
M=android/app/src/main/AndroidManifest.xml
for p in POST_NOTIFICATIONS USE_EXACT_ALARM SCHEDULE_EXACT_ALARM VIBRATE RECEIVE_BOOT_COMPLETED WAKE_LOCK; do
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

cd android
chmod +x gradlew
./gradlew assembleDebug
