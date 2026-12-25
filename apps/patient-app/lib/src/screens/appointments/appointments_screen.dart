import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/screens/appointments/visit_card.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/shell/bell.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «مواعيدي»: the family's appointments in every linked clinic, whoever
/// booked them (board `A11bAppointments`).
class AppointmentsScreen extends ConsumerStatefulWidget {
  /// The second tab.
  const new({super.key});

  @override
  ConsumerState<AppointmentsScreen> createState() => _AppointmentsScreenState();
}

class _AppointmentsScreenState extends ConsumerState<AppointmentsScreen>
    with Pressing {
  bool _past = false;

  /// Whose are shown; null is everybody's.
  String? _personId;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final loaded = ref.watch(appointmentsProvider);
    final value = loaded.value;
    return AppPage(
      title: words.patientAppTabAppointments,
      root: true,
      lazy: true,
      actions: const [InboxBell()],
      children: [
        ShifaSegmented(
          label: words.patientAppSegmentLabel,
          items: [words.patientAppSegmentComing, words.patientAppSegmentPast],
          selected: _past ? 1 : 0,
          onSelected: (i) => setState(() => _past = i == 1),
        ),
        if (value == null)
          if (loaded.failed) _failed(loaded) else const Shapes()
        else ...[
          if (loaded.stale) AsOf(loaded, now: ref.read(nowProvider)()),
          ?_people(value),
          if (value.missing.isNotEmpty) MissingClinics(value.missing),
          if (_past) ..._older() else ..._coming(value),
        ],
      ],
    );
  }

  Widget _failed(Loaded<AppointmentList> loaded) => LoadFailed(
    error: loaded.error!,
    onRetry: ref.read(appointmentsProvider.notifier).refresh,
  );

  /// Whose, once there are several to tell apart.
  Widget? _people(AppointmentList list) {
    final family = ref.watch(familyProvider).value?.people;
    final having = <String, String>{
      for (final item in [...list.coming, ...list.past])
        ?item.personId: item.givenName,
    };
    final people = [
      if (family == null)
        for (final MapEntry(:key, :value) in having.entries) (key, value)
      else
        for (final person in family)
          if (having.containsKey(person.id)) (person.id, person.name.given),
    ];
    if (people.length < 2) return null;
    return ShifaChoiceBar(
      label: context.words.patientAppPeopleLabel,
      choices: [
        ShifaChoice(context.words.patientAppEveryone),
        for (final (_, name) in people) ShifaChoice(name, person: name),
      ],
      selected: people.indexWhere((person) => person.$1 == _personId) + 1,
      onSelected: (i) =>
          setState(() => _personId = i == 0 ? null : people[i - 1].$1),
    );
  }

  List<Widget> _coming(AppointmentList list) {
    final words = context.words;
    final items = [
      for (final item in list.coming)
        if (_personId == null || item.personId == _personId) item,
    ];
    if (items.isEmpty) {
      return [
        ShifaEmptyState(
          glyph: ShifaGlyphs.calendar,
          title: words.patientAppHomeNothingTitle,
          text: words.patientAppAppointmentsEmptyText,
          action: ShifaButton(
            label: words.patientAppBook,
            variant: ShifaButtonVariant.primary,
            onPressed: () => context.go(Routes.search),
          ),
        ),
      ];
    }
    return _cards(items);
  }

  List<Widget> _older() {
    final words = context.words;
    final past = ref.watch(pastProvider(_personId));
    final page = past.value;
    if (page == null) {
      return [
        if (past.error case final error? when !past.isLoading)
          LoadFailed(
            error: AppError.from(error),
            onRetry: () async => ref.invalidate(pastProvider(_personId)),
          )
        else
          const Shapes(),
      ];
    }
    if (page.items.isEmpty) {
      return [
        ShifaEmptyState(
          glyph: ShifaGlyphs.calendar,
          title: words.patientAppPastEmpty,
          text: words.patientAppPastEmptyText,
        ),
      ];
    }
    return [
      ..._cards(page.items),
      if (page.cursor != null)
        MainButton.second(
          words.patientAppPastMore,
          () =>
              unawaited(press(ref.read(pastProvider(_personId).notifier).more)),
          busy: page.adding,
        ),
    ];
  }

  static List<Widget> _cards(List<Appointment> items) => [
    for (final item in items) VisitCard(item, key: ValueKey(item.id)),
  ];
}

/// «لم نستطع تحميل مواعيدك», and the way to try again.
class LoadFailed extends StatelessWidget {
  /// Failed with [error].
  const new({required this.error, required this.onRetry, super.key});

  /// What went wrong.
  final AppError error;

  /// Tries again.
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    if (error is OfflineError) {
      return FailedNotice(error: error, onRetry: onRetry);
    }
    return ShifaEmptyState(
      glyph: ShifaGlyphs.warning,
      title: words.patientAppHomeLoadFailed,
      text: errorWords(words, error),
      action: ShifaButton(
        label: words.patientAppRetry,
        variant: ShifaButtonVariant.primary,
        onPressed: () => unawaited(onRetry()),
      ),
    );
  }
}
