import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// One choice of several, a card with a radio mark at its end (A-11b
/// sheet): who it is for, how early to be told. Disabled when [onSelected]
/// is null.
class ShifaOption extends StatelessWidget {
  /// The choice called [title].
  const new({
    required this.title,
    required this.selected,
    required this.onSelected,
    this.detail,
    this.leading,
    super.key,
  });

  /// The bold line.
  final String title;

  /// A small line under it.
  final String? detail;

  /// An avatar at the logical start.
  final Widget? leading;

  /// Chosen or not.
  final bool selected;

  /// Chooses it.
  final VoidCallback? onSelected;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final detail = this.detail;
    final duration = ShifaMotion.duration(context, shifa.motion.fast);
    return ShifaPressable(
      onPressed: onSelected,
      checked: selected,
      exclusive: true,
      builder: (context, state) {
        final border = state.focused
            ? Border.all(color: c.borderFocus, width: shifa.shapes.borderFocus)
            : Border.all(
                color: !state.enabled
                    ? c.borderDefault
                    : selected
                    ? c.brandPrimary
                    : c.borderStrong,
                width: shifa.shapes.borderDefault,
              );
        final fg = state.enabled ? c.textDefault : c.textDisabled;
        return AnimatedContainer(
          duration: duration,
          curve: shifa.motion.standard,
          constraints: const BoxConstraints(minHeight: ShifaTokens.space16),
          padding: EdgeInsetsDirectional.symmetric(
            vertical: spacing.space3 - border.top.width,
            horizontal: spacing.space4 - border.top.width,
          ),
          decoration: BoxDecoration(
            color: !state.enabled
                ? c.bgSurfaceRaised
                : selected
                ? c.selectionDefault
                : state.pressed
                ? c.selectionSubtle
                : c.bgSurface,
            borderRadius: BorderRadius.circular(shifa.shapes.radiusControl),
            border: border,
          ),
          child: Row(
            spacing: spacing.space3,
            children: [
              ?leading,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(title, style: shifa.strongText.copyWith(color: fg)),
                    if (detail != null)
                      Text(
                        detail,
                        style: state.enabled
                            ? shifa.smallText
                            : shifa.smallText.copyWith(color: fg),
                      ),
                  ],
                ),
              ),
              AnimatedContainer(
                duration: duration,
                curve: shifa.motion.standard,
                width: spacing.space6,
                height: spacing.space6,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: c.bgSurface,
                  border: Border.all(
                    color: !state.enabled
                        ? c.borderDefault
                        : selected
                        ? c.brandPrimary
                        : c.borderStrong,
                    width: selected
                        ? spacing.space2 - shifa.shapes.borderDefault
                        : shifa.shapes.borderFocus,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
