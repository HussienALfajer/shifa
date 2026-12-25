import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/screens/file/health_page.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «من يراها»: the clinics a person's answers go to (criteria 27, 49).
class HealthSharingScreen extends StatelessWidget {
  /// Of the person [personId].
  const new({required this.personId, super.key});

  /// Whose health.
  final String personId;

  @override
  Widget build(BuildContext context) => HealthPage(
    personId: personId,
    title: context.words.patientFileSharingTitle,
    fallback: Routes.health(personId),
    builder: (_, now) => _Sharing(now),
  );
}

class _Sharing extends ConsumerStatefulWidget {
  const new(this.now);

  final HealthNow now;

  @override
  ConsumerState<_Sharing> createState() => _SharingState();
}

class _SharingState extends ConsumerState<_Sharing> with Pressing {
  Future<void> _turn(HealthClinic clinic, {required bool on}) async {
    final words = context.words;
    final person = widget.now.person;
    if (!on) {
      final yes = await confirmSheet(
        context,
        title: words.patientFileStopTitle(clinic: clinic.name),
        body: [Say(words.patientFileStopText(name: person.name.given))],
        confirm: words.patientFileStopGo,
        danger: false,
      );
      if (!yes || !mounted) return;
    }
    await press(
      () =>
          ref.read(healthProvider(person.id).notifier).share(clinic.id, on: on),
      name: clinic.id,
    );
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    final (:family, :person, :health, :waiting, :refused) = widget.now;
    final name = person.name.given;
    final online = ref.watch(onlineProvider);
    final can = online && !busy && !health.readOnly;
    return AppPage(
      title: words.patientFileSharingTitle,
      fallback: Routes.health(person.id),
      children: [
        Say.quiet(words.patientFileSharingIntro(name: name)),
        if (health.clinics.isEmpty)
          Say.quiet(words.patientFileHealthNoClinics(name: name))
        else
          ShifaRowList(
            rows: [
              for (final clinic in health.clinics)
                Padding(
                  padding: EdgeInsetsDirectional.symmetric(
                    horizontal: spacing.space4,
                    vertical: spacing.space2,
                  ),
                  child: ShifaSwitch(
                    label: clinic.name,
                    value: clinic.sees,
                    onChanged: can
                        ? (on) => unawaited(_turn(clinic, on: on))
                        : null,
                  ),
                ),
            ],
          ),
        if (health.missing.isNotEmpty)
          Say.quiet(
            words.patientAppMissingClinics(clinics: health.missing.join('، ')),
          ),
        if (!online) Say.quiet(words.patientFileSharingNeedsConnection),
        Say.small(words.patientFileSharingNote),
      ],
    );
  }
}
