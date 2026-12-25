import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';

/// Where on the map.
typedef MapPin = ({double lat, double lng});

/// A branch of a clinic, as its page shows it.
@immutable
class Branch {
  /// The branch [name].
  const new({
    required this.slug,
    required this.name,
    required this.week,
    this.address,
    this.landmark,
    this.phone,
    this.pin,
    this.openUntil,
    this.city,
  });

  /// From the server's model.
  factory of(api.PublicBranch branch) => Branch(
    slug: branch.slug,
    name: branch.name,
    address: branch.address,
    landmark: branch.landmark,
    phone: branch.phone,
    pin: switch (branch.pin) {
      null => null,
      final pin => (lat: pin.lat.toDouble(), lng: pin.lng.toDouble()),
    },
    openUntil: branch.openNow?.until,
    city: branch.city,
    week: {
      for (final day in branch.hours)
        day.weekday: [
          for (final range in day.ranges) (from: range.start, to: range.end),
        ],
    },
  );

  /// Its address under the clinic's.
  final String slug;

  /// «فرع الشهباء».
  final String name;

  /// The street and the building.
  final String? address;

  /// What it is near.
  final String? landmark;

  /// Its own phone.
  final String? phone;

  /// On the map.
  final MapPin? pin;

  /// Until when it is open now; null while it is closed.
  final DateTime? openUntil;

  /// «حلب».
  final String? city;

  /// The usual hours, by weekday from Sunday (0).
  final Map<int, List<({String from, String to})>> week;
}

/// A doctor's own page in one branch, or the branches to choose from.
@immutable
class DoctorPage {
  /// The page of [doctor].
  const new({
    required this.doctor,
    required this.phone,
    required this.branch,
    required this.next,
    required this.days,
    required this.branches,
    required this.others,
  });

  /// From the server's model.
  factory of(api.PublicDoctorPage page) => DoctorPage(
    doctor: Doctor.ofClinic(
      page.doctor,
      address: page.address,
      clinic: page.clinicName,
    ),
    phone: page.branch?.phone ?? page.phone,
    branch: switch (page.branch) {
      null => null,
      final branch => Branch.of(branch),
    },
    next: switch (page.next) {
      null => null,
      final next => Nearest.of(next),
    },
    days: [for (final day in page.days) FreeDay.of(day)],
    branches: [
      for (final choice in page.branches)
        (
          branch: Branch.of(choice.branch),
          next: switch (choice.next) {
            null => null,
            final next => Nearest.of(next),
          },
        ),
    ],
    others: [
      for (final other in page.others)
        (
          slug: other.slug,
          name: other.name,
          specialty: Specialty.of(other.specialty),
        ),
    ],
  );

  /// Whose.
  final Doctor doctor;

  /// The branch's phone, or the clinic's.
  final String? phone;

  /// Null while there are [branches] to choose from.
  final Branch? branch;

  /// The first free time or number.
  final Nearest? next;

  /// The nearest days with something free.
  final List<FreeDay> days;

  /// To choose from; empty for a doctor in one branch.
  final List<({Branch branch, Nearest? next})> branches;

  /// The other doctors of the clinic.
  final List<({String slug, String name, Specialty? specialty})> others;
}

/// A kind of visit that is booked online.
@immutable
class VisitType {
  /// The kind [name] of [minutes].
  const new({
    required this.id,
    required this.name,
    required this.minutes,
    required this.fee,
    this.bring,
  });

  /// From the server's model.
  factory of(api.PublicType type) => VisitType(
    id: type.id,
    name: type.name,
    minutes: type.minutes,
    fee: ShownFee.of(type.fee),
    bring: type.bring,
  );

  /// The server's id.
  final String id;

  /// «معاينة أولى».
  final String name;

  /// How long.
  final int minutes;

  /// Its price.
  final ShownFee fee;

  /// What to have in hand.
  final String? bring;
}

/// A clinic's own page.
@immutable
class ClinicPage {
  /// The clinic [name].
  const new({
    required this.name,
    required this.address,
    required this.stopped,
    required this.phone,
    required this.branches,
    required this.doctors,
  });

  /// From the server's model.
  factory of(api.PublicClinic clinic) {
    final branches = clinic.branches ?? const [];
    String? nameOf(String slug) =>
        branches.where((b) => b.slug == slug).firstOrNull?.name;
    return ClinicPage(
      name: clinic.name,
      address: clinic.address,
      stopped: clinic.state == api.PublicClinicState.stopped,
      phone: clinic.phone,
      branches: [for (final branch in branches) Branch.of(branch)],
      doctors: [
        for (final doctor in clinic.doctors ?? const <api.PublicDoctor>[])
          Doctor.ofClinic(
            doctor,
            address: clinic.address,
            clinic: clinic.name,
            places: [for (final at in doctor.branches) ?nameOf(at.slug)],
          ),
      ],
    );
  }

  /// Its name.
  final String name;

  /// Its address on the site.
  final String address;

  /// Whether the page is stopped: only the name and the phone are left.
  final bool stopped;

  /// Its phone.
  final String? phone;

  /// Its branches.
  final List<Branch> branches;

  /// Its doctors, the nearest free time first.
  final List<Doctor> doctors;
}
