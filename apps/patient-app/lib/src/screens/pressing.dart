import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What to say of an error the screen has no words of its own for.
String errorWords(AppWords words, AppError error) => switch (error) {
  OfflineError() => words.patientAppErrorOffline,
  TooManyError() => words.patientAppErrorTooMany,
  RefusedError(code: 'stale') => words.patientAppErrorStale,
  RefusedError(code: 'phone_unproven') => words.patientAppErrorUnproven,
  ServerError(supportCode: final code?) =>
    '${words.patientAppErrorText} '
        '${words.patientAppErrorSupport(code: '\u2066$code\u2069')}',
  _ => words.patientAppErrorText,
};

/// Whether the server answered that it cannot now.
bool isDown(AppError error) => error is ServerError;

/// Whether the server refused with [code].
bool isRefused(AppError error, String code) =>
    error is RefusedError && error.code == code;

/// For a screen with a button that asks the server for something: one press
/// at a time, the button busy meanwhile, and an error said.
mixin Pressing<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  /// What is under way: the name given to [press], or null.
  String? pressed;

  /// Whether anything is under way.
  bool get busy => pressed != null;

  /// Runs [act] unless a press is under way; true when it was done.
  /// [onError] says true when the screen itself shows the error; the others
  /// are said in a message below.
  Future<bool> press(
    Future<void> Function() act, {
    String name = 'main',
    bool Function(AppError error)? onError,
  }) async {
    if (busy) return false;
    setState(() => pressed = name);
    try {
      await act();
      return true;
    } on Object catch (thrown) {
      if (!mounted) return false;
      final error = AppError.from(thrown);
      if (!(onError?.call(error) ?? false)) {
        ref
            .read(messageProvider.notifier)
            .say(
              Message(
                errorWords(context.words, error),
                tone: ShifaSnackbarTone.error,
              ),
            );
      }
      return false;
    } finally {
      if (mounted) setState(() => pressed = null);
    }
  }
}
