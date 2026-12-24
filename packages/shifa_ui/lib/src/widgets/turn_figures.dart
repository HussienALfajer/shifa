import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// One figure of a turn: what it counts, its value, and whether it is mine.
typedef ShifaFigure = ({String label, String value, bool mine});

/// The figures of a turn side by side, or one under another when the text is
/// so large that a value or its label would not fit its cell. Not exported:
/// the turn card and the whole turn share it.
class ShifaFigures extends StatelessWidget {
  /// Shows [figures].
  const new({required this.figures, super.key});

  /// Two or three figures.
  final List<ShifaFigure> figures;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final gap = shifa.spacing.space2;
    final value = shifa.typography.titleMd.copyWith(
      fontWeight: shifa.typography.titleDisplay.fontWeight,
      fontFeatures: shifa.typography.paragraphData.fontFeatures,
    );
    return LayoutBuilder(
      builder: (context, box) {
        final cell =
            (box.maxWidth - gap * (figures.length - 1)) / figures.length -
            shifa.spacing.space2;
        final label = shifa.typography.paragraphCaption;
        final widest = figures
            .expand(
              (f) => [
                _width(context, f.value, value),
                _width(context, f.label, label),
              ],
            )
            .reduce(math.max);
        final cells = [
          for (final figure in figures)
            _Cell(figure: figure, value: value, row: widest > cell),
        ];
        if (widest > cell) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            spacing: gap,
            children: cells,
          );
        }
        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: gap,
            children: [for (final cell in cells) Expanded(child: cell)],
          ),
        );
      },
    );
  }

  static double _width(BuildContext context, String text, TextStyle style) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return width;
  }
}

class _Cell extends StatelessWidget {
  const new({required this.figure, required this.value, required this.row});

  final ShifaFigure figure;
  final TextStyle value;
  final bool row;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final label = Text(
      figure.label,
      textAlign: row ? TextAlign.start : TextAlign.center,
      style: shifa.typography.paragraphCaption.copyWith(color: c.textMuted),
    );
    final number = Text(
      figure.value,
      style: value.copyWith(color: c.textDefault),
    );
    return Container(
      padding: EdgeInsetsDirectional.symmetric(
        vertical: spacing.space3,
        horizontal: row ? spacing.space4 : spacing.space1,
      ),
      decoration: BoxDecoration(
        color: figure.mine ? c.selectionDefault : c.bgSurfaceRaised,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusControl),
      ),
      child: row
          ? Row(
              children: [
                Expanded(child: label),
                SizedBox(width: spacing.space2),
                number,
              ],
            )
          : Column(mainAxisSize: MainAxisSize.min, children: [label, number]),
    );
  }
}

/// How near my turn is: ten steps, the green ones passed and the gold one
/// me. Decorative: the figures beside it say the same in numbers.
class ShifaTurnTrack extends StatelessWidget {
  /// The track with [ahead] patients before me.
  const new({required this.ahead, super.key});

  /// Steps of the track, mine the last.
  static const steps = 10;

  /// Patients before me.
  final int ahead;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final passed = math.max(0, steps - 1 - ahead);
    return ExcludeSemantics(
      child: Row(
        spacing: shifa.spacing.space1,
        children: [
          for (var i = 0; i < steps; i++)
            Expanded(
              child: Container(
                height: ShifaTokens.space2,
                decoration: BoxDecoration(
                  color: i == steps - 1
                      ? c.brandAccent
                      : i < passed
                      ? c.brandPrimary
                      : c.borderDefault,
                  borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
