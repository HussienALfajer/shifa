import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What anyone may read of doctors and clinics.
final doctorsRepositoryProvider = Provider<DoctorsRepository>(
  (ref) => DoctorsRepository(ref.watch(shifaApiProvider).core),
);

/// The cities, areas and specialties; kept.
final placesProvider = NotifierProvider<PlacesNotifier, Loaded<SearchPlaces>>(
  PlacesNotifier.new,
);

/// See [placesProvider].
class PlacesNotifier extends CachedNotifier<SearchPlaces> {
  @override
  String get kind => 'places';

  @override
  bool get personal => false;

  @override
  Future<Json> ask() => ref.read(doctorsRepositoryProvider).places();

  @override
  SearchPlaces read(Json json) =>
      SearchPlaces.of(api.PublicPlaces.fromJson(json));
}

/// The doctors an account keeps, the last one first.
@immutable
class Favourites {
  /// Of [items].
  const new(this.items);

  /// The doctors.
  final List<Favourite> items;

  /// Whether [doctor] is one of them.
  bool has(Doctor doctor) => items.any((kept) => kept.key == doctor.key);
}

/// «المفضلة»; kept on the phone.
final favouritesProvider =
    NotifierProvider<FavouritesNotifier, Loaded<Favourites>>(
      FavouritesNotifier.new,
    );

/// See [favouritesProvider].
class FavouritesNotifier extends CachedNotifier<Favourites> {
  @override
  String get kind => 'favourites';

  DoctorsRepository get _doctors => ref.read(doctorsRepositoryProvider);

  @override
  Future<Json> ask() => _doctors.favourites();

  @override
  Favourites read(Json json) => Favourites([
    for (final kept in api.FavouriteList.fromJson(json).items)
      Favourite.of(kept),
  ]);

  /// Keeps the doctor [slug] of the clinic at [address], or no longer.
  Future<void> choose(String address, String slug, {required bool on}) async =>
      await take(
        on
            ? await _doctors.addFavourite(address, slug)
            : await _doctors.removeFavourite(address, slug),
      );
}

/// The nearest doctors of all, before anything is searched for.
final FutureProvider<List<Doctor>> nearestDoctorsProvider =
    FutureProvider.autoDispose<List<Doctor>>(
      (ref) async =>
          (await ref.watch(doctorsRepositoryProvider).search()).doctors,
      retry: (_, _) => null,
    );

/// A doctor's page.
final FutureProviderFamily<DoctorPage, DoctorAt> doctorPageProvider =
    FutureProvider.autoDispose.family<DoctorPage, DoctorAt>(
      (ref, at) => ref.watch(doctorsRepositoryProvider).doctor(at),
      retry: (_, _) => null,
    );

/// A clinic's page, by its address.
final FutureProviderFamily<ClinicPage, String> clinicPageProvider =
    FutureProvider.autoDispose.family<ClinicPage, String>(
      (ref, address) => ref.watch(doctorsRepositoryProvider).clinic(address),
      retry: (_, _) => null,
    );

/// Which free time: of a doctor, for a kind of visit.
typedef FreeTimeOf = ({DoctorAt at, String typeId});

/// The days a patient chooses from; `whole` once the last one is there.
typedef FreeDays = ({List<FreeDay> days, bool whole});

/// Every day that can be booked, the nearest two weeks first and the rest
/// after them.
final AsyncNotifierProviderFamily<FreeDaysNotifier, FreeDays, FreeTimeOf>
freeDaysProvider = AsyncNotifierProvider.autoDispose
    .family<FreeDaysNotifier, FreeDays, FreeTimeOf>(
      FreeDaysNotifier.new,
      retry: (_, _) => null,
    );

/// See [freeDaysProvider].
class FreeDaysNotifier extends AsyncNotifier<FreeDays> {
  /// Of [of].
  new(this.of);

  /// Whose, and for what.
  final FreeTimeOf of;

  @override
  Future<FreeDays> build() async {
    final first = await _read(ref.read(nowProvider)());
    _more(first.days, first.until).ignore();
    return (days: first.days, whole: _whole(first.days, first.until));
  }

  Future<({List<FreeDay> days, Nearest nearest, DateTime until})> _read(
    DateTime from,
  ) => ref
      .read(doctorsRepositoryProvider)
      .freeTime(of.at, typeId: of.typeId, from: from);

  static bool _whole(List<FreeDay> days, DateTime until) =>
      days.isEmpty || !days.last.start.isBefore(until);

  Future<void> _more(List<FreeDay> read, DateTime until) async {
    // After [build]'s own answer.
    await null;
    var days = read;
    while (!_whole(days, until)) {
      final next = await _read(days.last.start.add(const Duration(days: 1)));
      if (!ref.mounted) return;
      days = [...days, ...next.days];
      state = AsyncData((
        days: days,
        whole: next.days.isEmpty || _whole(days, until),
      ));
      if (next.days.isEmpty) return;
    }
  }
}
