import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// Which page of which doctor; `branch` for one who works in several.
typedef DoctorAt = ({String address, String slug, String? branch});

/// The published doctors and clinics: what anyone may read. Asked without
/// saying who asks.
class DoctorsRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// How many days one read of free time covers.
  static const window = 14;

  /// What fits; the next page from [cursor].
  Future<SearchFound> search({
    String text = '',
    String? city,
    String? area,
    Specialty? specialty,
    String? cursor,
  }) async => SearchFound.of(
    await answerOf(
      _api.publicDoctorSearch(
        body: api.DoctorSearch(
          text: text.isEmpty ? null : text,
          city: city,
          area: area,
          specialty: specialty?.wire,
          cursor: cursor,
        ),
      ),
    ),
  );

  /// The cities, areas and specialties, as they are kept on the phone.
  Future<Json> places() async => plainJson(await answerOf(_api.publicPlaces()));

  /// A doctor's page.
  Future<DoctorPage> doctor(DoctorAt at) async => DoctorPage.of(
    await answerOf(
      _api.publicDoctor(address: at.address, slug: at.slug, branch: at.branch),
    ),
  );

  /// A clinic's page.
  Future<ClinicPage> clinic(String address) async =>
      ClinicPage.of(await answerOf(_api.publicClinic(address: address)));

  /// The kinds of visit booked online there.
  Future<List<VisitType>> types(DoctorAt at) async {
    final types = await answerOf(
      _api.publicDoctorTypes(
        address: at.address,
        slug: at.slug,
        branch: at.branch,
      ),
    );
    return [for (final type in types.items) VisitType.of(type)];
  }

  /// The free time of the kind [typeId] for [days] days from the clinics' day
  /// that starts at [from], the nearest of all, and the last day there is.
  Future<({List<FreeDay> days, Nearest nearest, DateTime until})> freeTime(
    DoctorAt at, {
    required String typeId,
    required DateTime from,
    int days = window,
  }) async {
    final free = await answerOf(
      _api.publicDoctorFreeTime(
        address: at.address,
        slug: at.slug,
        branch: at.branch,
        typeId: typeId,
        from: clinicDayKey(from),
        days: days,
      ),
    );
    return (
      days: [for (final day in free.days) FreeDay.of(day)],
      nearest: Nearest.of(free.nearest),
      until: clinicDayOf(free.searchedUntil),
    );
  }

  /// The doctors the account keeps, as they are kept on the phone.
  Future<Json> favourites() async =>
      plainJson(await answerOf(_api.patientFavourites()));

  /// Keeps a doctor.
  Future<Json> addFavourite(String address, String slug) async => plainJson(
    await answerOf(
      _api.patientFavouriteAdd(address: address, doctorSlug: slug),
    ),
  );

  /// Keeps it no longer.
  Future<Json> removeFavourite(String address, String slug) async => plainJson(
    await answerOf(
      _api.patientFavouriteRemove(address: address, doctorSlug: slug),
    ),
  );
}
