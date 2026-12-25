import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/core/ids.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// What the account says of its people's health, and who opened their files.
class HealthRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// The answers about [personId], as the server sent them.
  Future<Json> health(String personId) async =>
      plainJson(await answerOf(_api.patientHealth(id: personId)));

  /// Makes [change], once for each [commandId]. [known] is what the phone
  /// knew: when another phone answered meanwhile, this one question is
  /// changed in what is there now.
  Future<Json> save(
    String personId,
    HealthChange change, {
    required PersonHealth known,
    required String commandId,
  }) async {
    try {
      return await _put(personId, known.changed(change), commandId);
    } on RefusedError catch (error) {
      if (error.code != 'stale') rethrow;
    }
    final json = await health(personId);
    final now = PersonHealth.of(api.PersonHealth.fromJson(json));
    // Also when another phone said the same: the clinics are told by this one.
    return await _put(personId, now.changed(change), commandId);
  }

  Future<Json> _put(String id, PersonHealth health, String commandId) async =>
      plainJson(
        await answerOf(
          _api.patientHealthSave(
            id: id,
            body: api.SaveHealth(
              commandId: commandId,
              allergies: _answer(health, HealthTopic.allergies),
              chronic: _answer(health, HealthTopic.chronic),
              medicines: _answer(health, HealthTopic.medicines),
              blood: api.BloodGroup.values
                  .where((group) => group.json == health.blood)
                  .firstOrNull,
              expectVersion: health.version,
            ),
          ),
        ),
      );

  static api.HealthAnswerInput? _answer(PersonHealth health, HealthTopic of) =>
      switch (health.answers[of]) {
        null => null,
        final answer => api.HealthAnswerInput.fromJson(answer.toJson()),
      };

  /// Shows the answers to [clinicId], or stops.
  Future<Json> share(
    String personId,
    String clinicId, {
    required bool on,
  }) async => plainJson(
    await answerOf(
      _api.patientHealthSharing(
        id: personId,
        body: api.SaveHealthSharing(
          commandId: newId(),
          clinicId: clinicId,
          onValue: on,
        ),
      ),
    ),
  );

  /// Who opened the file of [personId]; [before] is the last answer's `next`.
  Future<FileOpenings> openings(String personId, {String? before}) async {
    final list = await answerOf(
      _api.patientOpenings(id: personId, cursor: before),
    );
    return (
      items: [
        for (final item in list.items)
          (
            day: DateTime.parse('${item.day}T00:00:00Z'),
            role: OpeningRole.values.byName(item.role.toJson()),
            clinicName: item.clinicName,
          ),
      ],
      next: list.nextCursor,
      missing: list.unavailable,
    );
  }
}
