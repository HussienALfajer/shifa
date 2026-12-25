import 'package:patient_app/src/l10n/generated/app_words.dart';

/// The makers whose phones stop apps to save the battery, each with its own
/// words in its settings (docs/spikes/s7-push.md).
enum BatteryBrand {
  /// Never sleeping apps.
  samsung('Samsung', ['samsung']),

  /// Autostart, also of Redmi and POCO.
  xiaomi('Xiaomi', ['xiaomi', 'redmi', 'poco']),

  /// Battery Lab and Phone Master.
  tecno('Tecno', ['tecno', 'itel']),

  /// The same under another name.
  infinix('Infinix', ['infinix']),

  /// Background activity, also of Realme.
  oppo('Oppo', ['oppo', 'realme', 'oneplus']),

  /// App launch; some without Google's services.
  huawei('Huawei', ['huawei', 'honor']),

  /// Android's own setting.
  other(null, []);

  new(this.label, this._names);

  /// As the maker writes it; null of the others.
  final String? label;

  final List<String> _names;

  /// Whether the setting is needed for a call to arrive.
  bool get stopsApps => this != other;

  /// Whose phone says [brand] of itself.
  static BatteryBrand of(String? brand) => values.firstWhere(
    (maker) => maker._names.contains(brand?.toLowerCase()),
    orElse: () => other,
  );

  /// What to do on it, in order.
  List<String> steps(AppWords words) => switch (this) {
    samsung => [
      words.patientAppBatteryNeverSleep,
      words.patientAppBatteryNeverSleepAdd,
      words.patientAppBatteryApp,
      words.patientAppBatteryFree,
    ],
    xiaomi => [
      words.patientAppBatteryApp,
      words.patientAppBatterySaverFree,
      words.patientAppBatteryAutostart,
      words.patientAppBatteryKeep,
    ],
    tecno || infinix => [
      words.patientAppBatteryLab,
      words.patientAppBatteryManager,
      words.patientAppBatteryKeep,
    ],
    oppo => [
      words.patientAppBatteryApp,
      words.patientAppBatteryActivity,
      words.patientAppBatteryAutostart,
      words.patientAppBatteryKeep,
    ],
    huawei => [
      words.patientAppBatteryLaunch,
      words.patientAppBatteryLaunchManual,
    ],
    other => [words.patientAppBatteryApp, words.patientAppBatteryFree],
  };
}
