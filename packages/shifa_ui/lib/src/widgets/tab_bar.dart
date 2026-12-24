import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// One tab: its glyph and its word.
@immutable
class ShifaTab {
  /// A tab that says [label].
  const new({required this.glyph, required this.label});

  /// The picture above the word.
  final ShifaGlyphData glyph;

  /// One word: «الرئيسية».
  final String label;
}

/// The bar at the bottom of the patient app's five main screens. The chosen
/// tab has a fill behind its glyph and a heavier word, never colour alone.
/// It clears the system's bottom inset. Its words stop growing at 1.6 times
/// (as drawn), and one that would touch its neighbour is drawn smaller; a
/// screen reader reads them whole.
class ShifaTabBar extends StatelessWidget {
  /// A bar of [tabs] with [selected] chosen.
  const new({
    required this.tabs,
    required this.selected,
    required this.onSelected,
    this.label = 'التنقل',
    super.key,
  });

  /// The largest text of the bar, as drawn at twice the text size.
  static const double maxTextScale = 1.6;

  /// The tabs from the logical start.
  final List<ShifaTab> tabs;

  /// The chosen one's place.
  final int selected;

  /// Called with a tab's place, also for the chosen one (back to its top).
  final ValueChanged<int> onSelected;

  /// What a screen reader calls the bar.
  final String label;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: label,
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: maxTextScale,
        child: Container(
          padding: EdgeInsetsDirectional.only(
            start: spacing.space1,
            end: spacing.space1,
            top: spacing.space1,
            bottom: spacing.space2 + MediaQuery.paddingOf(context).bottom,
          ),
          decoration: BoxDecoration(
            color: shifa.colors.bgSurface,
            border: Border(
              top: BorderSide(
                color: shifa.colors.borderDefault,
                width: shifa.shapes.borderDefault,
              ),
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final (i, tab) in tabs.indexed)
                Expanded(
                  child: _Tab(
                    tab: tab,
                    selected: i == selected,
                    onPressed: () => onSelected(i),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Tab extends StatelessWidget {
  const new({
    required this.tab,
    required this.selected,
    required this.onPressed,
  });

  final ShifaTab tab;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final fg = selected ? c.textDefault : c.textMuted;
    return ShifaPressable(
      onPressed: onPressed,
      selected: selected,
      exclusive: true,
      builder: (context, state) => Container(
        constraints: const BoxConstraints(
          minHeight: ShifaDensityComfortable.sizeControlLg,
        ),
        padding: EdgeInsetsDirectional.only(top: spacing.space1),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(shifa.shapes.radiusControl),
          border: state.focused
              ? Border.all(
                  color: c.borderFocus,
                  width: shifa.shapes.borderFocus,
                )
              : null,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AnimatedContainer(
              duration: ShifaMotion.duration(context, shifa.motion.fast),
              curve: shifa.motion.standard,
              width: ShifaTokens.space13,
              height: glyphBeside(context, ShifaTokens.space7),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected
                    ? c.selectionStrong
                    : state.pressed
                    ? c.selectionDefault
                    : c.selectionStrong.withValues(alpha: 0),
                borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
              ),
              child: ShifaGlyph(
                tab.glyph,
                size: glyphBeside(context, spacing.space6),
                color: fg,
              ),
            ),
            SizedBox(height: spacing.space05),
            Padding(
              padding: EdgeInsetsDirectional.symmetric(
                horizontal: spacing.space1,
              ),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  tab.label,
                  maxLines: 1,
                  style: shifa.typography.paragraphCaption.copyWith(
                    color: fg,
                    height: shifa.typography.callTitle.height,
                    fontWeight: selected
                        ? shifa.typography.titleSm.fontWeight
                        : null,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
