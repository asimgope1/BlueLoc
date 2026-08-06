# Add project specific ProGuard rules here.

# React Native core & JNI
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jniglue.** { *; }

# React Native Reanimated
-keep class com.swmansion.reanimated.** { *; }
-keepclassmembers class com.swmansion.reanimated.** { *; }

# React Native Gesture Handler
-keep class com.swmansion.gesturehandler.** { *; }

# React Native Screens
-keep class com.swmansion.rnscreens.** { *; }

# React Native Vision Camera
-keep class com.mrousavy.camera.** { *; }

# Async Storage
-keep class com.reactnativecommunity.asyncstorage.** { *; }

# Native methods & reflection
-keepclasseswithmembernames class * {
    native <methods>;
}

-dontwarn javax.annotation.**
-dontwarn org.checkerframework.**

