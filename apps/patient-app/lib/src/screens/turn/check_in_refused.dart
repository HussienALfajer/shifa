import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Why the arrival was not recorded, and what to do instead.
class CheckInRefused extends StatelessWidget {
  /// Refused with [error].
  const new(this.error, {required this.onAgain, super.key});

  /// What the server said.
  final RefusedError error;

  /// Scans again.
  final VoidCallback onAgain;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final opensAt = switch (error.body['opensAt']) {
      final String text => DateTime.tryParse(text),
      _ => null,
    };
    void back() => goBack(context);
    final (glyph, tone, title, text, action) = switch (error.code) {
      'nothing_today' => (
        ShifaGlyphs.calendar,
        ShifaIconBoxTone.quiet,
        words.patientAppNothingTodayTitle,
        words.patientAppNothingTodayText,
        MainButton(
          words.patientAppOpenAppointments,
          () => context.go(Routes.appointments),
        ),
      ),
      'approval_waiting' => (
        ShifaGlyphs.clock,
        ShifaIconBoxTone.warning,
        words.patientAppApprovalFirstTitle,
        words.patientAppApprovalFirstText,
        MainButton(words.patientAppFine, back),
      ),
      'check_in_off' || 'reception_only' => (
        ShifaGlyphs.buildings,
        ShifaIconBoxTone.quiet,
        words.patientAppCheckInOffTitle,
        error.code == 'check_in_off'
            ? words.patientAppCheckInOffText
            : words.patientAppCheckInReception,
        MainButton(words.patientAppFine, back),
      ),
      'too_early' => (
        ShifaGlyphs.clock,
        ShifaIconBoxTone.warning,
        words.patientAppEarlyTitle,
        opensAt == null
            ? words.patientAppEarlyTextPlain
            : words.patientAppEarlyText(time: words.clock(opensAt)),
        MainButton(words.patientAppFine, back),
      ),
      _ => (
        ShifaGlyphs.qr,
        ShifaIconBoxTone.warning,
        words.patientAppCodeInvalidTitle,
        words.patientAppCodeInvalidText,
        MainButton(words.patientAppScanAgain, onAgain),
      ),
    };
    return AppPage(
      title: words.patientAppCheckInTitle,
      centred: true,
      foot: [action],
      children: [
        OneThing(glyph: glyph, tone: tone, title: title, lines: [text]),
      ],
    );
  }
}
