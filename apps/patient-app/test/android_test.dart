// What the Android project promises before Flutter runs: nothing kept on the
// phone is copied off it, a release speaks HTTPS only, and the ground of the
// launch picture is the app's.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:shifa_ui/shifa_ui.dart';

String read(String path) => File('android/app/src/$path').readAsStringSync();

void main() {
  test('the store is in no backup and no copy to a new phone', () {
    final manifest = read('main/AndroidManifest.xml');
    expect(manifest, contains('android:allowBackup="false"'));
    expect(
      manifest,
      contains('android:dataExtractionRules="@xml/data_extraction_rules"'),
    );
    final rules = read('main/res/xml/data_extraction_rules.xml');
    for (final domain in ['root', 'file', 'database', 'sharedpref']) {
      expect(
        '<exclude domain="$domain"/>'.allMatches(rules),
        hasLength(2),
        reason: domain,
      );
    }
    expect(rules, isNot(contains('<include')));
  });

  test('a release never speaks plain HTTP', () {
    expect(
      read('main/AndroidManifest.xml'),
      contains('android:usesCleartextTraffic="false"'),
    );
    expect(Directory('android/app/src/release').existsSync(), isFalse);
  });

  test('the phone may ring, and a press on a notification is heard', () {
    final manifest = read('main/AndroidManifest.xml');
    for (final name in [
      'POST_NOTIFICATIONS',
      'FOREGROUND_SERVICE',
      'USE_BIOMETRIC',
    ]) {
      expect(manifest, contains('android.permission.$name"'), reason: name);
    }
    for (final part in ['ActionBroadcastReceiver', 'ForegroundService']) {
      final at = manifest.indexOf('.$part"');
      expect(at, isNonNegative, reason: part);
      // Nobody but Android and the app itself may call them.
      expect(
        manifest.substring(at, manifest.indexOf('>', at)),
        contains('android:exported="false"'),
        reason: part,
      );
    }
    // What Google shows by itself while the app sleeps rings on «مواعيد».
    expect(manifest, contains('default_notification_channel_id'));
    expect(manifest, contains('android:value="appointments"'));
  });

  test('nothing outside decides which screen opens', () {
    final manifest = read('main/AndroidManifest.xml');
    for (final (name, value) in [
      ('flutter_deeplinking_enabled', 'false'),
      ('firebase_messaging_auto_init_enabled', 'false'),
    ]) {
      expect(
        manifest,
        matches('android:name="$name"\\s+android:value="$value"'),
        reason: name,
      );
    }
    // Only the clinics of the site this build was given.
    expect(manifest, contains(r'android:host="*.${siteHost}"'));
    expect(manifest, contains('android:autoVerify="true"'));
  });

  test("the launch ground is the app's, light and dark", () {
    for (final (folder, theme) in [
      ('values', ShifaThemeData.light()),
      ('values-night', ShifaThemeData.dark()),
    ]) {
      final rgb = theme.colors.bgApp.toARGB32() & 0xFFFFFF;
      expect(
        read('main/res/$folder/colors.xml').toUpperCase(),
        contains(
          '#${rgb.toRadixString(16).padLeft(6, '0')}</color>'.toUpperCase(),
        ),
        reason: folder,
      );
    }
  });
}
