import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/data/store/store_part.dart';

/// The family's requests.
final familyRepositoryProvider = Provider<FamilyRepository>(
  (ref) => FamilyRepository(ref.watch(shifaApiProvider).core),
);

/// The people of the account and their charts; kept on the phone.
final familyProvider = NotifierProvider<FamilyNotifier, Loaded<Family>>(
  FamilyNotifier.new,
);

/// Reads the family, and erases what the phone keeps of a file that is no
/// longer open to this account (criteria 31, 39).
class FamilyNotifier extends CachedNotifier<Family> {
  @override
  String get kind => 'family';

  @override
  Future<Json> ask() => ref.read(familyRepositoryProvider).persons();

  @override
  Family read(Json json) => Family.of(api.PersonList.fromJson(json));

  @override
  Future<void> answered(Family value, PatientStore store) async {
    for (final part in await store.parts()) {
      if (_gone(part, value)) await store.erase(part);
    }
  }

  static bool _gone(StorePart part, Family family) {
    switch (part) {
      case AccountPart():
        return false;
      case PersonPart(:final personId):
        return family.person(personId) == null;
      case LinkPart(:final personId, :final linkId):
        final person = family.person(personId);
        if (person == null) return true;
        final link = person.links.where((l) => l.id == linkId).firstOrNull;
        // A clinic that did not answer has not ended anything.
        if (link == null) return family.failed.isEmpty;
        return link.file != FileAccess.open;
    }
  }
}
