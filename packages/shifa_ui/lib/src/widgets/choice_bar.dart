import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/avatar.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// One choice of a [ShifaChoiceBar]: a word, with an avatar for a person.
@immutable
class ShifaChoice {
  /// A choice that says [label].
  const new(this.label, {this.person});

  /// A short word: «الكل», «ريم».
  final String label;

  /// The person's full name, for their initials and a screen reader.
  final String? person;
}

/// A row of pills of which one is chosen, scrolling when it is wider than
/// the phone: the person switcher of the family, and filters. The chosen one
/// has a fill, an outline and heavier words. [padding] is the space before
/// the first and after the last, so the row runs from edge to edge.
class ShifaChoiceBar extends StatelessWidget {
  /// A bar of [choices] with [selected] chosen.
  const new({
    required this.choices,
    required this.selected,
    required this.onSelected,
    this.padding = 0,
    this.label,
    super.key,
  });

  /// The pills from the logical start.
  final List<ShifaChoice> choices;

  /// The chosen one's place.
  final int selected;

  /// Called with a pill's place.
  final ValueChanged<int> onSelected;

  /// The space at both ends.
  final double padding;

  /// What a screen reader calls the row: «الأشخاص».
  final String? label;

  @override
  Widget build(BuildContext context) {
    final spacing = context.shifa.spacing;
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: EdgeInsetsDirectional.symmetric(
          horizontal: padding,
          vertical: spacing.space05,
        ),
        child: Row(
          spacing: spacing.space2,
          children: [
            for (final (i, choice) in choices.indexed)
              _Pill(
                choice: choice,
                selected: i == selected,
                onPressed: () => onSelected(i),
              ),
          ],
        ),
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const new({
    required this.choice,
    required this.selected,
    required this.onPressed,
  });

  final ShifaChoice choice;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final person = choice.person;
    return ShifaPressable(
      onPressed: onPressed,
      selected: selected,
      exclusive: true,
      semanticLabel: person,
      builder: (context, state) => AnimatedContainer(
        duration: ShifaMotion.duration(context, shifa.motion.fast),
        curve: shifa.motion.standard,
        constraints: BoxConstraints(
          minHeight: spacing.touchTarget,
          minWidth: spacing.touchTarget,
        ),
        padding: EdgeInsetsDirectional.only(
          start: person == null ? spacing.space4 : spacing.space2,
          end: spacing.space4,
          top: spacing.space1,
          bottom: spacing.space1,
        ),
        decoration: BoxDecoration(
          color: selected
              ? c.selectionStrong
              : state.pressed
              ? c.selectionSubtle
              : c.bgSurface,
          borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
          border: Border.all(
            color: state.focused
                ? c.borderFocus
                : selected
                ? c.brandPrimary
                : c.borderDefault,
            width: state.focused
                ? shifa.shapes.borderFocus
                : shifa.shapes.borderDefault,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          spacing: spacing.space2,
          children: [
            if (person != null)
              ShifaAvatar(
                name: person,
                size: ShifaAvatarSize.sm,
                decorative: true,
              ),
            ExcludeSemantics(
              excluding: person != null,
              child: Text(
                choice.label,
                style: selected
                    ? shifa.strongText.copyWith(
                        fontSize: shifa.typography.paragraphData.fontSize,
                      )
                    : shifa.typography.paragraphData.copyWith(
                        color: c.textDefault,
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
