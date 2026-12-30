# Keystore Creation:
keerthana@Mac-1892 MonitorDashboard % keytool -genkeypair -v -keystore ~/my-release.jks -alias my-alias -keyalg RSA -keysize 2048 -validity 10000
Enter keystore password: MyAppSecure@2026
Re-enter new password: MyAppSecure@2026
Enter the distinguished name. Provide a single dot (.) to leave a sub-component empty or press ENTER to use the default value in braces.
What is your first and last name?
  [student-app]:  Student App
What is the name of your organizational unit?
  [student-app]:  Mobile Development
What is the name of your organization?
  [student-app]:  POC Project
What is the name of your City or Locality?
  [student-app]:  Shenkottai
What is the name of your State or Province?
  [student-app]:  Tamil Nadu
What is the two-letter country code for this unit?
  [student-app]:  IN
Is CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN correct?
  [no]:  yes

Generating 2,048 bit RSA key pair and self-signed certificate (SHA384withRSA) with a validity of 10,000 days
        for: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
[Storing /Users/keerthana/my-release.jks]
keerthana@Mac-1892 MonitorDashboard % 


## Signing Verification:

keerthana@Mac-1892 android % cd ..
keerthana@Mac-1892 MonitorDashboard % ~/Library/Android/sdk/build-tools/36.0.0/apksigner verify --verbose android/app/build/outputs/apk/release/app-release.apk
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Verified using v3.1 scheme (APK Signature Scheme v3.1): false
Verified using v4 scheme (APK Signature Scheme v4): false
Verified for SourceStamp: false
Number of signers: 1
keerthana@Mac-1892 MonitorDashboard % ls ~/Library/Android/sdk/build-tools/
36.0.0  37.0.0
keerthana@Mac-1892 MonitorDashboard % keytool -export -rfc \
-keystore ~/my-release.jks \
-alias my-alias \
-file ~/my-release-cert.pem
Enter keystore password:  
Certificate stored in file </Users/keerthana/my-release-cert.pem>
keerthana@Mac-1892 MonitorDashboard % ~/Library/Android/sdk/build-tools/36.0.0/apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk
Signer #1 certificate DN: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
Signer #1 certificate SHA-256 digest: 2be16759099b2028ba6712ca02b6381f2c8d0dbfa9839a028fe1f01c41be78b1
Signer #1 certificate SHA-1 digest: b9e761f415daf7f29712c4e75823010c0ce28604
Signer #1 certificate MD5 digest: 18d555a07221566a7f5afe2af74628c4
keerthana@Mac-1892 MonitorDashboard % keytool -printcert -file ~/my-release-cert.pem
Owner: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
Issuer: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
Serial number: 78f3a8b6bd2bcae7
Valid from: Tue Dec 29 14:18:22 IST 2026 until: Sat May 16 14:18:22 IST 2054
Certificate fingerprints:
         SHA1: B9:E7:61:F4:15:DA:F7:F2:97:12:C4:E7:58:23:01:0C:0C:E2:86:04
         SHA256: 2B:E1:67:59:09:9B:20:28:BA:67:12:CA:02:B6:38:1F:2C:8D:0D:BF:A9:83:9A:02:8F:E1:F0:1C:41:BE:78:B1
Signature algorithm name: SHA384withRSA
Subject Public Key Algorithm: 2048-bit RSA key
Version: 3

Extensions: 

#1: ObjectId: 2.5.29.14 Criticality=false
SubjectKeyIdentifier [
KeyIdentifier [
0000: 26 63 BA 3B FE 69 93 63   73 D7 67 AA 64 9D 31 AE  &c.;.i.cs.g.d.1.
0010: 5D 83 5E 3C                                        ].^<
]

keerthana@Mac-1892 MonitorDashboard % 

keerthana@Mac-1892 MonitorDashboard % adb shell pm list packages | grep monitor
package:com.monitordashboard
keerthana@Mac-1892 MonitorDashboard % adb shell monkey -p com.monitordashboard -c android.intent.category.LAUNCHER 1
  bash arg: -p
  bash arg: com.monitordashboard
  bash arg: -c
  bash arg: android.intent.category.LAUNCHER
  bash arg: 1
args: [-p, com.monitordashboard, -c, android.intent.category.LAUNCHER, 1]
 arg: "-p"
 arg: "com.monitordashboard"
 arg: "-c"
 arg: "android.intent.category.LAUNCHER"
 arg: "1"
data="com.monitordashboard"
data="android.intent.category.LAUNCHER"
Events injected: 1
## Network stats: elapsed time=135ms (0ms mobile, 0ms wifi, 135ms not connected)
keerthana@Mac-1892 MonitorDashboard % adb shell pm dump com.monitordashboard | grep -E "versionName|firstInstallTime|lastUpdateTime"
    versionName=1.0
    lastUpdateTime=2026-12-29 16:24:20
      firstInstallTime=2026-12-29 16:24:20
keerthana@Mac-1892 MonitorDashboard % ~/Library/Android/sdk/build-tools/36.0.0/apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk
Signer #1 certificate DN: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
Signer #1 certificate SHA-256 digest: 2be16759099b2028ba6712ca02b6381f2c8d0dbfa9839a028fe1f01c41be78b1
Signer #1 certificate SHA-1 digest: b9e761f415daf7f29712c4e75823010c0ce28604
Signer #1 certificate MD5 digest: 18d555a07221566a7f5afe2af74628c4

keerthana@Mac-1892 MonitorDashboard % adb pull "/data/app/~~AxAHESDw5wgvI1pZC0ZA1g==/com.monitordashboard-6pU2XU9vjb1BZ-hH8zzEMQ==/base.apk" installed-from-device.apk
/data/app/~~AxAHESDw5wgvI1pZC0ZA1g==/com.monitordashboard-6pU2... file pulled, 0 skipped. 87.4 MB/s (111453180 bytes in 1.216s)
keerthana@Mac-1892 MonitorDashboard % ~/Library/Android/sdk/build-tools/36.0.0/apksigner verify --print-certs installed-from-device.apk
Signer #1 certificate DN: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
Signer #1 certificate SHA-256 digest: 2be16759099b2028ba6712ca02b6381f2c8d0dbfa9839a028fe1f01c41be78b1
Signer #1 certificate SHA-1 digest: b9e761f415daf7f29712c4e75823010c0ce28604
Signer #1 certificate MD5 digest: 18d555a07221566a7f5afe2af74628c4
keerthana@Mac-1892 MonitorDashboard % 

### Password changed and tested the build:
keerthana@Mac-1892 MonitorDashboard % keytool -storepasswd -keystore ~/my-release.jks
Enter keystore password:  
New keystore password: 
Re-enter new keystore password: 
keerthana@Mac-1892 MonitorDashboard % cd android./gradlew assembleRelease
Starting a Gradle Daemon, 1 stopped Daemon could not be reused, use --status for details

> Configure project :
[ExpoRootProject] The Kotlin Gradle plugin used by this build is 2.2.10, but the version catalog declares 2.2.0. Using the plugin version.
[ExpoRootProject] Using the following versions:
  - buildTools:  37.0.0
  - minSdk:      24
  - compileSdk:  37
  - targetSdk:   36
  - ndk:         27.1.12297006
  - kotlin:      2.2.10
  - ksp:         2.2.10-2.0.2

> Configure project :app
WARNING: The option setting 'android.builtInKotlin=false' is deprecated.
The current default is 'true'.
It will be removed in version 10.0 of the Android Gradle plugin.
WARNING: The option setting 'android.newDsl=false' is deprecated.
The current default is 'true'.
It will be removed in version 10.0 of the Android Gradle plugin.
 ℹ️  Applying gradle plugin 'expo-max-sdk-override-plugin'
  [expo-max-sdk-override-plugin] This plugin will find all permissions declared with `android:maxSdkVersion`. If there exists a declaration with the `android:maxSdkVersion` annotation and another one without, the plugin will remove the annotation from the final merged manifest. In order to see a log with the changes run a clean build of the app.
WARNING: API 'applicationVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling applicationVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.
WARNING: API 'testVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling testVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.
WARNING: API 'unitTestVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling unitTestVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.

> Configure project :expo
WARNING: API 'libraryVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling libraryVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.

Using expo modules
  - expo-dom-webview (58.0.2)
  - expo-log-box (58.0.16)
  - expo-constants (58.0.16)

> Configure project :expo-modules-core
Linking react-native-worklets native libs into expo-modules-core build tasks
task ':react-native-worklets:mergeDebugNativeLibs'
task ':react-native-worklets:mergeReleaseNativeLibs'

> Configure project :expo
  - expo-modules-core (58.2.4)
  - [📦] expo-ui (58.2.1)
  - [📦] expo-asset (58.0.21)
  - [📦] expo-device (58.0.5)
  - [📦] expo-file-system (58.0.18)
  - [📦] expo-font (58.0.12)
  - [📦] expo-image (58.0.19)
  - [📦] expo-keep-awake (58.0.4)
  - [📦] expo-linking (58.0.18)
  - [📦] expo-router (58.1.2)
  - [📦] expo-splash-screen (58.0.16)
  - [📦] expo-status-bar (58.0.6)
  - [📦] expo-system-ui (58.0.7)
  - [📦] expo-web-browser (58.1.0)


> Task :app:packageRelease FAILED

[Incubating] Problems report is available at: file:///Users/keerthana/Desktop/learn_react_native/MonitorDashboard/android/build/reports/problems/problems-report.html

FAILURE: Build failed with an exception.

* What went wrong:
Execution failed for task ':app:packageRelease'.
> A failure occurred while executing com.android.build.gradle.tasks.PackageAndroidArtifact$IncrementalSplitterRunnable
   > com.android.ide.common.signing.KeytoolException: Failed to read key my-alias from store "/Users/keerthana/my-release.jks": keystore password was incorrect

* Try:
> Run with --stacktrace option to get the stack trace.
> Run with --info or --debug option to get more log output.
> Run with --scan to get full insights from a Build Scan (powered by Develocity).
> Get more help at https://help.gradle.org.

Deprecated Gradle features were used in this build, making it incompatible with Gradle 10.

You can use '--warning-mode all' to show the individual deprecation warnings and determine if they come from your own scripts or plugins.

For more on this, please refer to https://docs.gradle.org/9.4.1/userguide/command_line_interface.html#sec:command_line_warnings in the Gradle documentation.

BUILD FAILED in 44s
563 actionable tasks: 58 executed, 505 up-to-date
keerthana@Mac-1892 android % keytool -storepasswd -keystore ~/my-release.jks
Enter keystore password:  
New keystore password: 
Re-enter new keystore password: 
keerthana@Mac-1892 android % ./gradlew assembleRelease

> Configure project :app
WARNING: The option setting 'android.builtInKotlin=false' is deprecated.
The current default is 'true'.
It will be removed in version 10.0 of the Android Gradle plugin.
WARNING: The option setting 'android.newDsl=false' is deprecated.
The current default is 'true'.
It will be removed in version 10.0 of the Android Gradle plugin.
 ℹ️  Applying gradle plugin 'expo-max-sdk-override-plugin'
  [expo-max-sdk-override-plugin] This plugin will find all permissions declared with `android:maxSdkVersion`. If there exists a declaration with the `android:maxSdkVersion` annotation and another one without, the plugin will remove the annotation from the final merged manifest. In order to see a log with the changes run a clean build of the app.
WARNING: API 'applicationVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling applicationVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.
WARNING: API 'testVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling testVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.
WARNING: API 'unitTestVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling unitTestVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.

> Configure project :
[ExpoRootProject] The Kotlin Gradle plugin used by this build is 2.2.10, but the version catalog declares 2.2.0. Using the plugin version.
[ExpoRootProject] Using the following versions:
  - buildTools:  37.0.0
  - minSdk:      24
  - compileSdk:  37
  - targetSdk:   36
  - ndk:         27.1.12297006
  - kotlin:      2.2.10
  - ksp:         2.2.10-2.0.2

> Configure project :expo-modules-core
Linking react-native-worklets native libs into expo-modules-core build tasks
task ':react-native-worklets:mergeDebugNativeLibs'
task ':react-native-worklets:mergeReleaseNativeLibs'

> Configure project :expo
WARNING: API 'libraryVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling libraryVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.

Using expo modules
  - expo-dom-webview (58.0.2)
  - expo-log-box (58.0.16)
  - expo-constants (58.0.16)
  - expo-modules-core (58.2.4)
  - [📦] expo-ui (58.2.1)
  - [📦] expo-asset (58.0.21)
  - [📦] expo-device (58.0.5)
  - [📦] expo-file-system (58.0.18)
  - [📦] expo-font (58.0.12)
  - [📦] expo-image (58.0.19)
  - [📦] expo-keep-awake (58.0.4)
  - [📦] expo-linking (58.0.18)
  - [📦] expo-router (58.1.2)
  - [📦] expo-splash-screen (58.0.16)
  - [📦] expo-status-bar (58.0.6)
  - [📦] expo-system-ui (58.0.7)
  - [📦] expo-web-browser (58.1.0)


[Incubating] Problems report is available at: file:///Users/keerthana/Desktop/learn_react_native/MonitorDashboard/android/build/reports/problems/problems-report.html

Deprecated Gradle features were used in this build, making it incompatible with Gradle 10.

You can use '--warning-mode all' to show the individual deprecation warnings and determine if they come from your own scripts or plugins.

For more on this, please refer to https://docs.gradle.org/9.4.1/userguide/command_line_interface.html#sec:command_line_warnings in the Gradle documentation.

BUILD SUCCESSFUL in 22s
564 actionable tasks: 58 executed, 506 up-to-date
keerthana@Mac-1892 android % 

* What your POC demonstrated
- Old password in properties + changed keystore password → Build fails.
- Updated properties with correct password → Build succeeds.

#### Updated from file password to env:
keerthana@Mac-1892 android % cd ..
keerthana@Mac-1892 MonitorDashboard % rm android/keystore.properties
keerthana@Mac-1892 MonitorDashboard % export RELEASE_STORE_FILE="$HOME/my-release.jks"
export RELEASE_KEY_ALIAS="my-alias"

read -s "RELEASE_STORE_PASSWORD?Enter keystore password: "
export RELEASE_STORE_PASSWORD
echo

read -s "RELEASE_KEY_PASSWORD?Enter key password: "
export RELEASE_KEY_PASSWORD
echo
Enter keystore password: 
Enter key password: 
keerthana@Mac-1892 MonitorDashboard % cd android
./gradlew --no-daemon assembleRelease
To honour the JVM settings for this build a single-use Daemon process will be forked. For more on this, please refer to https://docs.gradle.org/9.4.1/userguide/gradle_daemon.html#sec:disabling_the_daemon in the Gradle documentation.
Daemon will be stopped at the end of the build 

> Configure project :
[ExpoRootProject] The Kotlin Gradle plugin used by this build is 2.2.10, but the version catalog declares 2.2.0. Using the plugin version.ect > :app
[ExpoRootProject] Using the following versions:
  - buildTools:  37.0.0
  - minSdk:      24
  - compileSdk:  37
  - targetSdk:   36
  - ndk:         27.1.12297006
  - kotlin:      2.2.10
  - ksp:         2.2.10-2.0.2

> Configure project :app
WARNING: The option setting 'android.builtInKotlin=false' is deprecated.
The current default is 'true'.
It will be removed in version 10.0 of the Android Gradle plugin.
WARNING: The option setting 'android.newDsl=false' is deprecated.
The current default is 'true'.
It will be removed in version 10.0 of the Android Gradle plugin.
 ℹ️  Applying gradle plugin 'expo-max-sdk-override-plugin'
  [expo-max-sdk-override-plugin] This plugin will find all permissions declared with `android:maxSdkVersion`. If there exists a declaration with the `android:maxSdkVersion` annotation and another one without, the plugin will remove the annotation from the final merged manifest. In order to see a log with the changes run a clean build of the app.
WARNING: API 'applicationVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling applicationVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.
WARNING: API 'testVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling testVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.
WARNING: API 'unitTestVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling unitTestVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.

> Configure project :expo
WARNING: API 'libraryVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
It will be removed in version 10.0 of the Android Gradle plugin.
The legacy variant API is disabled by default in AGP 9.0, but can be re-enabled by adding 
    android.newDsl=false
to this project's gradle.properties file.
For more information, see http://developer.android.com/build/r/new-dsl.

To determine what is calling libraryVariants, use -Pandroid.debug.obsoleteApi=true on the command line to display more information.

Using expo modules
  - expo-dom-webview (58.0.2)
  - expo-log-box (58.0.16)
  - expo-constants (58.0.16)

> Configure project :expo-modules-core
Linking react-native-worklets native libs into expo-modules-core build tasks
task ':react-native-worklets:mergeDebugNativeLibs'
task ':react-native-worklets:mergeReleaseNativeLibs'

> Configure project :expo
  - expo-modules-core (58.2.4)
  - [📦] expo-ui (58.2.1)
  - [📦] expo-asset (58.0.21)
  - [📦] expo-device (58.0.5)
  - [📦] expo-file-system (58.0.18)
  - [📦] expo-font (58.0.12)
  - [📦] expo-image (58.0.19)
  - [📦] expo-keep-awake (58.0.4)
  - [📦] expo-linking (58.0.18)
  - [📦] expo-router (58.1.2)
  - [📦] expo-splash-screen (58.0.16)
  - [📦] expo-status-bar (58.0.6)
  - [📦] expo-system-ui (58.0.7)
  - [📦] expo-web-browser (58.1.0)


> Task :app:createBundleReleaseJsAndAssets
Using src/app as the root directory for Expo Router.
Starting Metro Bundler

warning: Bundler cache is empty, rebuilding (this may take a minute)
Android Bundled 17168ms node_modules/expo-router/entry.js (1303 modules)
Writing bundle output to: /Users/keerthana/Desktop/learn_react_native/MonitorDashboard/android/app/build/generated/assets/react/release/index.android.bundle
Writing sourcemap output to: /Users/keerthana/Desktop/learn_react_native/MonitorDashboard/android/app/build/intermediates/sourcemaps/react/release/index.android.bundle.packager.map
Copying 29 asset files
Done writing bundle output
Done writing sourcemap output

[Incubating] Problems report is available at: file:///Users/keerthana/Desktop/learn_react_native/MonitorDashboard/android/build/reports/problems/problems-report.html

Deprecated Gradle features were used in this build, making it incompatible with Gradle 10.

You can use '--warning-mode all' to show the individual deprecation warnings and determine if they come from your own scripts or plugins.

For more on this, please refer to https://docs.gradle.org/9.4.1/userguide/command_line_interface.html#sec:command_line_warnings in the Gradle documentation.

BUILD SUCCESSFUL in 1m 28s
564 actionable tasks: 69 executed, 495 up-to-date
keerthana@Mac-1892 android % ~/Library/Android/sdk/build-tools/36.0.0/apksigner verify --verbose app/build/outputs/apk/release/app-release.apk
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Verified using v3.1 scheme (APK Signature Scheme v3.1): false
Verified using v4 scheme (APK Signature Scheme v4): false
Verified for SourceStamp: false
Number of signers: 1
keerthana@Mac-1892 android % unset RELEASE_STORE_PASSWORD RELEASE_KEY_PASSWORD
unset RELEASE_STORE_FILE RELEASE_KEY_ALIAS
keerthana@Mac-1892 android % 

##### Deleted keystore.properties file:
storeFile=/Users/keerthana/my-release.jks
storePassword=MyAppSecure@2026
keyAlias=my-alias
keyPassword=MyAppSecure@2026

###### Second Keystore created and using that certificate the installation failed with the new then try to install with the original certificate created for the app, installation success

keerthana@Mac-2073 MonitorDashboard % cd android 
keerthana@Mac-2073 android % ls -lh app/build/outputs/apk/release/app-release.apk
-rw-r--r--@ 1 keerthana  staff   106M Dec 29 16:59 app/build/outputs/apk/release/app-release.apk
keerthana@Mac-2073 android % adb install -r app/build/outputs/apk/release/app-release.apk
Performing Streamed Install
Success
keerthana@Mac-2073 android % keytool -genkeypair \
-storetype PKCS12 \
-keystore /tmp/other-key.jks \
-alias other-key \
-keyalg RSA \
-keysize 2048 \
-validity 100 \
-storepass test1234 \
-keypass test1234 \
-dname "CN=Other"
Generating 2,048 bit RSA key pair and self-signed certificate (SHA384withRSA) with a validity of 100 days
        for: CN=Other
keerthana@Mac-2073 android % cp app/build/outputs/apk/release/app-release.apk /tmp/original.apk
keerthana@Mac-2073 android % cp /tmp/original.apk /tmp/other-unsigned.apk
keerthana@Mac-2073 android % APKSIGNER="$HOME/Library/Android/sdk/build-tools/36.0.0/apksigner"
keerthana@Mac-2073 android % "$APKSIGNER" sign \
--ks /tmp/other-key.jks \
--ks-pass pass:test1234 \
--key-pass pass:test1234 \
--out /tmp/other-signed.apk \
/tmp/other-unsigned.apk
keerthana@Mac-2073 android % "$APKSIGNER" verify --verbose --print-certs /tmp/other-signed.apk
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): true
Verified using v3.1 scheme (APK Signature Scheme v3.1): false
Verified using v4 scheme (APK Signature Scheme v4): false
Verified for SourceStamp: false
Number of signers: 1
Signer #1 certificate DN: CN=Other
Signer #1 certificate SHA-256 digest: e995f523d2fb77e55f387d759d26b21c2e5461acde8857111e0b57f1495423c1
Signer #1 certificate SHA-1 digest: 2348b517b5c072d707f9980fdf8b10aef7c6c47e
Signer #1 certificate MD5 digest: b9ad9c127f318acf4f1a2a252ae2ae65
Signer #1 key algorithm: RSA
Signer #1 key size (bits): 2048
Signer #1 public key SHA-256 digest: 0b0a8b3a8b8a9cf93b5f4223d800ef76b7edf395344d6ee2c016386dfb6237fc
Signer #1 public key SHA-1 digest: ac6793b536e58e32c155cb7067dec5ab6046311d
Signer #1 public key MD5 digest: 7106ba0762724a2d7b8b413308fe6814
keerthana@Mac-2073 android % "$APKSIGNER" verify --print-certs /tmp/original.apk
Signer #1 certificate DN: CN=Student App, OU=Mobile Development, O=POC Project, L=Shenkottai, ST=Tamil Nadu, C=IN
Signer #1 certificate SHA-256 digest: 2be16759099b2028ba6712ca02b6381f2c8d0dbfa9839a028fe1f01c41be78b1
Signer #1 certificate SHA-1 digest: b9e761f415daf7f29712c4e75823010c0ce28604
Signer #1 certificate MD5 digest: 18d555a07221566a7f5afe2af74628c4
keerthana@Mac-2073 android % adb install -r /tmp/other-signed.apk
Performing Incremental Install
Serving...
Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Existing package com.monitordashboard signatures do not match newer version; ignoring!]
Performing Streamed Install
adb: failed to install /tmp/other-signed.apk: Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Existing package com.monitordashboard signatures do not match newer version; ignoring!]

keerthana@Mac-2073 android % adb uninstall com.monitordashboard
Success
keerthana@Mac-2073 android % adb install /tmp/other-signed.apk
Performing Incremental Install
Serving...
All files should be loaded. Notifying the device.
Success
Install command complete in 1523 ms
keerthana@Mac-2073 android % 

 **Results**

| Test                                   | Result                 | What it proves                                          |
| -------------------------------------- | ---------------------- | ------------------------------------------------------- |
| Install original APK                   | Success                | Original signed APK installs                            |
| Create second keystore                 | Success                | Generated a different private key and certificate       |
| Sign copied APK with new key           | Success                | Same app can have a different signing identity          |
| Verify new APK signature               | `Verifies`             | New APK has a valid signature                           |
| Compare SHA-256 certificates           | Different fingerprints | Original and new APK use different signing certificates |
| Install new APK as update              | Failed                 | Android rejects mismatched signing identity             |
| Uninstall original and install new APK | Success                | New APK is installable as a fresh app                   |

**Important fingerprint comparison**

**Original APK:**

```plaintext
2be16759099b2028ba6712ca02b6381f2c8d0dbfa9839a028fe1f01c41be78b1
```

**New APK:**

```plaintext
e995f523d2fb77e55f387d759d26b21c2e5461acde8857111e0b57f1495423c1
```

They are different, confirming different signing certificates.

**Why Android rejected the update**

```plaintext
INSTALL_FAILED_UPDATE_INCOMPATIBLE:
Existing package com.monitordashboard signatures do not match newer version
```

Android detected that the installed app was signed with your original release key, while the new APK was signed with another key.

After uninstalling the original app, the new APK installed successfully because it was treated as a fresh installation.

------

keerthana@Mac-2073 android % adb -s emulator-5554 install -r /tmp/other-signed.apk
Performing Incremental Install
Serving...
All files should be loaded. Notifying the device.
Success
Install command complete in 2680 ms
keerthana@Mac-2073 android % adb -s emulator-5554 uninstall com.monitordashboard
Success
keerthana@Mac-2073 android % adb -s emulator-5554 install app/build/outputs/apk/release/app-release.apk
Performing Streamed Install
Success


###### **To test the apk in emulator after this command the file will be download in apk if open and update the original will update the duplicate will fail**

keerthana@Mac-2073 android % adb -s emulator-5554 push app/build/outputs/apk/release/app-release.apk /sdcard/Download/original.apk
app/build/outputs/apk/release/app-release.apk: 1 file pushed, 0 skipped. 130.3 MB/s (111503676 bytes in 0.816s)
keerthana@Mac-2073 android % adb -s emulator-5554 push /tmp/other-signed.apk /sdcard/Download/other-signed.apk
/tmp/other-signed.apk: 1 file pushed, 0 skipped. 295.5 MB/s (111596239 bytes in 0.360s)
keerthana@Mac-2073 android % 

- Original APK: Installs or updates successfully because it uses your original signing certificate. The white screen is likely your app's own UI/runtime issue, unrelated to signing.
- Different-key APK: Android rejects the update because its certificate doesn't match the installed app. The existing app remains installed.
