import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/core/typed.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';

/// What the app says of the family's people. Arabic says it one way of a man
/// and another of a woman, and a third of the patient themselves.
extension FamilyWords on AppWords {
  /// `self`, `f` or `m`: whose word is meant.
  String who(FamilyPerson person) => person.isHolder ? 'self' : sexOf(person);

  /// `f` or `m`.
  String sexOf(FamilyPerson person) => person.female ? 'f' : 'm';

  /// «ابنة», «أب», «أنت».
  String relation(FamilyPerson person) => patientAppRelation(
    who: relationKey(person.relation, female: person.female),
  );

  /// «ابنتك».
  String yours(FamilyPerson person) => patientAppRelationYours(
    who: relationKey(person.relation, female: person.female),
  );

  /// «ابنة · 8 سنوات»; «أنت» alone.
  String line(FamilyPerson person, DateTime now) => person.isHolder
      ? relation(person)
      : '${relation(person)} · ${patientAppAge(count: person.age(now))}';

  /// «8 سنوات · ابنة».
  String ageFirst(FamilyPerson person, DateTime now) {
    final age = patientAppAge(count: person.age(now));
    return person.isHolder ? age : '$age · ${relation(person)}';
  }

  /// «تولد 02/05/2018»; nothing for a day worked out from an age.
  String? born(FamilyPerson person) => person.birthDateEstimated
      ? null
      : patientAppBorn(date: ltr(typedDateOf(person.birthDate)));

  /// «ملفها في عيادة واحدة», «لا ملف مرتبط بعد», or that it is closed.
  String fileLine(FamilyPerson person) {
    if (person.links.isEmpty) return patientAppFamilyNoFile;
    if (person.otherAdult && !person.hasOpenFile) {
      return patientAppFamilyFileClosed(sex: sexOf(person));
    }
    return patientAppFamilyFile(
      who: who(person),
      clinics: patientAppClinics(count: person.links.length),
    );
  }
}

/// `childF`: the key of a relation's words.
String relationKey(Relation relation, {required bool female}) {
  if (relation == Relation.self) return 'self';
  return '${relation.name}${female ? 'F' : 'M'}';
}
