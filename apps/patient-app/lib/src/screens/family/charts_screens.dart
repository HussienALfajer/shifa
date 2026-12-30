import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/screens/family/family_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/one_clinic.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/holder_steps.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «ملفات على رقمك».
class ChartsScreen extends ConsumerWidget {
  /// What the clinics have on the proven number.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final found = ref.watch(foundChartsProvider);
    final account = ref.watch(accountProvider).value;
    final one = account?.inOneClinic ?? false;
    final phone = phoneText(
      ref.watch(ownPhoneProvider).value ?? account?.phoneMasked ?? '',
    );
    return AppPage(
      title: words.patientAppChartsTitle,
      fallback: Routes.family,
      children: switch (found) {
        AsyncData(value: (:final charts, :final missing)) => [
          if (charts.isEmpty && missing.isEmpty)
            ShifaEmptyState(
              glyph: ShifaGlyphs.document,
              title: one
                  ? words.patientAppChartsNoneHere
                  : words.patientAppChartsNone,
              text: one
                  ? words.patientAppChartsNoneHereText
                  : words.patientAppChartsNoneText,
              action: one
                  ? ShifaButton(
                      label: words.patientAppProveGo,
                      variant: ShifaButtonVariant.primary,
                      onPressed: () =>
                          unawaited(context.push(Routes.phoneProof)),
                    )
                  : ShifaButton(
                      label: words.patientAppBook,
                      onPressed: () => context.go(Routes.search),
                    ),
            )
          else ...[
            Say(words.patientAppChartsIntro(phone: phone)),
            FoundCharts(charts),
            if (missing.isNotEmpty) MissingClinics(missing),
            if (one)
              const OneClinicNote()
            else
              Say.small(words.patientAppChartsOther),
          ],
        ],
        AsyncError(:final error) => [
          FailedNotice(
            error: AppError.from(error),
            onRetry: () async => ref.invalidate(foundChartsProvider),
          ),
        ],
        _ => const [Shapes(count: 2)],
      },
    );
  }
}

/// The charts, each a given name and a clinic.
class FoundCharts extends StatelessWidget {
  /// Leads from each of [charts] to its question.
  const new(this.charts, {super.key});

  /// What was found.
  final List<ChartOnMyNumber> charts;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return ShifaRowList(
      rows: [
        for (final chart in charts)
          ShifaRow(
            title: chart.givenName,
            subtitle: chart.clinicName,
            leading: const ShifaIconBox(ShifaGlyphs.document),
            chevron: chart.status != FoundChartStatus.linked,
            end: chart.status == FoundChartStatus.linked
                ? ShifaBadge(
                    label: words.patientAppChartLinked,
                    tone: ShifaStatusTone.success,
                    glyph: ShifaGlyphs.check,
                  )
                : null,
            onPressed: chart.status == FoundChartStatus.linked
                ? null
                : () => context.push(Routes.chart(chart.id)),
          ),
      ],
    );
  }
}

/// «من صاحب هذا الملف؟», and what comes of the answer.
class MatchScreen extends ConsumerStatefulWidget {
  /// Of the chart [chartId].
  const new({required this.chartId, super.key});

  /// The chart's id for this account.
  final String chartId;

  @override
  ConsumerState<MatchScreen> createState() => _MatchScreenState();
}

class _MatchScreenState extends ConsumerState<MatchScreen> with Pressing {
  final _year = TextEditingController();
  String? _personId;
  int? _triesLeft;
  bool _noYear = false;

  /// Only reception links it; its phone, when it said one.
  (String?,)? _reception;
  ClinicLink? _linked;

  @override
  void dispose() {
    _year.dispose();
    super.dispose();
  }

  Future<void> _link(String personId) async {
    final year = birthYearOf(_year.text, ref.read(nowProvider)());
    setState(() => _noYear = year == null);
    if (year == null) return;
    await press(
      () async {
        final link = await ref
            .read(familyRepositoryProvider)
            .linkChart(widget.chartId, personId: personId, birthYear: year);
        await ref.read(familyProvider.notifier).refresh();
        ref.invalidate(foundChartsProvider);
        _personId = personId;
        _linked = link;
      },
      onError: (error) {
        if (error is! RefusedError) return false;
        switch (error.code) {
          case 'no_match':
            _triesLeft = error.body['attemptsLeft'] as int?;
          case 'reception_needed':
            _reception = (error.body['clinicPhone'] as String?,);
          default:
            return false;
        }
        return true;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final found = ref.watch(foundChartsProvider);
    final family = ref.watch(familyProvider).value;
    final chart = found.value?.charts
        .where((c) => c.id == widget.chartId)
        .firstOrNull;
    if (chart == null || family == null) {
      return AppPage(
        title: words.patientAppMatchTitle,
        fallback: Routes.charts,
        children: [
          if (found.isLoading)
            const Shapes(count: 1)
          else
            Say(words.patientAppChartGone),
        ],
      );
    }
    if (_linked != null) return _Matched(family.person(_personId), chart);
    if (_reception != null ||
        chart.status == FoundChartStatus.receptionNeeded) {
      return _AtReception(chart, phone: _reception?.$1 ?? chart.clinicPhone);
    }
    return _question(chart, family);
  }

  Widget _question(ChartOnMyNumber chart, Family family) {
    final words = context.words;
    // The one with the chart's name first in mind, when there is one.
    final guess = family.people
        .where((p) => p.name.given == chart.givenName)
        .firstOrNull;
    final personId = _personId ?? guess?.id;
    final person = family.person(personId);
    final left = _triesLeft;
    void link() => _link(personId!);
    return AppPage(
      title: words.patientAppMatchTitle,
      fallback: Routes.charts,
      foot: [
        MainButton(
          words.patientAppMatchLink,
          person == null ? null : link,
          busy: busy,
        ),
      ],
      children: [
        Say(
          words.patientAppMatchIntro(
            name: chart.givenName,
            clinic: chart.clinicName,
          ),
        ),
        Stacked(
          gap: context.shifa.spacing.space2,
          children: [
            for (final one in family.people)
              ShifaOption(
                title: one.name.given,
                detail: words.yours(one),
                selected: one.id == personId,
                onSelected: () => setState(() => _personId = one.id),
              ),
            if (!family.full)
              ShifaOption(
                title: words.patientAppMatchOther,
                detail: words.patientAppMatchOtherText,
                selected: false,
                onSelected: () => context.push(Routes.familyAdd),
              ),
          ],
        ),
        ShifaTextField(
          label: words.patientAppMatchYear(
            who: person == null ? 'none' : words.who(person),
            name: person?.name.given ?? '',
          ),
          controller: _year,
          helper: words.patientAppMatchYearHelp,
          leftToRight: true,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.done,
          onSubmitted: person == null ? null : (_) => link(),
          error: _noYear
              ? words.patientAppYearNone
              : left == null
              ? null
              : words.patientAppMatchNo(count: left),
        ),
      ],
    );
  }
}

class _AtReception extends ConsumerWidget {
  const new(this.chart, {required this.phone});

  final ChartOnMyNumber chart;
  final String? phone;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final phone = this.phone;
    return AppPage(
      title: words.patientAppMatchReception,
      fallback: Routes.charts,
      centred: true,
      foot: [
        if (phone != null)
          MainButton(
            words.patientAppCallClinic,
            () => ref.read(phoneProvider).open(Uri(scheme: 'tel', path: phone)),
            glyph: ShifaGlyphs.phone,
          ),
        MainButton.light(
          words.patientAppBackToFamily,
          () => context.go(Routes.family),
        ),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.buildings,
          tone: ShifaIconBoxTone.quiet,
          lines: [words.patientAppMatchReceptionText(clinic: chart.clinicName)],
        ),
        if (phone != null) Say.strong(phoneText(phone)),
      ],
    );
  }
}

class _Matched extends StatelessWidget {
  const new(this.person, this.chart);

  final FamilyPerson? person;
  final ChartOnMyNumber chart;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final person = this.person;
    final open = person?.hasOpenFile ?? false;
    void done() => goBack(context, fallback: Routes.charts);
    return AppPage(
      centred: true,
      onBack: done,
      foot: [
        if (open) ...[
          MainButton(
            words.patientAppOpenFile(
              who: person == null ? 'm' : words.who(person),
            ),
            () => context.go(Routes.file),
          ),
          MainButton.light(words.patientAppDone, done),
        ] else
          MainButton(words.patientAppDone, done),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.check,
          title: words.patientAppMatchedTitle(name: chart.givenName),
          lines: [
            if (open)
              words.patientAppMatchedOpen(clinic: chart.clinicName)
            else
              words.patientAppMatchedClosed(clinic: chart.clinicName),
          ],
        ),
      ],
    );
  }
}
