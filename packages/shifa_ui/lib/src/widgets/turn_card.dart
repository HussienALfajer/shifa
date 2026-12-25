import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/badge.dart';
import 'package:shifa_ui/src/widgets/card.dart';
import 'package:shifa_ui/src/widgets/card_note.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';
import 'package:shifa_ui/src/widgets/turn_figures.dart';

/// The words of a turn, the same on the card and on the whole screen.
@immutable
class ShifaTurnLabels {
  /// The Arabic words by default.
  const new({
    this.title = 'دورك اليوم',
    this.mine = 'رقمك',
    this.now = 'الآن',
    this.ahead = 'أمامك',
    this.expected = 'الوقت المتوقع',
    this.notStarted = 'لم يبدأ',
  });

  /// The card's title.
  final String title;

  /// My number.
  final String mine;

  /// The number inside now.
  final String now;

  /// How many are before me.
  final String ahead;

  /// About when I go in.
  final String expected;

  /// In place of the number inside, before the first call.
  final String notStarted;
}

/// My turn today on the home screen: my number, the number inside, how many
/// are before me and about when. Opens the live screen.
class ShifaTurnCard extends StatelessWidget {
  /// The turn of [number].
  const new({
    required this.number,
    required this.now,
    required this.ahead,
    required this.status,
    required this.about,
    this.expected,
    this.time,
    this.note,
    this.labels = const ShifaTurnLabels(),
    this.onPressed,
    super.key,
  });

  /// My number; null of an appointment by time before its patient arrives.
  final int? number;

  /// In place of the number while there is none: «11:50».
  final String? time;

  /// One line on a quiet fill: when to leave.
  final String? note;

  /// The number inside; null before the first call.
  final int? now;

  /// How many are before me; null when it is not known.
  final int? ahead;

  /// How the turn stands: «الدور يتحرك», or «كما كان 09:12» offline.
  final ShifaBadge status;

  /// Whose turn, which doctor and where.
  final String about;

  /// About when, «11:50»; null when nobody knows yet.
  final String? expected;

  /// The words around the figures.
  final ShifaTurnLabels labels;

  /// Opens the live screen.
  final VoidCallback? onPressed;

  /// What stands in place of a number nobody knows.
  static const unknown = '-';

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final expected = this.expected;
    final note = this.note;
    return ShifaCard(
      padding: spacing.space4,
      onPressed: onPressed,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: spacing.space4,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: spacing.space3,
            runSpacing: spacing.space2,
            children: [
              Text(labels.title, style: shifa.strongText),
              status,
            ],
          ),
          ShifaFigures(
            figures: [
              (
                label: labels.mine,
                value: '${number ?? time ?? unknown}',
                mine: true,
              ),
              (
                label: labels.now,
                value: '${now ?? labels.notStarted}',
                mine: false,
              ),
              (label: labels.ahead, value: '${ahead ?? unknown}', mine: false),
            ],
          ),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: spacing.space3,
            runSpacing: spacing.space1,
            children: [
              Text(about, style: shifa.quietText),
              if (expected != null)
                Text('${labels.expected} $expected', style: shifa.strongText),
            ],
          ),
          if (note != null) ShifaCardNote(note),
        ],
      ),
    );
  }
}

/// The whole turn on the live screen: my number as large as the phone
/// allows, how near it is, and the same figures in words.
class ShifaTurnView extends StatelessWidget {
  /// The turn of [number].
  const new({
    required this.number,
    required this.now,
    required this.ahead,
    required this.status,
    this.expected,
    this.time,
    this.note,
    this.labels = const ShifaTurnLabels(),
    super.key,
  });

  /// My number; null of an appointment by time before its patient arrives.
  final int? number;

  /// In place of the number while there is none: «11:50».
  final String? time;

  /// The number inside; null before the first call.
  final int? now;

  /// How many are before me; null hides the track.
  final int? ahead;

  /// How the turn stands.
  final ShifaBadge status;

  /// About when, «11:50».
  final String? expected;

  /// A small line under the figures: how fresh they are.
  final String? note;

  /// The words around the figures.
  final ShifaTurnLabels labels;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final ahead = this.ahead;
    final note = this.note;
    return ShifaCard(
      padding: spacing.space4,
      child: MergeSemantics(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: spacing.space4,
          children: [
            Column(
              mainAxisSize: MainAxisSize.min,
              spacing: spacing.space1,
              children: [
                Text(labels.mine, style: shifa.quietText),
                // Read from across the room at any text size: it stays 88.
                FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    '${number ?? time ?? ShifaTurnCard.unknown}',
                    textScaler: TextScaler.noScaling,
                    style: shifa.typography.turnNumber.copyWith(
                      color: shifa.colors.textDefault,
                    ),
                  ),
                ),
                status,
              ],
            ),
            if (ahead != null) ShifaTurnTrack(ahead: ahead),
            ShifaFigures(
              figures: [
                (
                  label: labels.now,
                  value: '${now ?? labels.notStarted}',
                  mine: false,
                ),
                (
                  label: labels.ahead,
                  value: '${ahead ?? ShifaTurnCard.unknown}',
                  mine: false,
                ),
                (
                  label: labels.expected,
                  value: expected ?? ShifaTurnCard.unknown,
                  mine: false,
                ),
              ],
            ),
            if (note != null)
              Text(note, textAlign: TextAlign.center, style: shifa.smallText),
          ],
        ),
      ),
    );
  }
}
