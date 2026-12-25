import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';

/// What a doctor treats, as the platform verified it.
enum Specialty {
  /// «طب عام».
  general,

  /// «أسنان».
  dental,

  /// «عظمية».
  orthopedics;

  /// From the server's model; one a newer server knows has no name here.
  static Specialty? of(api.MedicalSpecialty? specialty) => switch (specialty) {
    api.MedicalSpecialty.general => general,
    api.MedicalSpecialty.dental => dental,
    api.MedicalSpecialty.orthopedics => orthopedics,
    _ => null,
  };

  /// The server's own word.
  api.MedicalSpecialty get wire => switch (this) {
    general => api.MedicalSpecialty.general,
    dental => api.MedicalSpecialty.dental,
    orthopedics => api.MedicalSpecialty.orthopedics,
  };
}

/// What a visit costs, as the clinic shows it before booking.
@immutable
class ShownFee {
  /// [minor] of [currency] for [name]; asked for at the clinic without them.
  const new({this.minor, this.currency, this.name});

  /// From the server's model.
  factory of(api.Fee fee) => fee.kind == api.FeeKind.service
      ? ShownFee(
          minor: int.tryParse(fee.amount ?? ''),
          currency: fee.currency?.json,
          name: fee.name,
        )
      : const ShownFee();

  /// Hundredths of the currency.
  final int? minor;

  /// `SYP`, `TRY` or `USD`.
  final String? currency;

  /// «المعاينة».
  final String? name;

  /// Whether the clinic shows an amount.
  bool get known => minor != null && currency != null;
}

/// A doctor as the search, a clinic's page and the favourites show them.
@immutable
class Doctor {
  /// The doctor [name] of the clinic at [address].
  const new({
    required this.address,
    required this.slug,
    required this.name,
    required this.clinic,
    required this.places,
    required this.specialty,
    required this.verified,
    required this.online,
    required this.next,
    required this.fee,
    this.about,
  });

  /// One found by the search.
  factory found(api.FoundDoctor doctor) => Doctor(
    address: doctor.address,
    slug: doctor.slug,
    name: _titled(doctor.name, doctor.title),
    clinic: doctor.clinicName,
    places: doctor.places,
    specialty: Specialty.of(doctor.specialty),
    verified: doctor.verified,
    online: doctor.online == api.OnlineState.valueOn,
    next: _nearest(doctor.branches),
    fee: ShownFee.of(doctor.fee),
    about: doctor.text,
  );

  /// One of the clinic called [clinic] at [address].
  factory ofClinic(
    api.PublicDoctor doctor, {
    required String address,
    required String clinic,
    List<String> places = const [],
  }) => Doctor(
    address: address,
    slug: doctor.slug,
    name: _titled(doctor.name, doctor.title),
    clinic: clinic,
    places: places,
    specialty: Specialty.of(doctor.specialty),
    verified: doctor.verified,
    online: doctor.online == api.OnlineState.valueOn,
    next: _nearest(doctor.branches),
    fee: ShownFee.of(doctor.fee),
    about: doctor.text,
  );

  static String _titled(String name, api.PublicTitle title) =>
      '${title.json ?? ''} $name'.trim();

  static Nearest? _nearest(List<api.PublicDoctorBranch> branches) {
    final times = [
      for (final branch in branches)
        if (branch.next case final next?) Nearest.of(next),
    ]..sort(Nearest.compare);
    return times.firstOrNull;
  }

  /// The clinic's address on the site.
  final String address;

  /// The doctor's own, under it.
  final String slug;

  /// «د. سامر حداد».
  final String name;

  /// The clinic's name.
  final String clinic;

  /// The branches, by their own names.
  final List<String> places;

  /// What they treat.
  final Specialty? specialty;

  /// Whether the platform checked their licence.
  final bool verified;

  /// Whether the app may book here.
  final bool online;

  /// The nearest time; null when it could not be read.
  final Nearest? next;

  /// The first visit's price.
  final ShownFee fee;

  /// What they say of themselves.
  final String? about;

  /// How the doctor is told from every other.
  String get key => '$address/$slug';
}

/// A clinic that the typed name fits.
@immutable
class FoundClinic {
  /// The clinic [name] at [address].
  const new({required this.address, required this.name, this.area});

  /// Its address on the site.
  final String address;

  /// Its name.
  final String name;

  /// Where it is.
  final String? area;
}

/// One page of what a search found.
@immutable
class SearchFound {
  /// [doctors] of [total].
  const new({
    required this.doctors,
    required this.clinics,
    required this.total,
    this.cursor,
  });

  /// From the server's model.
  factory of(api.DoctorSearchResult result) => SearchFound(
    doctors: [for (final doctor in result.doctors) Doctor.found(doctor)],
    clinics: [
      for (final clinic in result.clinics)
        FoundClinic(
          address: clinic.address,
          name: clinic.name,
          area: clinic.area,
        ),
    ],
    total: result.total,
    cursor: result.nextCursor,
  );

  /// In the order the page says.
  final List<Doctor> doctors;

  /// On the first page only.
  final List<FoundClinic> clinics;

  /// Of doctors.
  final int total;

  /// Leads to the next page; null at the end.
  final String? cursor;

  /// This page and [next] after it.
  SearchFound followedBy(SearchFound next) => SearchFound(
    doctors: [...doctors, ...next.doctors],
    clinics: clinics,
    total: next.total,
    cursor: next.cursor,
  );
}

/// A place a search is narrowed to.
@immutable
class Place {
  /// The place called [name].
  const new({required this.id, required this.name, this.areas = const []});

  /// The server's id.
  final String id;

  /// «حلب».
  final String name;

  /// The areas of a city.
  final List<Place> areas;
}

/// What a search can be narrowed to: only what has a doctor in it.
@immutable
class SearchPlaces {
  /// [cities] and [specialties].
  const new({required this.cities, required this.specialties});

  /// From the server's model.
  factory of(api.PublicPlaces places) => SearchPlaces(
    cities: [
      for (final city in places.cities)
        Place(
          id: city.id,
          name: city.name,
          areas: [
            for (final area in city.areas) Place(id: area.id, name: area.name),
          ],
        ),
    ],
    specialties: [
      for (final specialty in places.specialties) ?Specialty.of(specialty),
    ],
  );

  /// With their areas.
  final List<Place> cities;

  /// Those with a listed doctor.
  final List<Specialty> specialties;
}

/// A doctor the account keeps.
@immutable
class Favourite {
  /// The doctor [name] of [clinic].
  const new({
    required this.address,
    required this.slug,
    required this.name,
    required this.clinic,
    this.doctor,
  });

  /// From the server's model.
  factory of(api.Favourite kept) => Favourite(
    address: kept.address,
    slug: kept.slug,
    name: kept.doctorName,
    clinic: kept.clinicName,
    doctor: switch (kept.doctor) {
      null => null,
      final doctor => Doctor.found(doctor),
    },
  );

  /// The clinic's address.
  final String address;

  /// The doctor's, under it.
  final String slug;

  /// As it was when it was kept.
  final String name;

  /// As it was when it was kept.
  final String clinic;

  /// The doctor now; null once the page is gone.
  final Doctor? doctor;

  /// How the doctor is told from every other.
  String get key => '$address/$slug';
}
