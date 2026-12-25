import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// One line on a quiet fill at the foot of a card. Not exported: the
/// appointment's and the turn's card share it.
class ShifaCardNote extends StatelessWidget {
  /// Says [text].
  const new(this.text, {super.key});

  /// The line.
  final String text;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    return Container(
      padding: EdgeInsetsDirectional.symmetric(
        vertical: spacing.space2,
        horizontal: spacing.space3,
      ),
      decoration: BoxDecoration(
        color: shifa.colors.bgSurfaceRaised,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
      ),
      child: Text(
        text,
        style: shifa.typography.paragraphData.copyWith(
          color: shifa.colors.textDefault,
        ),
      ),
    );
  }
}
