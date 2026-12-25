import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:shifa_ui/shifa_ui.dart';

const _weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/// What the app says of papers and their days.
extension FileWords on AppWords {
  /// «وصفة طبية»; an attachment by the name its clinic gave it.
  String paperTitle(Paper paper) => switch (paper.kind) {
    PaperKind.prescription => patientFilePaperPrescription,
    PaperKind.leave => patientFilePaperLeave,
    PaperKind.report => patientFilePaperReport,
    PaperKind.referral => patientFilePaperReferral,
    PaperKind.summary => patientFilePaperSummary,
    PaperKind.attachment => paper.title ?? patientFilePaperAttachment,
  };

  /// «وصفات»: many of them.
  String paperKinds(PaperKind kind) => switch (kind) {
    PaperKind.prescription => patientFileKindPrescriptions,
    PaperKind.leave => patientFileKindLeaves,
    PaperKind.report => patientFileKindReports,
    PaperKind.referral => patientFileKindReferrals,
    PaperKind.summary => patientFileKindSummaries,
    PaperKind.attachment => patientFileKindAttachments,
  };

  /// «الأربعاء 16/12/2026», of a day of the clinic's calendar.
  String weekdayDate(DateTime day) => patientFileDay(
    weekday: _weekdays[day.weekday - 1],
    date: ltr(dateText(day)),
  );

  /// The band without a connection: from when what is shown was kept.
  String savedBand(DateTime? savedAt, DateTime now) {
    if (savedAt == null) return patientAppOfflineBand;
    final local = clinicTime(savedAt);
    final today = clinicDayStart(savedAt) == clinicDayStart(now);
    return patientFileOfflineSaved(
      day: today ? 'today' : 'other',
      when: ltr(today ? clockText(local) : dateText(local)),
    );
  }
}

/// The picture of a kind of paper.
ShifaGlyphData paperGlyph(PaperKind kind) => switch (kind) {
  PaperKind.prescription => ShifaGlyphs.medicines,
  PaperKind.leave || PaperKind.report => ShifaGlyphs.document,
  PaperKind.referral => ShifaGlyphs.arrowForward,
  PaperKind.summary => ShifaGlyphs.stethoscope,
  PaperKind.attachment => ShifaGlyphs.picture,
};
