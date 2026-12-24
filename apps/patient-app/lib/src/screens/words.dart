import 'package:flutter/widgets.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';

/// The app's words for a screen: `context.words.patientAppTabHome`.
extension AppWordsOf on BuildContext {
  /// The words of the app's language.
  AppWords get words => AppWords.of(this);
}
