import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/papers/mouth.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/parts.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «مخطط أسناني» (spec B-01b, criteria 12 to 14; drawings
/// `design/screens/dental-chart/app-*`): what the pressed tooth has, the
/// picture, and all of it in lists.
class MouthPage extends StatefulWidget {
  /// The [mouth].
  const new({required this.mouth, this.newer, super.key});

  /// What the dentist sent.
  final MouthCopy mouth;

  /// That a newer one was sent, above it.
  final Widget? newer;

  @override
  State<MouthPage> createState() => _MouthPageState();
}

class _MouthPageState extends State<MouthPage> {
  /// The tooth that is told, and its number where none is recorded.
  ({int number, bool beside})? _chosen;

  final GlobalKey _told = GlobalKey();

  /// Large words leave no room for a box that stays: the page goes to it.
  bool get _stays => MediaQuery.textScalerOf(context).scale(1) < 1.5;

  void _press(int number, {bool beside = false}) {
    final tooth = (number: number, beside: beside);
    setState(() => _chosen = tooth == _chosen ? null : tooth);
    if (_chosen == null || _stays) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final box = _told.currentContext;
      if (box == null || !box.mounted) return;
      Scrollable.ensureVisible(
        box,
        duration: ShifaMotion.duration(box, box.shifa.motion.slow),
        curve: box.shifa.motion.standard,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    final mouth = widget.mouth;
    final side = EdgeInsets.symmetric(horizontal: spacing.space4);
    final top = Padding(
      padding: side.copyWith(top: spacing.space5),
      child: Stacked(
        children: [
          ?widget.newer,
          Say.quiet(
            words.patientFileMouthBy(
              date: ltr(dateText(mouth.day)),
              doctor: mouth.doctorName,
              clinic: mouth.clinicName,
            ),
          ),
        ],
      ),
    );
    final told = Padding(
      padding: side.copyWith(top: spacing.space3, bottom: spacing.space3),
      child: _toldBox(words),
    );
    final rest = Padding(
      padding: side.copyWith(
        bottom: spacing.space6 + MediaQuery.paddingOf(context).bottom,
      ),
      child: Stacked(gap: spacing.space5, children: _rest(words)),
    );
    if (!_stays) {
      return SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            top,
            KeyedSubtree(key: _told, child: told),
            rest,
          ],
        ),
      );
    }
    return CustomScrollView(
      slivers: [
        SliverToBoxAdapter(child: top),
        PinnedHeaderSliver(
          child: ColoredBox(color: context.shifa.colors.bgApp, child: told),
        ),
        SliverToBoxAdapter(child: rest),
      ],
    );
  }

  Widget _toldBox(AppWords words) {
    final chosen = _chosen;
    final tooth = widget.mouth.teeth
        .where((t) => t.isTold)
        .where((t) => (number: t.number, beside: t.beside) == chosen)
        .firstOrNull;
    if (tooth == null) {
      return ShifaToothTold(
        words: chosen == null
            ? words.patientFileMouthHint
            : words.patientFileMouthNothingOn,
      );
    }
    return ShifaToothTold(
      place: tooth.place,
      number: words.patientFileMouthTooth(number: '${tooth.number}'),
      words: tooth.words,
    );
  }

  List<Widget> _rest(AppWords words) {
    final mouth = widget.mouth;
    final chosen = _chosen;
    final told = mouth.teeth.where((t) => t.isTold);
    final needs = told.where((t) => t.needsCare);
    final others = told.where((t) => !t.needsCare);
    final hasPlan = mouth.whole.any((line) => line.kind == ShifaToothKind.plan);
    return [
      ShifaMouth(
        teeth: _drawn,
        chosen: chosen == null || chosen.beside ? null : chosen.number,
        right: words.patientFileMouthRight(to: mouth.reader.name),
        left: words.patientFileMouthLeft(to: mouth.reader.name),
        legend: {
          for (final kind in mouth.kinds)
            kind: words.patientFileMouthKind(kind: kind.name),
        },
        onTooth: _press,
      ),
      if (told.isEmpty && mouth.whole.isEmpty)
        Say.quiet(words.patientFileMouthNothing),
      if (needs.isNotEmpty)
        _Teeth(words.patientFileMouthNeeds, needs, chosen, _press),
      if (mouth.whole.isNotEmpty)
        _Part(
          title: words.patientFileMouthWhole,
          rows: [for (final line in mouth.whole) _WholeRow(line)],
        ),
      if (needs.isEmpty && told.isNotEmpty && !hasPlan)
        Say.quiet(words.patientFileMouthNoPlan),
      if (others.isNotEmpty)
        _Teeth(words.patientFileMouthHas, others, chosen, _press),
      Say.small(words.patientFileMouthNote),
    ];
  }

  late final Map<int, ShifaToothMarks> _drawn = {
    for (final tooth in widget.mouth.teeth)
      if (!tooth.beside) tooth.number: tooth.drawn,
  };
}

class _Part extends StatelessWidget {
  const new({required this.title, required this.rows});

  final String title;
  final List<Widget> rows;

  @override
  Widget build(BuildContext context) => Stacked(
    gap: context.shifa.spacing.space2,
    children: [
      Say.heading(title),
      ShifaRowList(rows: rows),
    ],
  );
}

class _Teeth extends StatelessWidget {
  const new(this.title, this.teeth, this.chosen, this.onTooth);

  final String title;
  final Iterable<PatientTooth> teeth;
  final ({int number, bool beside})? chosen;
  final void Function(int number, {bool beside}) onTooth;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return _Part(
      title: title,
      rows: [
        for (final tooth in teeth)
          ShifaToothRow(
            place: tooth.place,
            number: words.patientFileMouthTooth(number: '${tooth.number}'),
            lines: [
              for (final line in [...tooth.has, ...tooth.found])
                ShifaToothLine(kind: line.kind, text: line.text),
              if (tooth.plan.isNotEmpty)
                ShifaToothLine(
                  kind: tooth.planKind,
                  text: words.patientFileMouthPlan(what: tooth.plan.join('، ')),
                ),
            ],
            selected: (number: tooth.number, beside: tooth.beside) == chosen,
            onPressed: () => onTooth(tooth.number, beside: tooth.beside),
          ),
      ],
    );
  }
}

class _WholeRow extends StatelessWidget {
  const new(this.line);

  final MouthLine line;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return Padding(
      padding: EdgeInsets.symmetric(
        vertical: shifa.spacing.space3,
        horizontal: shifa.spacing.space4,
      ),
      child: DefaultTextStyle.merge(
        style: shifa.typography.paragraphData.copyWith(
          color: shifa.colors.textDefault,
        ),
        child: ShifaToothLine(kind: line.kind, text: line.text),
      ),
    );
  }
}

/// That the dentist sent another mouth after the one on the phone.
class NewerMouth extends StatelessWidget {
  /// [onShow] is null while there is no connection to fetch it.
  const new({required this.onShow, super.key});

  /// Shows it.
  final Future<void> Function()? onShow;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final onShow = this.onShow;
    return ShifaNotice(
      tone: ShifaStatusTone.info,
      title: onShow == null
          ? words.patientFileMouthNewerOffline
          : words.patientFileMouthNewer,
      action: onShow == null
          ? null
          : ShifaButton(
              label: words.patientFileMouthShowNewer,
              variant: ShifaButtonVariant.primary,
              onPressed: () => unawaited(onShow()),
            ),
    );
  }
}
