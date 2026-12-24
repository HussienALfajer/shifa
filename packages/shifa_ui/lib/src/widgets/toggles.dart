import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// Something that is on or off at once, saved by the press: a kind of
/// reminder, the fingerprint. The whole line is pressed. The thumb sits at
/// the logical end with a tick when on, so the state is not colour alone.
/// Disabled when [onChanged] is null.
class ShifaSwitch extends StatelessWidget {
  /// A switch called [label].
  const new({
    required this.label,
    required this.value,
    required this.onChanged,
    this.description,
    super.key,
  });

  /// What it turns on.
  final String label;

  /// A line under it: why it is disabled, what it does.
  final String? description;

  /// On or off.
  final bool value;

  /// Called with the new state; null disables it.
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final onChanged = this.onChanged;
    return ShifaPressable(
      onPressed: onChanged == null ? null : () => onChanged(!value),
      toggled: value,
      builder: (context, state) => _ToggleLine(
        label: label,
        description: description,
        state: state,
        mark: _track(context, state),
      ),
    );
  }

  Widget _track(BuildContext context, ShifaPressState state) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final duration = ShifaMotion.duration(context, shifa.motion.fast);
    return AnimatedContainer(
      duration: duration,
      width: ShifaDensityComfortable.sizeControlMd,
      height: shifa.spacing.space6,
      padding: EdgeInsets.all(shifa.spacing.space05),
      decoration: BoxDecoration(
        color: !state.enabled
            ? c.borderDefault
            : value
            ? c.brandPrimary
            : c.borderStrong,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
      ),
      child: AnimatedAlign(
        duration: duration,
        curve: shifa.motion.standard,
        alignment: value
            ? AlignmentDirectional.centerEnd
            : AlignmentDirectional.centerStart,
        child: Container(
          width: shifa.spacing.space5,
          height: shifa.spacing.space5,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: state.enabled ? c.bgSurface : c.bgSurfaceRaised,
            boxShadow: state.enabled ? shifa.shapes.shadowCard : null,
          ),
          child: value
              ? ShifaGlyph(
                  ShifaGlyphs.check,
                  size: shifa.spacing.space3,
                  color: state.enabled ? c.brandPrimary : c.textDisabled,
                )
              : null,
        ),
      ),
    );
  }
}

/// A box that is ticked or not, saved with the form around it. The whole
/// line is pressed. Disabled when [onChanged] is null.
class ShifaCheckbox extends StatelessWidget {
  /// A box called [label].
  const new({
    required this.label,
    required this.value,
    required this.onChanged,
    this.description,
    super.key,
  });

  /// What it ticks.
  final String label;

  /// A line under it.
  final String? description;

  /// Ticked or not.
  final bool value;

  /// Called with the new state; null disables it.
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final onChanged = this.onChanged;
    return ShifaPressable(
      onPressed: onChanged == null ? null : () => onChanged(!value),
      checked: value,
      builder: (context, state) => _ToggleLine(
        label: label,
        description: description,
        state: state,
        mark: _box(context, state),
      ),
    );
  }

  Widget _box(BuildContext context, ShifaPressState state) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final (bg, line) = !state.enabled
        ? (c.bgSurfaceRaised, c.borderDefault)
        : value
        ? (c.brandPrimary, c.brandPrimary)
        : (c.bgSurface, state.pressed ? c.textMuted : c.borderStrong);
    return AnimatedContainer(
      duration: ShifaMotion.duration(context, shifa.motion.fast),
      width: shifa.spacing.space5,
      height: shifa.spacing.space5,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusMark),
        border: Border.all(color: line, width: shifa.shapes.borderFocus),
      ),
      child: value
          ? ShifaGlyph(
              ShifaGlyphs.check,
              size: shifa.spacing.space4,
              color: state.enabled ? c.brandOnPrimary : c.textDisabled,
            )
          : null,
    );
  }
}

/// The line of a switch or a checkbox: the mark at the logical start, the
/// words after it.
class _ToggleLine extends StatelessWidget {
  const new({
    required this.label,
    required this.description,
    required this.state,
    required this.mark,
  });

  final String label;
  final String? description;
  final ShifaPressState state;
  final Widget mark;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final description = this.description;
    final fg = state.enabled ? c.textDefault : c.textDisabled;
    return Container(
      constraints: BoxConstraints(minHeight: spacing.touchTarget),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
        border: state.focused
            ? Border.all(color: c.borderFocus, width: shifa.shapes.borderFocus)
            : null,
      ),
      child: Row(
        spacing: spacing.space2,
        children: [
          mark,
          Expanded(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: spacing.space2),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    label,
                    style: shifa.typography.paragraphMd.copyWith(
                      color: fg,
                      height: shifa.typography.labelMd.height,
                    ),
                  ),
                  if (description != null)
                    Text(
                      description,
                      style: shifa.quietText.copyWith(
                        fontSize: shifa.typography.labelSm.fontSize,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
