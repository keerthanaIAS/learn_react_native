# Negative senario check:
1. Open this file:
android/app/src/main/res/xml/network_security_config.xml
2. Rebuild and install once:
cd android
./gradlew :app:installDebug
3. Start Metro:
cd ~/Desktop/learn_react_native/ssl-pinning-poc
npx expo start --dev-client
4. Launch the app:
Open another terminal:
----------------------
adb shell am force-stop com.keerthanakarupusamy02.sslpinningpoc
adb shell monkey -p com.keerthanakarupusamy02.sslpinningpoc 1
If it still closes, run this immediately after attempting to launch:
--------------------------------------------------------------------
adb logcat -d -t 1000 | grep -iE "FATAL EXCEPTION|AndroidRuntime|NetworkSecurityConfig|pin-set|invalid pin"


## Next: Verify a successful request:
1. Restore your original valid pins in network_security_config.xml:
<pin digest="SHA-256">KErl3PvzOfwb7szSQ32M6+syf6DRS/Sd7DlBVBpz/0k=</pin>
<pin digest="SHA-256">brzvtCELCIZUo4sD/qPX0ccRtPsd3DY6RfmxpOU9oB4=</pin>

2. Then rebuild and install once:
cd android
./gradlew :app:installDebug



# IOS Test Senarios:
## Negative:
1. open this path: /Users/keerthana/Desktop/learn_react_native/ssl-pinning-poc/ios/sslpinningpoc/ssl_config.json

code:
{
  "sha256Keys": {
    "steersman-proven-vacancy.ngrok-free.dev": [
      "sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
      "sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB="
    ]
  }
}

2. keerthana@Keerthanas-MacBook-Air ssl-pinning-poc % xcrun simctl uninstall booted com.keerthanakarupusamy02.sslpinningpoc  --> delete the old app
3. rebuild -> keerthana@Keerthanas-MacBook-Air ssl-pinning-poc % npx expo run:ios

## Positive:
1. Replace the code again to sha:
{
  "sha256Keys": {
    "steersman-proven-vacancy.ngrok-free.dev": [
      "sha256/KErl3PvzOfwb7szSQ32M6+syf6DRS/Sd7DlBVBpz/0k=",
      "sha256/brzvtCELCIZUo4sD/qPX0ccRtPsd3DY6RfmxpOU9oB4="
    ]
  }
}
2. Rebuild again and check
keerthana@Keerthanas-MacBook-Air ssl-pinning-poc % xcrun simctl uninstall booted com.keerthanakarupusamy02.sslpinningpoc
keerthana@Keerthanas-MacBook-Air ssl-pinning-poc % npx expo run:ios
