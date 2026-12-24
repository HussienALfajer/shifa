import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Every licence text of the app, by the package it is of, in the order of
/// their names: what `flutter build` gathered and what shifa_ui adds (the
/// Solar icons and the fonts, criterion 34).
final FutureProvider<Map<String, List<LicenseEntry>>> licencesProvider =
    FutureProvider.autoDispose((ref) async {
      final byPackage = <String, List<LicenseEntry>>{};
      await for (final entry in LicenseRegistry.licenses) {
        for (final package in entry.packages) {
          byPackage.putIfAbsent(package, () => []).add(entry);
        }
      }
      final names = byPackage.keys.toList()
        ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
      return {for (final name in names) name: byPackage[name]!};
    });

/// What the app shows most of, credited by name first. These are names, not
/// words: they stay as their makers write them.
const _credits = [
  ('Solar Icons', '480 Design · CC BY 4.0', 'Solar icons'),
  (
    'IBM Plex Sans Arabic',
    'IBM · SIL OFL 1.1',
    'Shifa Sans Arabic (IBM Plex Sans Arabic)',
  ),
  ('Flutter', 'Google · BSD 3-Clause', 'flutter'),
];

/// «رخص البرامج».
class LicencesScreen extends ConsumerWidget {
  /// The licences of what the app is made of.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final words = context.words;
    final licences = ref.watch(licencesProvider);
    final all = licences.value?.keys.toList() ?? const [];
    return Column(
      children: [
        ShifaAppBar(
          title: words.patientAppLicencesTitle,
          backLabel: words.patientAppBack,
          onBack: () => context.pop(),
        ),
        Expanded(
          child: CustomScrollView(
            slivers: [
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(
                  horizontal: spacing.space4,
                  vertical: spacing.space5,
                ),
                sliver: SliverList.list(
                  children: [
                    ShifaRowList(
                      rows: [
                        for (final (title, by, package) in _credits)
                          ShifaRow(
                            title: title,
                            subtitle: '\u2066$by\u2069',
                            onPressed: () => _open(context, package),
                          ),
                      ],
                    ),
                    SizedBox(height: spacing.space5),
                    Semantics(
                      header: true,
                      child: Text(
                        words.patientAppLicencesAll,
                        style: shifa.typography.titleSm.copyWith(
                          color: shifa.colors.textDefault,
                        ),
                      ),
                    ),
                    if (licences.isLoading)
                      ShifaSkeletonCard(label: words.patientAppLoading),
                  ],
                ),
              ),
              SliverPadding(
                padding: EdgeInsetsDirectional.only(
                  start: spacing.space4,
                  end: spacing.space4,
                  bottom: spacing.space5,
                ),
                sliver: SliverList.builder(
                  itemCount: all.length,
                  itemBuilder: (context, i) => ShifaListItem(
                    title: all[i],
                    divided: i < all.length - 1,
                    onPressed: () => _open(context, all[i]),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  static void _open(BuildContext context, String package) =>
      context.go(Routes.licenceOf(package));
}

/// One package's licences, as written: left to right, in their language.
class LicenceScreen extends ConsumerWidget {
  /// The licences of [package].
  const new({required this.package, super.key});

  /// The package's name.
  final String package;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final entries = ref.watch(licencesProvider).value?[package];
    final paragraphs = [
      for (final entry in entries ?? const <LicenseEntry>[])
        ...entry.paragraphs,
    ];
    return Column(
      children: [
        ShifaAppBar(
          title: package,
          backLabel: context.words.patientAppBack,
          onBack: () => context.pop(),
        ),
        Expanded(
          child: Directionality(
            textDirection: TextDirection.ltr,
            child: ListView.separated(
              padding: EdgeInsetsDirectional.all(spacing.space4),
              itemCount: paragraphs.length,
              separatorBuilder: (_, _) => SizedBox(height: spacing.space3),
              itemBuilder: (context, i) => Text(
                paragraphs[i].text,
                textAlign:
                    paragraphs[i].indent == LicenseParagraph.centeredIndent
                    ? TextAlign.center
                    : TextAlign.start,
                style: shifa.typography.paragraphCaption.copyWith(
                  color: shifa.colors.textDefault,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
