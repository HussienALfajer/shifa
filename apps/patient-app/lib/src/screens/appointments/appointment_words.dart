import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// `self`, `f` or `m`: how Arabic speaks of the patient of [item]. A person
/// who is not in [family] is spoken of by name only.
String whoOf(Family? family, Appointment item) {
  if (item.relation == Relation.self) return 'self';
  final person = family?.person(item.personId ?? '');
  return person?.female ?? false ? 'f' : 'm';
}

/// What the app says of an appointment.
extension AppointmentWords on AppWords {
  /// «غدًا الخميس 24/12 · 10:15», «اليوم · رقم 31 · نحو 11:50».
  String whenOf(Appointment item, DateTime now) => switch (item.number) {
    null => appointmentWhen(this, item.startsAt, now),
    final number => [
      numberOn(item.startsAt, number.number, now),
      patientAppAround(time: clock(number.expectedAt)),
    ].join(' · '),
  };

  /// «د. سامر حداد · طب عام».
  String doctorOf(Appointment item) => [
    item.doctor.name,
    specialtyName(item.doctor.specialty),
  ].where((part) => part.isNotEmpty).join(' · ');

  /// «مجمع النجار الطبي · الشهباء».
  String placeOfVisit(Appointment item) =>
      clinicAt(item.place.clinic, item.place.branch);

  /// How [item] stands, with a [change] of it that is still on the phone;
  /// null when there is nothing to say.
  ShifaBadge? badgeOf(Appointment item, WaitingChange? change) {
    if (change != null && change.refused == null) {
      return _badge(
        change.change == Change.cancel
            ? patientAppCancelWaits
            : patientAppConfirmWaits,
        ShifaStatusTone.warning,
        ShifaGlyphs.offline,
      );
    }
    if (item.unavailable) {
      return _badge(
        patientAppStateUnavailable,
        ShifaStatusTone.warning,
        ShifaGlyphs.warning,
      );
    }
    return switch (item.state) {
      AppointmentState.waiting => _badge(
        patientAppAppointmentWaiting,
        ShifaStatusTone.warning,
        ShifaGlyphs.clock,
      ),
      AppointmentState.declined => _badge(
        patientAppStateDeclined,
        ShifaStatusTone.danger,
        ShifaGlyphs.close,
      ),
      AppointmentState.unanswered => _badge(
        patientAppStateUnanswered,
        ShifaStatusTone.warning,
        ShifaGlyphs.clock,
      ),
      AppointmentState.cancelled when item.cancelledBy == Canceller.clinic =>
        _badge(
          patientAppStateByClinic,
          ShifaStatusTone.danger,
          ShifaGlyphs.close,
        ),
      AppointmentState.cancelled => _badge(
        item.cancelledBy == Canceller.patient
            ? patientAppStateByYou
            : patientAppAppointmentCancelled,
        ShifaStatusTone.neutral,
        ShifaGlyphs.close,
      ),
      AppointmentState.past when item.papers > 0 => _badge(
        patientAppStateVisited,
        ShifaStatusTone.neutral,
        ShifaGlyphs.check,
      ),
      AppointmentState.past => null,
      AppointmentState.booked when item.confirmedAt != null => _badge(
        patientAppAppointmentConfirmed,
        ShifaStatusTone.success,
        ShifaGlyphs.check,
      ),
      AppointmentState.booked when item.can(AppointmentAct.confirm) => _badge(
        patientAppAppointmentAskConfirm,
        ShifaStatusTone.info,
        ShifaGlyphs.calendar,
      ),
      AppointmentState.booked when item.can(AppointmentAct.follow) => _badge(
        patientAppStateToday,
        ShifaStatusTone.info,
        ShifaGlyphs.clock,
      ),
      AppointmentState.booked => null,
    };
  }

  /// What a refused [change] of an appointment means, in a title and a line.
  (String, String) refusalOf(WaitingChange change) =>
      refusalWords(change.change, change.refused);

  /// See [refusalOf]; [code] is the server's.
  (String, String) refusalWords(Change change, String? code) => switch ((
    change,
    code,
  )) {
    // Nothing changed, and confirming again cannot work.
    (Change.confirm, 'call_clinic') => (
      patientAppConfirmRefusedTitle,
      patientAppUnavailableTitle,
    ),
    (Change.confirm, _) => (
      patientAppConfirmRefusedTitle,
      patientAppConfirmRefusedStale,
    ),
    (_, 'too_late') => (
      patientAppCancelRefusedTitle,
      patientAppCancelRefusedLate,
    ),
    (_, 'call_clinic') => (patientAppCancelRefusedTitle, patientAppLateTitle),
    (_, 'already_called') => (
      patientAppCancelNumberRefused,
      patientAppCancelNumberRefusedCalled,
    ),
    _ => (patientAppCancelRefusedTitle, patientAppCancelRefusedStale),
  };
}

ShifaBadge _badge(String label, ShifaStatusTone tone, ShifaGlyphData glyph) =>
    ShifaBadge(label: label, tone: tone, glyph: glyph);
