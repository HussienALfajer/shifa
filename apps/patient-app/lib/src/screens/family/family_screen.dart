import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «عائلتي».
class FamilyScreen extends ConsumerWidget {
  /// Everyone of the account.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final loaded = ref.watch(familyProvider);
    final now = ref.watch(nowProvider)();
    return LoadedPage<Family>(
      title: words.patientAppFamilyTitle,
      fallback: Routes.account,
      loaded: loaded,
      onRetry: ref.read(familyProvider.notifier).refresh,
      builder: (context, family) {
        final others = family.people.where((p) => !p.isHolder).length;
        final add = MainButton(
          words.patientAppFamilyAdd,
          () => context.push(Routes.familyAdd),
          glyph: ShifaGlyphs.add,
        );
        final list = ShifaRowList(
          rows: [
            for (final person in family.people)
              ShifaRow(
                title: person.name.full,
                subtitle: words.line(person, now),
                detail: words.fileLine(person),
                leading: ShifaAvatar(name: person.name.full, decorative: true),
                onPressed: () => context.push(Routes.person(person.id)),
              ),
          ],
        );
        return AppPage(
          title: words.patientAppFamilyTitle,
          fallback: Routes.account,
          children: [
            if (others == 0) ...[
              list,
              Say.quiet(words.patientAppFamilyAlone),
              add,
            ] else ...[
              Say.quiet(words.patientAppFamilyIntro),
              if (family.full)
                ShifaNotice(
                  tone: ShifaStatusTone.info,
                  glyph: ShifaGlyphs.people,
                  title: words.patientAppFamilyFull(count: family.limit),
                  text: words.patientAppFamilyFullText,
                ),
              list,
              Stacked(
                gap: context.shifa.spacing.space2,
                children: [
                  if (!family.full) add,
                  MainButton.second(
                    words.patientAppFindChart,
                    () => context.push(Routes.charts),
                    glyph: ShifaGlyphs.search,
                  ),
                ],
              ),
              if (!family.full)
                Say.small(
                  words.patientAppFamilyCount(
                    count: '$others',
                    limit: '${family.limit}',
                  ),
                  centred: true,
                ),
            ],
            AsOf(loaded, now: now),
          ],
        );
      },
    );
  }
}
