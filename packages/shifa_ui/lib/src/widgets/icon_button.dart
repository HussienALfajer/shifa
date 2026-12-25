import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// A 48 × 48 button with one glyph (app bar actions, close buttons); its
/// [label] is what a screen reader says. Disabled when [onPressed] is null.
class ShifaIconButton extends StatelessWidget {
  /// A button drawing [glyph], named [label].
  const new({
    required this.glyph,
    required this.label,
    required this.onPressed,
    this.count = 0,
    super.key,
  });

  /// How many wait behind it, on a mark at its corner; none for 0. The
  /// [label] says it to a screen reader.
  final int count;

  /// What it draws (directional glyphs mirror in Arabic).
  final ShifaGlyphData glyph;

  /// Its name: «رجوع», «إغلاق».
  final String label;

  /// The action; null disables it.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final side = shifa.spacing.touchTarget;
    return ShifaPressable(
      onPressed: onPressed,
      semanticLabel: label,
      builder: (context, state) => AnimatedContainer(
        duration: ShifaMotion.duration(context, shifa.motion.fast),
        width: side,
        height: side,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: state.pressed
              ? c.selectionDefault
              : c.bgSurface.withValues(alpha: 0),
          borderRadius: BorderRadius.circular(shifa.shapes.radiusControl),
          border: state.focused
              ? Border.all(
                  color: c.borderFocus,
                  width: shifa.shapes.borderFocus,
                )
              : null,
        ),
        child: Stack(
          children: [
            SizedBox.square(
              dimension: side,
              child: Center(
                child: ShifaGlyph(
                  glyph,
                  size: glyphBeside(context, shifa.spacing.space6),
                  color: state.enabled ? c.iconDefault : c.textDisabled,
                ),
              ),
            ),
            if (count > 0)
              PositionedDirectional(
                top: shifa.spacing.space1,
                end: shifa.spacing.space05,
                child: _Count(count),
              ),
          ],
        ),
      ),
    );
  }
}

class _Count extends StatelessWidget {
  const new(this.count);

  final int count;

  /// More than this fit nowhere and mean nothing more.
  static const _most = 9;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final side = shifa.spacing.space5;
    return ExcludeSemantics(
      child: Container(
        constraints: BoxConstraints(minWidth: side),
        height: side,
        padding: EdgeInsets.symmetric(horizontal: shifa.spacing.space1),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: shifa.colors.brandPrimary,
          borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
        ),
        child: Text(
          count > _most ? '$_most+' : '$count',
          // The mark keeps its size: the button's name says the number.
          textScaler: TextScaler.noScaling,
          textDirection: TextDirection.ltr,
          style: shifa.typography.paragraphCaption.copyWith(
            color: shifa.colors.brandOnPrimary,
            fontWeight: shifa.typography.titleSm.fontWeight,
            height: 1,
          ),
        ),
      ),
    );
  }
}
