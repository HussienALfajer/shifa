import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A screen made of something the server keeps: grey shapes until it is
/// there, a way to try again when it does not come, then [builder].
class LoadedPage<T extends Object> extends StatelessWidget {
  /// The screen of [loaded].
  const new({
    required this.title,
    required this.loaded,
    required this.onRetry,
    required this.builder,
    this.fallback = Routes.home,
    this.root = false,
    this.actions = const [],
    super.key,
  });

  /// The bar's title until [builder] draws its own.
  final String title;

  /// What is known.
  final Loaded<T> loaded;

  /// Asks again.
  final Future<void> Function() onRetry;

  /// The whole screen, once there is something to show.
  final Widget Function(BuildContext context, T value) builder;

  /// Where back leads when nothing is behind this screen.
  final String fallback;

  /// A tab: nothing to go back to.
  final bool root;

  /// The bar's buttons.
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final value = loaded.value;
    if (value != null) return builder(context, value);
    return AppPage(
      title: title,
      fallback: fallback,
      root: root,
      actions: actions,
      children: [
        if (loaded.failed)
          FailedNotice(error: loaded.error!, onRetry: onRetry)
        else
          const Shapes(),
      ],
    );
  }
}

/// Grey shapes in place of what is on its way.
class Shapes extends StatelessWidget {
  /// [count] cards of them.
  const new({this.count = 3, super.key});

  /// How many.
  final int count;

  @override
  Widget build(BuildContext context) => Stacked(
    children: [for (var i = 0; i < count; i++) const ShifaSkeletonCard()],
  );
}

/// Why nothing is shown, and the way to try again.
class FailedNotice extends StatelessWidget {
  /// Failed with [error].
  const new({required this.error, required this.onRetry, super.key});

  /// What went wrong.
  final AppError error;

  /// Tries again.
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final offline = error is OfflineError;
    return ShifaEmptyState(
      glyph: offline ? ShifaGlyphs.offline : ShifaGlyphs.warning,
      title: offline
          ? words.patientAppOfflineTitle
          : words.patientAppErrorTitle,
      text: offline ? words.patientAppOfflineText : errorWords(words, error),
      action: ShifaButton(
        label: words.patientAppRetry,
        onPressed: () => unawaited(onRetry()),
      ),
    );
  }
}

/// «كما كانت 09:40»: when the kept copy was the server's word. Shown only
/// while the server cannot confirm it.
class AsOf extends StatelessWidget {
  /// Of [loaded], seen at [now].
  const new(this.loaded, {required this.now, super.key});

  /// What is shown.
  final Loaded<Object> loaded;

  /// The time.
  final DateTime now;

  @override
  Widget build(BuildContext context) => loaded.stale && loaded.savedAt != null
      ? Say.small(asOfWords(context.words, loaded.savedAt!, now))
      : const SizedBox.shrink();
}

/// «كما كانت الساعة 09:40», with its day when that is not today.
String asOfWords(AppWords words, DateTime savedAt, DateTime now) {
  final local = clinicTime(savedAt);
  final today = clinicDayStart(savedAt) == clinicDayStart(now);
  return today
      ? words.patientAppAsOfTime(time: ltr(clockText(local)))
      : words.patientAppAsOfDay(
          day: ltr(dayText(local)),
          time: ltr(clockText(local)),
        );
}

/// «تعذّر الوصول إلى مركز النور الآن»: whose part is missing on a screen.
class MissingClinics extends StatelessWidget {
  /// Names [clinics].
  const new(this.clinics, {super.key});

  /// Those that did not answer.
  final List<String> clinics;

  @override
  Widget build(BuildContext context) => ShifaNotice(
    tone: ShifaStatusTone.warning,
    glyph: ShifaGlyphs.warning,
    title: context.words.patientAppMissingClinics(clinics: clinics.join('، ')),
    text: context.words.patientAppMissingClinicsText,
  );
}
