import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/screens/appointments/appointments_screen.dart';
import 'package:patient_app/src/screens/appointments/visit_card.dart';
import 'package:patient_app/src/screens/appointments/visit_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/one_clinic.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/shell/bell.dart';
import 'package:patient_app/src/screens/turn/live.dart';
import 'package:patient_app/src/screens/turn/today_card.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «الرئيسية»: what matters most today first, the live turn, then the next
/// appointment (board `A11bHome`).
class HomeScreen extends ConsumerWidget {
  /// The first tab.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final loaded = ref.watch(homeProvider);
    final home = loaded.value;
    final offline = !ref.watch(onlineProvider);
    final name = ref.watch(
      familyProvider.select((family) => family.value?.holder?.name.given),
    );
    final old = loaded.stale || offline;
    final notifier = ref.read(homeProvider.notifier);
    final page = AppPage(
      title: name == null
          ? words.patientAppName
          : words.patientAppHomeHello(name: name),
      root: true,
      actions: const [InboxBell()],
      children: [
        if (home == null)
          if (loaded.failed)
            LoadFailed(error: loaded.error!, onRetry: notifier.refresh)
          else
            const Shapes(count: 2)
        else ...[
          if (loaded.stale) AsOf(loaded, now: ref.read(nowProvider)()),
          if (_deaf(ref.watch(thisPhoneProvider), home)) const _Deaf(),
          if (home.missing.isNotEmpty) MissingClinics(home.missing),
          for (final today in home.turns)
            TodayCard(today, old: old, key: ValueKey(today.appointment.id)),
          ..._next(context, ref, home),
          if (home.papers.isNotEmpty) _papers(context, ref, home),
          if (ref.watch(accountProvider).value?.inOneClinic ?? false)
            const OneClinicNote(),
          ..._ways(context, home, offline: offline),
        ],
      ],
    );
    final live = {
      for (final today in home?.turns ?? const <TurnToday>[])
        if (!(today.turn?.over ?? true)) today.appointment.id,
    };
    if (live.isEmpty) return page;
    return Live(
      turns: live,
      onMoved: () => unawaited(notifier.again()),
      child: page,
    );
  }

  /// The phone would not ring, and something is coming, or the patient said no
  /// before.
  static bool _deaf(PhoneNotices notices, HomeNow home) =>
      notices.off &&
      (notices.asked || home.turns.isNotEmpty || home.coming.isNotEmpty);

  static List<Widget> _next(BuildContext context, WidgetRef ref, HomeNow home) {
    final words = context.words;
    if (home.coming.isEmpty) {
      return [
        if (home.turns.isEmpty)
          ShifaEmptyState(
            glyph: ShifaGlyphs.calendar,
            title: words.patientAppHomeNothingTitle,
            text: words.patientAppHomeNothingText,
          ),
      ];
    }
    final today = home.turns.isNotEmpty;
    final many = home.total > home.turns.length + 1;
    final first = home.coming.first;
    final changing = ref.watch(
      waitingChangesProvider.select(
        (all) => all.value?.containsKey(first.id) ?? false,
      ),
    );
    return [
      Stacked(
        children: [
          Row(
            children: [
              Expanded(
                child: Say.heading(
                  today
                      ? words.patientAppHomeThen
                      : many
                      ? words.patientAppHomeNextMany
                      : words.patientAppHomeNext,
                ),
              ),
              if (many)
                IntrinsicWidth(
                  child: ShifaButton(
                    label: words.patientAppHomeAll(count: '${home.total}'),
                    variant: ShifaButtonVariant.ghost,
                    onPressed: () => context.go(Routes.appointments),
                  ),
                ),
            ],
          ),
          for (final item in home.coming)
            VisitCard(item, key: ValueKey(item.id)),
          if (home.coming.length == 1 &&
              !changing &&
              first.can(AppointmentAct.confirm))
            ButtonRow(
              children: [
                ConfirmButton(first, small: true),
                ShifaButton(
                  label: words.patientAppHomeDetails,
                  onPressed: () =>
                      unawaited(context.push(Routes.appointment(first.id))),
                ),
              ],
            ),
        ],
      ),
    ];
  }

  static Widget _papers(BuildContext context, WidgetRef ref, HomeNow home) {
    final words = context.words;
    final family = ref.watch(familyProvider).value;
    return ShifaRowList(
      rows: [
        for (final papers in home.papers)
          ShifaRow(
            title: words.patientAppHomePapers(count: papers.count),
            subtitle: words.clinicAt(
              family?.person(papers.personId)?.name.given ?? '',
              papers.clinic,
            ),
            leading: const ShifaIconBox(ShifaGlyphs.document),
            onPressed: () => context.go(Routes.file),
          ),
      ],
    );
  }

  static List<Widget> _ways(
    BuildContext context,
    HomeNow home, {
    required bool offline,
  }) {
    final words = context.words;
    void search() => context.go(Routes.search);
    if (home.turns.isEmpty && home.coming.isEmpty) {
      return [
        Stacked(
          gap: context.shifa.spacing.space2,
          children: [
            MainButton(words.patientAppHomeFindDoctor, search),
            MainButton.second(
              words.patientAppHomeFindChart,
              () => unawaited(context.push(Routes.charts)),
            ),
          ],
        ),
      ];
    }
    if (offline) {
      return [MainButton.second(words.patientAppBookNeedsConnection, null)];
    }
    final asked =
        home.turns.isNotEmpty ||
        home.coming.length == 1 &&
            home.coming.first.can(AppointmentAct.confirm);
    return [
      if (asked)
        MainButton.second(
          words.patientAppBook,
          search,
          glyph: ShifaGlyphs.calendarAdd,
        )
      else
        MainButton(
          words.patientAppBook,
          search,
          glyph: ShifaGlyphs.calendarAdd,
        ),
    ];
  }
}

/// «الإشعارات متوقفة».
class _Deaf extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return ShifaNotice(
      tone: ShifaStatusTone.warning,
      glyph: ShifaGlyphs.bell,
      title: words.patientAppHomeOffTitle,
      text: words.patientAppHomeOffText,
      action: ShifaButton(
        label: words.patientAppHomeOffTurnOn,
        onPressed: () => unawaited(context.push(Routes.notices)),
      ),
    );
  }
}
