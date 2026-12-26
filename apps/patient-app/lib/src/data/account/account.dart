import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';

/// The account open on this phone, as «حسابي» shows it.
@immutable
class Account {
  /// The account of [phoneMasked].
  const new({
    required this.phoneMasked,
    required this.agreed,
    required this.current,
    required this.family,
    required this.fileViewers,
    required this.sharedClinics,
    required this.devices,
    this.inOneClinic = false,
    this.deletesOn,
  });

  /// From the server's model.
  factory of(api.PatientSession session) => Account(
    phoneMasked: session.phoneMasked,
    agreed: session.consentVersion,
    current: session.currentVersion,
    family: session.family,
    fileViewers: session.fileViewers,
    sharedClinics: session.sharedClinics,
    devices: session.devices,
    inOneClinic: session.inOneClinic,
    deletesOn: session.deletesOn?.toUtc(),
  );

  /// The country's code and the last three digits.
  final String phoneMasked;

  /// The privacy text agreed to; null for none.
  final int? agreed;

  /// The privacy text in force.
  final int current;

  /// The family besides the holder.
  final int family;

  /// Who sees the holder's file.
  final int fileViewers;

  /// The clinics that see what was said of a person's health.
  final int sharedClinics;

  /// The phones the account is open on.
  final int devices;

  /// Whether a clinic's reception confirmed the number of this phone: only
  /// what is of that clinic shows, until the number itself writes.
  final bool inOneClinic;

  /// When the account goes, while it is being deleted.
  final DateTime? deletesOn;

  /// Whether the privacy text changed since it was agreed to: nothing is
  /// booked before it is agreed to again.
  bool get mustAgree => (agreed ?? 0) < current;
}
