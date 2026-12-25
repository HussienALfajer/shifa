import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What the app says of a person's health and of who opened their file.
extension HealthWords on AppWords {
  /// «الحساسية».
  String healthTopic(HealthTopic topic) => switch (topic) {
    HealthTopic.allergies => patientFileHealthAllergies,
    HealthTopic.chronic => patientFileHealthChronic,
    HealthTopic.medicines => patientFileHealthMedicines,
    HealthTopic.blood => patientFileHealthBlood,
  };

  /// «بنسلين، فول سوداني», «لا يوجد», «لم تُجب بعد».
  String healthAnswer(PersonHealth health, HealthTopic topic) {
    if (topic == HealthTopic.blood) {
      return switch (health.blood) {
        null => patientFileHealthUnanswered,
        final group => bloodGroup(group),
      };
    }
    final answer = health.answers[topic];
    return switch (answer?.say) {
      null => patientFileHealthUnanswered,
      HealthSay.items => answer!.items.join('، '),
      HealthSay.none => patientFileHealthNone,
      HealthSay.unknown => patientFileHealthUnknown,
    };
  }

  /// «A+», or «لا أعرف».
  String bloodGroup(String group) =>
      group == bloodUnknown ? patientFileHealthUnknown : ltr(group);

  /// «هل عند ريم حساسية من دواء أو طعام؟».
  String healthQuestion(HealthTopic topic, FamilyPerson person) {
    final name = person.name.given;
    return switch (topic) {
      HealthTopic.allergies => patientFileAskAllergies(name: name),
      HealthTopic.chronic => patientFileAskChronic(name: name),
      HealthTopic.medicines => patientFileAskMedicines(
        name: name,
        sex: sexOf(person),
      ),
      HealthTopic.blood => patientFileAskBlood(name: name),
    };
  }

  /// «أضف حساسية», and an example of one.
  (String, String) healthAdd(HealthTopic topic) => switch (topic) {
    HealthTopic.allergies => (patientFileAddAllergy, patientFileExampleAllergy),
    HealthTopic.chronic => (patientFileAddChronic, patientFileExampleChronic),
    HealthTopic.medicines ||
    HealthTopic.blood => (patientFileAddMedicine, patientFileExampleMedicine),
  };

  /// «طبيب»: never who.
  String openingRole(OpeningRole role) => switch (role) {
    OpeningRole.doctor => patientFileRoleDoctor,
    OpeningRole.assistant => patientFileRoleAssistant,
    OpeningRole.reception => patientFileRoleReception,
    OpeningRole.owner => patientFileRoleOwner,
    OpeningRole.accountant => patientFileRoleAccountant,
    OpeningRole.support => patientFileRoleSupport,
  };
}

/// The picture of a question.
ShifaGlyphData healthGlyph(HealthTopic topic) => switch (topic) {
  HealthTopic.allergies => ShifaGlyphs.warning,
  HealthTopic.chronic => ShifaGlyphs.list,
  HealthTopic.medicines => ShifaGlyphs.medicines,
  HealthTopic.blood => ShifaGlyphs.drop,
};
