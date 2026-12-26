import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/booking_state.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointments_repository.dart';

/// What was sent to be booked, until the server has said what came of it.
class SentBooking {
  /// Of the booking; the same across every retry, so that it is booked once.
  String id = newId();

  /// The booking as it was sent, while it may stand without the app knowing:
  /// its answer was lost.
  BookingState? as;

  /// For another booking, or once nothing is open any more.
  void renew() {
    id = newId();
    as = null;
  }

  /// The appointment when it was booked after all and still stands, null when
  /// not. Throws while nobody can say. The id stays when nothing has it:
  /// should the first try still arrive, the next one meets it. One that was
  /// called off, declined or is over has used it.
  Future<Appointment?> find(AppointmentsRepository appointments) async {
    final sent = as;
    if (sent == null) return null;
    try {
      final booked = Appointment.fromJson(await appointments.one(id));
      if (booked.stands) return booked;
      if (identical(as, sent)) renew();
      return null;
    } on RefusedError catch (error) {
      if (error.status != 404) rethrow;
      if (identical(as, sent)) as = null;
      return null;
    }
  }

  /// What is known after a try that ended in [error], with [before] sent
  /// already when an earlier answer was lost: the appointment when one of
  /// them booked it, or whether it is certain that none did.
  Future<({Appointment? booked, bool known})> after(
    AppError error, {
    required BookingState? before,
    required AppointmentsRepository appointments,
  }) async {
    final sent = as;
    final tried = id;
    switch (error) {
      // Nothing was asked of the server: as before this try.
      case OfflineError(unsent: true) || TooOldError() || SessionError():
        as = before;
        return (booked: null, known: before == null);
      case OfflineError():
        return (booked: null, known: false);
      case RefusedError() || TooManyError() || ServerError():
        final taken = error is RefusedError && error.code == _taken;
        final failed = error is ServerError;
        if (before != null || taken || failed) {
          try {
            final booked = await find(appointments);
            if (booked != null) return (booked: booked, known: true);
          } on Object {
            return (booked: null, known: false);
          }
        }
        // The id is somebody else's.
        if (taken) renew();
        // It may be busy with it still: asked for again before a new hold.
        as = failed && id == tried ? sent : null;
        return (booked: null, known: true);
    }
  }

  static const _taken = 'appointment_id_taken';
}
