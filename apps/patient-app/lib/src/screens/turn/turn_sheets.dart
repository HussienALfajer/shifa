import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/turn/turn_words.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What can be chosen of when to be told (criterion 15); null: not told.
const nearChoices = <int?>[2, 3, 5, 10, null];

/// The ways offered, in minutes.
const travelChoices = [10, 20, 30, 45, 60];

/// «متى أنطلق؟» and «نبّهني», each with its panel.
class TurnAlerts extends ConsumerStatefulWidget {
  /// Of [item]'s [turn].
  const new(this.item, this.turn, {super.key});

  /// Which appointment.
  final Appointment item;

  /// How it stands.
  final Turn turn;

  @override
  ConsumerState<TurnAlerts> createState() => _TurnAlertsState();
}

class _TurnAlertsState extends ConsumerState<TurnAlerts> with Pressing {
  Future<void> _save({required int? near, required int? travel}) =>
      press(() async {
        final id = widget.item.id;
        final json = await ref
            .read(appointmentsRepositoryProvider)
            .alerts(id, near: near, travel: travel);
        if (mounted) await ref.read(turnProvider(id).notifier).take(json);
      });

  String get _who => whoOf(ref.read(familyProvider).value, widget.item);

  Future<void> _near() async {
    final words = context.words;
    final now = widget.turn.near;
    final picked = await _choose(
      title: words.patientAppTellMeTitle(who: _who),
      first: now,
      body: (choice, choose) => [
        for (final near in nearChoices)
          ShifaOption(
            title: near == null
                ? words.patientAppTellMeNot
                : words.patientAppPatients(count: near),
            detail: near == null ? words.patientAppTellMeNotText : null,
            selected: near == choice,
            onSelected: () => choose(near),
          ),
        Say.small(words.patientAppTellMeKept),
      ],
    );
    if (picked == null || picked.value == now || !mounted) return;
    await _save(near: picked.value, travel: widget.turn.travel);
  }

  Future<void> _travel() async {
    final words = context.words;
    final now = widget.turn.travel;
    final picked = await _choose(
      title: words.patientAppLeaveTitle,
      first: now ?? 20,
      none: now == null ? null : words.patientAppLeaveNot,
      body: (choice, choose) => [
        Wrap(
          spacing: context.shifa.spacing.space2,
          runSpacing: context.shifa.spacing.space2,
          children: [
            for (final minutes in {...travelChoices, ?now}.toList()..sort())
              ShifaChip(
                label: words.travelTime(minutes),
                selected: minutes == choice,
                onSelected: (_) => choose(minutes),
              ),
          ],
        ),
        Say.quiet(words.patientAppLeaveText),
      ],
    );
    if (picked == null || picked.value == now || !mounted) return;
    await _save(near: widget.turn.near, travel: picked.value);
  }

  /// A panel with a choice in it: the one saved, or null when it was closed.
  /// [none] is the way to choose nothing.
  Future<({int? value})?> _choose({
    required String title,
    required int? first,
    required List<Widget> Function(int? choice, ValueChanged<int?> choose) body,
    String? none,
  }) {
    final words = context.words;
    final navigator = Navigator.of(context);
    var choice = first;
    return showShifaBottomSheet<({int? value})>(
      context,
      title: title,
      closeLabel: words.patientAppClose,
      builder: (context) => StatefulBuilder(
        builder: (context, set) => SheetBody(
          children: body(choice, (value) => set(() => choice = value)),
        ),
      ),
      actions: [
        MainButton(words.patientAppSave, () => navigator.pop((value: choice))),
        if (none != null)
          MainButton.light(none, () => navigator.pop((value: null))),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final turn = widget.turn;
    final arrived = turn.state == TurnState.waiting;
    return ShifaRowList(
      rows: [
        if (!arrived)
          ShifaRow(
            title: words.patientAppLeaveWhen,
            subtitle: switch ((turn.travel, turn.leaveAt)) {
              (null, _) => words.patientAppLeaveAsk,
              (final way?, null) => words.patientAppLeaveKnown(
                minutes: words.travelTime(way),
              ),
              (final way?, final at?) => words.patientAppLeaveAt(
                minutes: words.travelTime(way),
                time: words.clock(at),
              ),
            },
            leading: const ShifaIconBox(ShifaGlyphs.route),
            onPressed: () => unawaited(_travel()),
          ),
        // Before the arrival of a time nobody is counted before it.
        if (turn.ahead != null || turn.yours != null)
          ShifaRow(
            title: words.patientAppTellMe,
            subtitle: switch (turn.near) {
              null => words.patientAppTellMeCall,
              final near => words.patientAppTellMeAt(
                who: whoOf(ref.watch(familyProvider).value, widget.item),
                count: near,
              ),
            },
            leading: const ShifaIconBox(ShifaGlyphs.bellRing),
            onPressed: () => unawaited(_near()),
          ),
      ],
    );
  }
}
