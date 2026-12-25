import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// The family's appointments, in every clinic.
@immutable
class AppointmentList {
  /// The [coming] ones and the first page of those [past].
  const new({
    required this.coming,
    required this.past,
    this.cursor,
    this.missing = const [],
  });

  /// Reads the server's own JSON, also as the store kept it.
  factory fromJson(Json json) {
    final list = api.MyAppointmentList.fromJson(json);
    return AppointmentList(
      coming: [for (final item in list.upcoming) Appointment.of(item)],
      past: [for (final item in list.past) Appointment.of(item)],
      cursor: list.nextCursor,
      missing: [for (final clinic in list.failed) clinic.name],
    );
  }

  /// The soonest first.
  final List<Appointment> coming;

  /// The latest first.
  final List<Appointment> past;

  /// Where the next page of [past] starts; null after the last.
  final String? cursor;

  /// Clinics that could not be read just now.
  final List<String> missing;
}

/// One appointment, and the nearest free times when it came to nothing.
@immutable
class AppointmentDetail {
  /// Of [appointment].
  const new(this.appointment, {this.nearest = const []});

  /// Reads the server's own JSON, or an appointment as a list has it.
  factory fromJson(Json json) => AppointmentDetail(
    Appointment.fromJson(json),
    nearest: [
      if (json['nearest'] case final List<Object?> next)
        for (final one in next)
          if (one is Json) nearestOf(one),
    ],
  );

  /// Which.
  final Appointment appointment;

  /// Up to three times to book instead.
  final List<Nearest> nearest;
}

/// An appointment of today and its live turn, which is null when it could
/// not be read just now.
typedef TurnToday = ({Appointment appointment, Turn? turn});

/// Papers not opened yet: whose, and from which clinic.
typedef NewPapers = ({String personId, String clinic, int count});

/// What «الرئيسية» shows.
@immutable
class HomeNow {
  /// As the server says it.
  const new({
    required this.turns,
    required this.coming,
    required this.total,
    required this.papers,
    required this.unread,
    required this.missing,
  });

  /// Reads the server's own JSON, also as the store kept it.
  factory fromJson(Json json) {
    final home = api.PatientHome.fromJson(json);
    return HomeNow(
      turns: [
        for (final today in home.turns)
          (
            appointment: Appointment.of(today.appointment),
            turn: switch (today.turn) {
              null => null,
              final turn => Turn.of(turn),
            },
          ),
      ],
      coming: [for (final item in home.upcoming) Appointment.of(item)],
      total: home.total,
      papers: [
        for (final papers in home.newPapers)
          (
            personId: papers.personId,
            clinic: papers.clinicName,
            count: papers.count,
          ),
      ],
      unread: home.unread,
      missing: home.unavailable,
    );
  }

  /// Today's, the soonest first.
  final List<TurnToday> turns;

  /// The next ones after today's.
  final List<Appointment> coming;

  /// How many are to come, today's included.
  final int total;

  /// What the clinics gave and nobody opened.
  final List<NewPapers> papers;

  /// Lines of the inbox not read yet.
  final int unread;

  /// Clinics that could not be read just now.
  final List<String> missing;
}
