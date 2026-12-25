import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// How far a flow of a few screens has come: one bar per step, the done ones
/// and the present one filled. A screen reader hears [label].
class ShifaStepBar extends StatelessWidget {
  /// Step [step] (from 1) of [of].
  const new({
    required this.step,
    required this.of,
    required this.label,
    super.key,
  });

  /// The present step, from 1.
  final int step;

  /// How many there are.
  final int of;

  /// «الخطوة 2 من 4».
  final String label;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return Semantics(
      label: label,
      child: Row(
        spacing: shifa.spacing.space1,
        children: [
          for (var i = 0; i < of; i++)
            Expanded(
              child: Container(
                height: shifa.spacing.space1,
                decoration: BoxDecoration(
                  color: i < step
                      ? shifa.colors.brandPrimary
                      : shifa.colors.borderDefault,
                  borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
