import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/data/pending/pending_write.dart';
import 'package:patient_app/src/screens/file/file_people.dart';
import 'package:patient_app/src/screens/file/file_words.dart';
import 'package:patient_app/src/screens/file/health_page.dart';
import 'package:patient_app/src/screens/file/health_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «معلوماتي الصحية»: what the account says of a person's health, written
/// once and shown to the clinics they choose (board `A11bHealth`).
class HealthScreen extends StatelessWidget {
  /// Of the person [personId].
  const new({required this.personId, super.key});

  /// Whose health.
  final String personId;

  @override
  Widget build(BuildContext context) => HealthPage(
    personId: personId,
    title: context.words.patientFileHealthTitle,
    fallback: Routes.account,
    builder: _page,
  );

  Widget _page(BuildContext context, HealthNow now) => Consumer(
    builder: (context, ref, _) =>
        _answers(context, now, ref.watch(nowProvider)()),
  );

  Widget _answers(BuildContext context, HealthNow now, DateTime at) {
    final words = context.words;
    final (:family, :person, :health, :waiting, :refused, :savedAt) = now;
    return AppPage(
      title: words.patientFileHealthTitle,
      fallback: Routes.account,
      band: words.savedBand(savedAt, at),
      children: [
        PeopleBar(
          family: family,
          selected: person,
          onPerson: (other) => context.pushReplacement(Routes.health(other.id)),
        ),
        if (health.readOnly)
          ShifaNotice(
            tone: ShifaStatusTone.info,
            title: words.patientFileHealthReadOnly,
          )
        else if (health.blank)
          Say(words.patientFileHealthBlankIntro)
        else
          Say.quiet(words.patientFileHealthIntro),
        if (refused.isNotEmpty) _Refused(refused),
        ShifaRowList(
          rows: [
            for (final topic in HealthTopic.values)
              ShifaRow(
                title: words.healthTopic(topic),
                subtitle: words.healthAnswer(health, topic),
                leading: ShifaIconBox(healthGlyph(topic)),
                onPressed: health.readOnly
                    ? null
                    : () => unawaited(
                        context.push(Routes.healthTopic(personId, topic.name)),
                      ),
              ),
          ],
        ),
        if (waiting) Say.quiet(words.patientFileHealthPending),
        // Whom an adult shows their own answers to is theirs to know.
        if (!health.readOnly) _WhoSees(now),
      ],
    );
  }
}

class _WhoSees extends StatelessWidget {
  const new(this.now);

  final HealthNow now;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final (:family, :person, :health, :waiting, :refused, :savedAt) = now;
    return Stacked(
      children: [
        Say.heading(words.patientFileHealthWhoSees),
        if (health.clinics.isEmpty && health.missing.isEmpty)
          Say.quiet(words.patientFileHealthNoClinics(name: person.name.given)),
        if (health.clinics.isNotEmpty)
          ShifaRowList(
            rows: [
              for (final clinic in health.clinics)
                ShifaRow(
                  title: clinic.name,
                  subtitle: clinic.sees
                      ? words.patientFileHealthSeen
                      : words.patientFileHealthNotSeen,
                  leading: const ShifaIconBox(ShifaGlyphs.buildings),
                  onPressed: () =>
                      unawaited(context.push(Routes.healthSharing(person.id))),
                ),
            ],
          ),
        if (health.missing.isNotEmpty)
          Say.quiet(
            words.patientAppMissingClinics(clinics: health.missing.join('، ')),
          ),
      ],
    );
  }
}

/// An answer that waited and was then refused: said until it was read.
class _Refused extends ConsumerWidget {
  const new(this.writes);

  final List<PendingWrite> writes;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    return ShifaNotice(
      tone: ShifaStatusTone.warning,
      title: words.patientFileHealthRefusedTitle,
      text: words.patientFileHealthRefusedText,
      action: ShifaButton(
        label: words.patientFileUnderstood,
        onPressed: () {
          final queue = ref.read(appGateProvider).queue;
          for (final write in writes) {
            if (queue != null) unawaited(queue.acknowledge(write.commandId));
          }
        },
      ),
    );
  }
}
