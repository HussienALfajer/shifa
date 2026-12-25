import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Whose file is shown: everybody of [family], and «الكل» with [onAll].
/// Without a second person there is nothing to choose.
class PeopleBar extends StatelessWidget {
  /// [selected] is chosen; null is «الكل».
  const new({
    required this.family,
    required this.selected,
    required this.onPerson,
    this.onAll,
    super.key,
  });

  /// The people.
  final Family family;

  /// The chosen one.
  final FamilyPerson? selected;

  /// Another one was chosen.
  final ValueChanged<FamilyPerson> onPerson;

  /// «الكل» was chosen; null leaves it out.
  final VoidCallback? onAll;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final people = family.people;
    if (people.length < 2) return const SizedBox.shrink();
    final all = onAll == null ? 0 : 1;
    return ShifaChoiceBar(
      label: words.patientFilePeopleLabel,
      choices: [
        if (onAll != null) ShifaChoice(words.patientFileAll),
        for (final person in people)
          ShifaChoice(person.name.given, person: person.name.full),
      ],
      selected: selected == null ? 0 : people.indexOf(selected!) + all,
      onSelected: (i) => i < all ? onAll!() : onPerson(people[i - all]),
    );
  }
}

/// Why a person's file is not open here, and what opens it.
class ClosedFile extends StatelessWidget {
  /// Of [person].
  const new({required this.person, super.key});

  /// Whose file.
  final FamilyPerson person;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final name = person.name.given;
    if (person.links.isEmpty) {
      return ShifaEmptyState(
        glyph: ShifaGlyphs.document,
        title: words.patientFileNoLinkTitle(name: name),
        text: words.patientFileNoLinkText,
        action: MainButton.second(
          words.patientFileFindChart,
          () => unawaited(context.push(Routes.charts)),
        ),
      );
    }
    if (!person.otherAdult) {
      return ShifaEmptyState(
        glyph: ShifaGlyphs.lock,
        title: person.isHolder
            ? words.patientFileClosedOwnTitle
            : words.patientFileClosedTitle(name: name),
        text: words.patientFileClosedOwnText,
      );
    }
    final sex = words.sexOf(person);
    return ShifaEmptyState(
      glyph: ShifaGlyphs.lock,
      title: words.patientFileClosedTitle(name: name),
      text: words.patientFileClosedText(sex: sex),
      action: MainButton(
        words.patientFileClosedAsk(sex: sex),
        () => unawaited(context.push(Routes.consent(person.id))),
      ),
    );
  }
}
