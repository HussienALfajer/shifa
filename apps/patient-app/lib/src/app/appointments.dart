import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart'
    show AsyncNotifierProviderFamily, NotifierProviderFamily;
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/data/appointments/appointments_repository.dart';
import 'package:patient_app/src/data/appointments/saved_appointment.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';
import 'package:patient_app/src/l10n/generated/app_words_ar.dart';

/// The appointments' requests.
final appointmentsRepositoryProvider = Provider<AppointmentsRepository>(
  (ref) => AppointmentsRepository(ref.watch(shifaApiProvider).core),
);

/// Asks [refresh] again once a person or a chart joined or left the family:
/// the appointments and papers of a removed one leave the phone with it.
void _withFamily(Ref ref, Future<void> Function() refresh) => ref.listen(
  familyProvider.select((family) => _charts(family.value)),
  (was, now) {
    if (was != null && now != null) unawaited(refresh());
  },
);

/// Who is in the family and which charts are linked, in one word.
String? _charts(Family? family) => family?.people
    .map((person) => [person.id, for (final link in person.links) link.id])
    .join();

/// «الرئيسية»; kept on the phone.
final homeProvider = NotifierProvider<HomeNotifier, Loaded<HomeNow>>(
  HomeNotifier.new,
);

/// See [homeProvider].
class HomeNotifier extends CachedNotifier<HomeNow> {
  @override
  String get kind => 'home';

  @override
  Loaded<HomeNow> build() {
    _withFamily(ref, refresh);
    return super.build();
  }

  @override
  Future<Json> ask() => ref.read(appointmentsRepositoryProvider).home();

  /// The turns of an earlier day are over.
  @override
  Future<StoredDoc?> kept(PatientStore store) async {
    final doc = await super.kept(store);
    if (doc == null || TurnNotifier.isToday(doc, ref.read(nowProvider)())) {
      return doc;
    }
    return StoredDoc(
      id: doc.id,
      body: {...doc.body, 'turns': const <Object?>[]},
      savedAt: doc.savedAt,
    );
  }

  @override
  HomeNow read(Json json) => HomeNow.fromJson(json);
}

/// The family's appointments; kept on the phone.
final appointmentsProvider =
    NotifierProvider<AppointmentsNotifier, Loaded<AppointmentList>>(
      AppointmentsNotifier.new,
    );

/// See [appointmentsProvider].
class AppointmentsNotifier extends CachedNotifier<AppointmentList> {
  /// The name of the document in the store.
  static const keptAs = 'appointments';

  @override
  String get kind => keptAs;

  @override
  Loaded<AppointmentList> build() {
    _withFamily(ref, refresh);
    return super.build();
  }

  @override
  Future<Json> ask() => ref.read(appointmentsRepositoryProvider).list();

  @override
  AppointmentList read(Json json) => AppointmentList.fromJson(json);

  /// Keeps them too in the shape an app too old to ask can still read
  /// (criterion 57), and forgets the turns of those that are over.
  @override
  Future<void> answered(AppointmentList value, PatientStore store) async {
    await store.replaceDocs(const AccountPart(), SavedAppointment.kind, {
      for (final item in value.coming)
        if (_savedStatus(item) case final status?)
          item.id: SavedAppointment(
            id: item.id,
            startsAt: item.startsAt,
            person: item.fullName,
            doctor: [
              item.doctor.name,
              if (item.doctor.specialty case final specialty?)
                AppWordsAr().patientAppSpecialty(key: specialty.name),
            ].join(' · '),
            place: '${item.place.clinic} · ${item.place.branch}',
            status: status,
            phone: item.place.phone,
          ).toJson(),
    });
    final coming = {for (final item in value.coming) item.id};
    for (final turn in await store.docs(TurnNotifier.keptAs)) {
      if (coming.contains(turn.id)) continue;
      await store.removeDoc(const AccountPart(), TurnNotifier.keptAs, turn.id);
    }
  }

  static SavedAppointmentStatus? _savedStatus(Appointment item) =>
      switch (item.state) {
        AppointmentState.waiting => SavedAppointmentStatus.waiting,
        AppointmentState.booked when item.confirmedAt != null =>
          SavedAppointmentStatus.confirmed,
        AppointmentState.booked when item.can(AppointmentAct.confirm) =>
          SavedAppointmentStatus.toConfirm,
        AppointmentState.booked => SavedAppointmentStatus.booked,
        _ => null,
      };
}

/// One appointment; the list's own copy until the server answers.
final NotifierProviderFamily<
  AppointmentNotifier,
  Loaded<AppointmentDetail>,
  String
>
appointmentProvider = NotifierProvider.autoDispose
    .family<AppointmentNotifier, Loaded<AppointmentDetail>, String>(
      AppointmentNotifier.new,
    );

/// See [appointmentProvider].
class AppointmentNotifier extends CachedNotifier<AppointmentDetail> {
  /// The appointment [id].
  new(this.id);

  /// Which.
  final String id;

  @override
  String get kind => 'appointment_open';

  @override
  Future<Json> ask() => ref.read(appointmentsRepositoryProvider).one(id);

  @override
  AppointmentDetail read(Json json) => AppointmentDetail.fromJson(json);

  /// It is kept once, in the list and on the home, and leaves with them.
  @override
  Future<StoredDoc?> kept(PatientStore store) => _keptAppointment(store, id);

  @override
  Future<void> keep(PatientStore store, Json json) async {}
}

/// The appointment [id] as a list or the home keeps it.
Future<StoredDoc?> _keptAppointment(PatientStore store, String id) async {
  for (final (kind, lists) in const [
    (AppointmentsNotifier.keptAs, ['upcoming', 'past']),
    ('home', ['upcoming', 'turns']),
  ]) {
    final doc = await store.doc(const AccountPart(), kind, 'all');
    for (final list in lists) {
      if (doc?.body[list] case final List<Object?> items) {
        for (final entry in items) {
          // One of today stands beside its turn.
          final item = entry is Json && list == 'turns'
              ? entry['appointment']
              : entry;
          if (item is Json && item['id'] == id) {
            return StoredDoc(id: id, body: item, savedAt: doc!.savedAt);
          }
        }
      }
    }
  }
  return null;
}

/// See [_keptAppointment]; for a notification, which no screen stands behind.
Future<Appointment?> keptAppointment(PatientStore store, String id) async {
  try {
    final doc = await _keptAppointment(store, id);
    return doc == null ? null : Appointment.fromJson(doc.body);
  } on Object {
    return null;
  }
}

/// The appointments that are over, of one person or of all.
typedef PastPage = ({List<Appointment> items, String? cursor, bool adding});

/// See [PastPage]; null is everybody.
final AsyncNotifierProviderFamily<PastAppointments, PastPage, String?>
pastProvider = AsyncNotifierProvider.autoDispose
    .family<PastAppointments, PastPage, String?>(
      PastAppointments.new,
      retry: (_, _) => null,
    );

/// See [pastProvider].
class PastAppointments extends AsyncNotifier<PastPage> {
  /// Of [personId].
  new(this.personId);

  /// Whose; null is everybody's.
  final String? personId;

  @override
  Future<PastPage> build() async {
    final all = ref.watch(appointmentsProvider.select((list) => list.value));
    final kept = <Appointment>[
      for (final item in all?.past ?? const <Appointment>[])
        if (personId == null || item.personId == personId) item,
    ];
    if (personId == null || all?.cursor == null) {
      return (items: kept, cursor: all?.cursor, adding: false);
    }
    try {
      final page = await ref
          .watch(appointmentsRepositoryProvider)
          .page(personId: personId);
      return (items: page.past, cursor: page.cursor, adding: false);
    } on OfflineError {
      return (items: kept, cursor: null, adding: false);
    }
  }

  /// The next page, below what is shown.
  Future<void> more() async {
    final shown = state.value;
    if (shown == null || shown.cursor == null || shown.adding) return;
    state = AsyncData((items: shown.items, cursor: shown.cursor, adding: true));
    try {
      final next = await ref
          .read(appointmentsRepositoryProvider)
          .page(personId: personId, cursor: shown.cursor);
      if (!ref.mounted) return;
      state = AsyncData((
        items: [...shown.items, ...next.past],
        cursor: next.cursor,
        adding: false,
      ));
    } on Object {
      if (ref.mounted) state = AsyncData(shown);
      rethrow;
    }
  }
}
