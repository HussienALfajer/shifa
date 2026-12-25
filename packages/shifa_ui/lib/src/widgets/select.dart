import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/bottom_sheet.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/option.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';

/// Choosing one of several in a sheet from below: the country of a phone
/// number, how a person is related. The box looks like a text field.
class ShifaSelect extends StatelessWidget {
  /// A field named [label] over [items].
  const new({
    required this.label,
    required this.items,
    required this.selected,
    required this.onSelected,
    this.placeholder = '',
    super.key,
  });

  /// What it chooses; also the sheet's title.
  final String label;

  /// The choices.
  final List<String> items;

  /// The chosen one's place; null before a choice.
  final int? selected;

  /// Called with a place; null disables it.
  final ValueChanged<int>? onSelected;

  /// What the box shows before a choice.
  final String placeholder;

  Future<void> _open(BuildContext context) async {
    final chosen = await showShifaBottomSheet<int>(
      context,
      title: label,
      builder: (context) => Padding(
        padding: EdgeInsetsDirectional.all(context.shifa.spacing.space4),
        child: Column(
          spacing: context.shifa.spacing.space2,
          children: [
            for (final (i, item) in items.indexed)
              ShifaOption(
                title: item,
                selected: i == selected,
                onSelected: () => Navigator.of(context).pop(i),
              ),
          ],
        ),
      ),
    );
    if (chosen != null) onSelected?.call(chosen);
  }

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final selected = this.selected;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: spacing.space2,
      children: [
        ExcludeSemantics(
          child: Text(
            label,
            style: shifa.typography.labelSm.copyWith(color: c.textDefault),
          ),
        ),
        Semantics(
          label: label,
          child: ShifaPressable(
            onPressed: onSelected == null
                ? null
                : () => unawaited(_open(context)),
            builder: (context, state) => AnimatedContainer(
              duration: ShifaMotion.duration(context, shifa.motion.fast),
              curve: shifa.motion.standard,
              constraints: BoxConstraints(minHeight: spacing.touchTarget),
              padding: EdgeInsetsDirectional.symmetric(
                horizontal: spacing.space3,
                vertical: spacing.space2,
              ),
              decoration: BoxDecoration(
                color: state.pressed ? c.selectionSubtle : c.inputBg,
                borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
                border: Border.all(
                  color: state.focused ? c.borderFocus : c.inputBorder,
                  width: state.focused
                      ? shifa.shapes.borderFocus
                      : shifa.shapes.borderDefault,
                ),
              ),
              child: Row(
                spacing: spacing.space2,
                children: [
                  Expanded(
                    child: Text(
                      selected == null ? placeholder : items[selected],
                      style: shifa.typography.paragraphMd.copyWith(
                        color: selected == null ? c.textMuted : c.inputFg,
                      ),
                    ),
                  ),
                  // The chevron points down: it opens from below.
                  Transform.rotate(
                    angle: math.pi / 2,
                    child: Directionality(
                      textDirection: TextDirection.ltr,
                      child: ShifaGlyph(
                        ShifaGlyphs.chevronForward,
                        size: spacing.space5,
                        color: c.iconMuted,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}
