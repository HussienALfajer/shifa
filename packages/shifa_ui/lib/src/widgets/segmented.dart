import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';

/// Two or three views or values side by side, one of them chosen (the web
/// SegmentedControl): «القادمة / السابقة», «أنثى / ذكر». The chosen one is
/// raised and heavier, so the state is not colour alone.
class ShifaSegmented extends StatelessWidget {
  /// The [items] with [selected] chosen.
  const new({
    required this.label,
    required this.items,
    required this.selected,
    required this.onSelected,
    this.showLabel = false,
    super.key,
  });

  /// What a screen reader calls the group.
  final String label;

  /// Whether [label] also stands above it, as a field's does.
  final bool showLabel;

  /// One or two words each.
  final List<String> items;

  /// The chosen one's place; null before a choice.
  final int? selected;

  /// Called with a place.
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final bar = Container(
      padding: EdgeInsets.all(spacing.space05),
      decoration: BoxDecoration(
        color: c.bgSurfaceRaised,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusControl),
        border: Border.all(
          color: c.borderDefault,
          width: shifa.shapes.borderDefault,
        ),
      ),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: spacing.space05,
          children: [
            for (final (i, item) in items.indexed)
              Expanded(
                child: _Segment(
                  label: item,
                  selected: i == selected,
                  undecided: selected == null,
                  onPressed: () => onSelected(i),
                ),
              ),
          ],
        ),
      ),
    );
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: showLabel
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              spacing: spacing.space2,
              children: [
                ExcludeSemantics(
                  child: Text(
                    label,
                    style: shifa.typography.labelSm.copyWith(
                      color: c.textDefault,
                    ),
                  ),
                ),
                bar,
              ],
            )
          : bar,
    );
  }
}

class _Segment extends StatelessWidget {
  const new({
    required this.label,
    required this.selected,
    required this.undecided,
    required this.onPressed,
  });

  final String label;
  final bool selected;

  /// Nothing is chosen yet: both are offered, neither looks switched off.
  final bool undecided;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    return ShifaPressable(
      onPressed: onPressed,
      selected: selected,
      exclusive: true,
      builder: (context, state) => AnimatedContainer(
        duration: ShifaMotion.duration(context, shifa.motion.fast),
        curve: shifa.motion.standard,
        constraints: BoxConstraints(minHeight: spacing.touchTarget),
        padding: EdgeInsetsDirectional.symmetric(
          horizontal: spacing.space2,
          vertical: spacing.space2,
        ),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected || undecided && !state.pressed
              ? c.bgSurface
              : state.pressed
              ? c.selectionSubtle
              : c.bgSurface.withValues(alpha: 0),
          borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
          border: Border.all(
            color: state.focused
                ? c.borderFocus
                : selected || undecided
                ? c.borderStrong
                : c.bgSurface.withValues(alpha: 0),
            width: state.focused
                ? shifa.shapes.borderFocus
                : shifa.shapes.borderDefault,
          ),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: shifa.typography.paragraphData.copyWith(
            color: selected || undecided ? c.textDefault : c.textMuted,
            fontWeight: selected ? shifa.typography.titleSm.fontWeight : null,
          ),
        ),
      ),
    );
  }
}
