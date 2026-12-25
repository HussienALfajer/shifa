import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:patient_app/src/core/typed.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What is typed about a person, and what is wrong with it.
class PersonForm extends ChangeNotifier {
  /// Empty, or [person] as known.
  new([FamilyPerson? person])
    : name = TextEditingController(text: person?.name.full),
      birthDate = TextEditingController(
        text: person == null ? null : typedDateOf(person.birthDate),
      ),
      _female = person?.female,
      _relation = person?.relation ?? Relation.child,
      _known = person?.name;

  /// The relations to choose from, in the order they are offered.
  static const List<Relation> relations = [
    Relation.child,
    Relation.parent,
    Relation.spouse,
    Relation.sibling,
    Relation.other,
  ];

  /// The whole name.
  final TextEditingController name;

  /// «14/03/1992».
  final TextEditingController birthDate;

  /// Its parts as they were: kept while the name is not touched.
  final NameParts? _known;

  bool? _female;
  Relation _relation;

  /// Whether a woman or a girl; null until it is said.
  bool? get female => _female;
  set female(bool? value) {
    _female = value;
    notifyListeners();
  }

  /// What the holder calls them.
  Relation get relation => _relation;
  set relation(Relation value) {
    _relation = value;
    notifyListeners();
  }

  /// Whether the name, the sex or the date is missing or none.
  bool wrongName = false;

  /// See [wrongName].
  bool wrongSex = false;

  /// See [wrongName].
  bool wrongDate = false;

  /// What was typed; null when something of it is wrong, which is then said.
  PersonDraft? read(DateTime today) {
    final known = _known;
    final typed = nameParts(name.text);
    final parts = known != null && name.text.trim() == known.full
        ? known
        : typed == null
        ? null
        : NameParts(
            given: typed.given,
            father: typed.father,
            family: typed.family,
          );
    final date = birthDateOf(birthDate.text, today);
    final female = _female;
    wrongName = parts == null;
    wrongDate = date == null;
    wrongSex = female == null;
    notifyListeners();
    if (parts == null || date == null || female == null) return null;
    return PersonDraft(
      name: parts,
      female: female,
      birthDate: date,
      relation: relation,
    );
  }

  @override
  void dispose() {
    name.dispose();
    birthDate.dispose();
    super.dispose();
  }
}

/// The fields of a [form].
class PersonFields extends StatelessWidget {
  /// Name, sex, birth date and, for the family, the relation.
  const new(this.form, {this.withRelation = true, this.dateHelper, super.key});

  /// What is typed.
  final PersonForm form;

  /// Whether the relation is asked; the holder has none.
  final bool withRelation;

  /// What the birth date is for.
  final String? dateHelper;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return ListenableBuilder(
      listenable: form,
      builder: (context, _) => Stacked(
        gap: context.shifa.spacing.space5,
        children: [
          ShifaTextField(
            label: words.patientAppFullName,
            controller: form.name,
            keyboardType: TextInputType.name,
            textInputAction: TextInputAction.next,
            error: form.wrongName ? words.patientAppFullNameWrong : null,
          ),
          Stacked(
            gap: context.shifa.spacing.space2,
            children: [
              ShifaSegmented(
                label: words.patientAppSex,
                showLabel: true,
                items: [words.patientAppFemale, words.patientAppMale],
                selected: switch (form.female) {
                  null => null,
                  true => 0,
                  false => 1,
                },
                onSelected: (i) => form.female = i == 0,
              ),
              if (form.wrongSex)
                Text(
                  words.patientAppSexMissing,
                  style: context.shifa.typography.paragraphData.copyWith(
                    color: context.shifa.status.danger.fg,
                  ),
                ),
            ],
          ),
          ShifaTextField(
            label: words.patientAppBirthDate,
            controller: form.birthDate,
            placeholder: words.patientAppBirthDateExample,
            leftToRight: true,
            keyboardType: TextInputType.datetime,
            textInputAction: TextInputAction.done,
            helper: dateHelper,
            error: !form.wrongDate
                ? null
                : form.birthDate.text.trim().isEmpty
                ? words.patientAppBirthDateMissing
                : words.patientAppBirthDateWrong,
          ),
          if (withRelation)
            ShifaSelect(
              label: words.patientAppRelationLabel,
              items: [
                for (final relation in PersonForm.relations)
                  words.patientAppRelationEither(who: relation.name),
              ],
              selected: PersonForm.relations.indexOf(form.relation),
              onSelected: (i) => form.relation = PersonForm.relations[i],
            ),
        ],
      ),
    );
  }
}
