import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/data/store/patient_store.dart';
import 'package:patient_app/src/screens/file/file_people.dart';
import 'package:patient_app/src/screens/file/medical_page.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';

/// A person's health as a screen shows it.
typedef HealthNow = ({
  Family family,
  FamilyPerson person,

  /// The answers, with those that still wait on the phone.
  PersonHealth health,

  /// Whether some still wait.
  bool waiting,

  /// The answers the server refused.
  List<PendingWrite> refused,

  /// When the server said the answers; null before it did.
  DateTime? savedAt,
});

/// A screen of «معلوماتي الصحية»: behind the file's lock, once the person
/// and their answers are known.
class HealthPage extends StatelessWidget {
  /// The [builder]'s screen about the person [personId].
  const new({
    required this.personId,
    required this.title,
    required this.fallback,
    required this.builder,
    super.key,
  });

  /// Whose health.
  final String personId;

  /// The bar's title until it is known.
  final String title;

  /// Where back leads when nothing is behind this screen.
  final String fallback;

  /// The screen.
  final Widget Function(BuildContext context, HealthNow now) builder;

  @override
  Widget build(BuildContext context) => MedicalPage(
    title: title,
    fallback: fallback,
    builder: (_) => Consumer(builder: _page),
  );

  Widget _page(BuildContext context, WidgetRef ref, Widget? _) =>
      LoadedPage<Family>(
        title: title,
        fallback: fallback,
        loaded: ref.watch(familyProvider),
        onRetry: ref.read(familyProvider.notifier).refresh,
        builder: (context, family) {
          final person = family.person(personId);
          if (person == null) {
            return AppPage(
              title: title,
              fallback: Routes.file,
              children: [Say(context.words.patientAppNotFoundText)],
            );
          }
          return _ofPerson(ref, family, person);
        },
      );

  Widget _ofPerson(WidgetRef ref, Family family, FamilyPerson person) {
    final loaded = ref.watch(healthProvider(personId));
    // The server answers for an adult only once their file is open.
    if (loaded.error case RefusedError(status: 404)) {
      return AppPage(
        title: title,
        fallback: fallback,
        children: [ClosedFile(person: person)],
      );
    }
    final writes = ref.watch(healthWaitingProvider(personId)).value ?? const [];
    return LoadedPage<PersonHealth>(
      title: title,
      fallback: fallback,
      loaded: loaded,
      onRetry: ref.read(healthProvider(personId).notifier).refresh,
      builder: (context, health) {
        // Theirs to show only while their consent holds.
        if (health.readOnly && !person.hasOpenFile && family.failed.isEmpty) {
          return AppPage(
            title: title,
            fallback: fallback,
            children: [ClosedFile(person: person)],
          );
        }
        var shown = health;
        for (final write in writes.where((write) => write.waiting)) {
          shown = shown.changed(HealthChange.of(write.body['change']! as Json));
        }
        return builder(context, (
          family: family,
          person: person,
          health: shown,
          waiting: writes.any((write) => write.waiting),
          refused: [
            for (final write in writes)
              if (!write.waiting) write,
          ],
          savedAt: loaded.savedAt,
        ));
      },
    );
  }
}
