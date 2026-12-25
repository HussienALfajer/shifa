import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/health/health_repository.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/data/pending/pending_queue.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// The kind of an answer that waits for the connection.
const healthSaveKind = 'health.save';

/// The requests of «معلوماتي الصحية» and «من فتح ملفي».
final healthRepositoryProvider = Provider<HealthRepository>(
  (ref) => HealthRepository(ref.watch(shifaApiProvider).core),
);

/// What was said of a person's health; kept on the phone.
final NotifierProviderFamily<HealthNotifier, Loaded<PersonHealth>, String>
healthProvider = NotifierProvider.family(HealthNotifier.new);

/// A person's answers that still wait for the connection, oldest first, or
/// that the server refused.
final StreamProviderFamily<List<PendingWrite>, String> healthWaitingProvider =
    StreamProvider.family((ref, personId) {
      final store = ref.watch(appGateProvider.select((state) => state.store));
      if (store == null) return const Stream.empty();
      final part = PersonPart(personId).path;
      return store.watchPending().map(
        (writes) => [
          for (final write in writes)
            if (write.kind == healthSaveKind && write.part == part) write,
        ],
      );
    });

/// See [healthProvider].
class HealthNotifier extends CachedNotifier<PersonHealth> {
  /// Of the person [personId].
  new(this.personId);

  /// Whose health.
  final String personId;

  @override
  StorePart get part => PersonPart(personId);

  @override
  String get kind => 'health';

  @override
  Future<Json> ask() => ref.read(healthRepositoryProvider).health(personId);

  @override
  PersonHealth read(Json json) =>
      PersonHealth.of(api.PersonHealth.fromJson(json));

  /// Makes [change]; false when it waits on the phone for the connection.
  Future<bool> save(HealthChange change) async {
    final commandId = newId();
    final queue = ref.read(appGateProvider).queue;
    final earlier = await ref.read(healthWaitingProvider(personId).future);
    // One after the other: an earlier answer to the same question must not
    // arrive after this one.
    if (queue == null || !earlier.any((write) => write.waiting)) {
      try {
        final json = await ref
            .read(healthRepositoryProvider)
            .save(
              personId,
              change,
              known: state.value ?? const PersonHealth(),
              commandId: commandId,
            );
        if (ref.mounted) await take(json);
        return true;
      } on OfflineError {
        if (queue == null) rethrow;
      }
    }
    await queue.add(
      commandId: commandId,
      part: part,
      kind: healthSaveKind,
      body: {'personId': personId, 'change': change.toJson()},
    );
    return false;
  }

  /// Shows the answers to the clinic [clinicId], or stops.
  Future<void> share(String clinicId, {required bool on}) async {
    final json = await ref
        .read(healthRepositoryProvider)
        .share(personId, clinicId, on: on);
    if (ref.mounted) await take(json);
  }
}

/// Sends an answer that waited: into what the server has now, so that nothing
/// another phone said meanwhile is lost.
PendingHandler healthSaveHandler(Ref ref) => (write) async {
  final personId = write.body['personId']! as String;
  final change = HealthChange.of(write.body['change']! as Json);
  final repository = ref.read(healthRepositoryProvider);
  var sending = false;
  try {
    var json = await repository.health(personId);
    final now = PersonHealth.of(api.PersonHealth.fromJson(json));
    if (!now.has(change)) {
      sending = true;
      json = await repository.save(
        personId,
        change,
        known: now,
        commandId: write.commandId,
      );
    }
    // Before the write is forgotten, so that no screen falls back in between.
    await ref.read(healthProvider(personId).notifier).take(json);
    return const PendingDone();
  } on AppError catch (error) {
    return switch (error) {
      RefusedError(:final code) => PendingRefused(code),
      OfflineError(:final unsent) when unsent || !sending =>
        const PendingLater.unsent(),
      _ => const PendingLater(),
    };
  }
};

/// Who opened a person's file; not kept, it is the clinics' word of now.
final AsyncNotifierProviderFamily<OpeningsNotifier, FileOpenings, String>
openingsProvider = AsyncNotifierProvider.autoDispose
    .family<OpeningsNotifier, FileOpenings, String>(
      OpeningsNotifier.new,
      retry: (_, _) => null,
    );

/// See [openingsProvider].
class OpeningsNotifier extends AsyncNotifier<FileOpenings> {
  /// Of the person [personId].
  new(this.personId);

  /// Whose file.
  final String personId;

  @override
  Future<FileOpenings> build() =>
      ref.watch(healthRepositoryProvider).openings(personId);

  /// Adds the ones before those shown.
  Future<void> older() async {
    final shown = state.value;
    if (shown?.next == null) return;
    final more = await ref
        .read(healthRepositoryProvider)
        .openings(personId, before: shown!.next);
    if (!ref.mounted) return;
    state = AsyncData((
      items: [...shown.items, ...more.items],
      next: more.next,
      missing: {...shown.missing, ...more.missing}.toList(),
    ));
  }
}
