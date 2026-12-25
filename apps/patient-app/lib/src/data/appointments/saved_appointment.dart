import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// How a kept appointment stood when it was last seen.
enum SavedAppointmentStatus {
  /// Booked; nothing to say about it.
  booked,

  /// The clinic waits for the patient to confirm.
  toConfirm,

  /// The patient confirmed.
  confirmed,

  /// The clinic has not approved it yet.
  waiting,

  /// Called off.
  cancelled,
}

/// An appointment as the phone keeps it, in this app's own shape: a version
/// too old to talk to the server can still read it (criteria 34 and 57). The
/// slice that reads appointments from the server (A-11b-05) writes these.
@immutable
class SavedAppointment {
  /// The appointment [id].
  const new({
    required this.id,
    required this.startsAt,
    required this.person,
    required this.doctor,
    required this.place,
    this.status = SavedAppointmentStatus.booked,
    this.phone,
  });

  /// Reads what [toJson] wrote; null when it cannot.
  static SavedAppointment? tryParse(String id, Json json) => switch (json) {
    {
      'startsAt': final String startsAt,
      'person': final String person,
      'doctor': final String doctor,
      'place': final String place,
    } =>
      switch (DateTime.tryParse(startsAt)) {
        final at? => SavedAppointment(
          id: id,
          startsAt: at.toUtc(),
          person: person,
          doctor: doctor,
          place: place,
          status:
              SavedAppointmentStatus.values.asNameMap()[json['status']] ??
              SavedAppointmentStatus.booked,
          phone: switch (json['phone']) {
            final String phone => phone,
            _ => null,
          },
        ),
        null => null,
      },
    _ => null,
  };

  /// The name of the documents in the store.
  static const kind = 'appointment';

  /// Its id.
  final String id;

  /// When, in UTC.
  final DateTime startsAt;

  /// Whose.
  final String person;

  /// The doctor and the specialty.
  final String doctor;

  /// The clinic and the branch.
  final String place;

  /// How it stood.
  final SavedAppointmentStatus status;

  /// The clinic's phone; null when none was known.
  final String? phone;

  /// What the store keeps.
  Json toJson() => {
    'startsAt': startsAt.toIso8601String(),
    'person': person,
    'doctor': doctor,
    'place': place,
    'status': status.name,
  };
}

/// The kept appointments and when the oldest of them was last seen.
typedef SavedAppointments = ({List<SavedAppointment> items, DateTime? savedAt});

/// The appointments in [docs] that are not before [from], the nearest first.
SavedAppointments savedAppointmentsOf(
  List<StoredDoc> docs, {
  required DateTime from,
}) {
  final items = <SavedAppointment>[];
  DateTime? savedAt;
  for (final doc in docs) {
    final item = SavedAppointment.tryParse(doc.id, doc.body);
    if (item == null || item.startsAt.isBefore(from)) continue;
    items.add(item);
    if (savedAt == null || doc.savedAt.isBefore(savedAt)) {
      savedAt = doc.savedAt;
    }
  }
  items.sort((a, b) => a.startsAt.compareTo(b.startsAt));
  return (items: items, savedAt: savedAt);
}
