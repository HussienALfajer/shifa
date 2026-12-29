import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/mouth/tooth_mark.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// «ضرس تحت، يمينك» and, quieter, «السن 46».
class _ToothName extends StatelessWidget {
  const new(this.place, this.number);

  final String place;
  final String number;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      text: '$place ',
      style: context.shifa.strongText,
      children: [
        // The word and its number stay on one line.
        TextSpan(
          text: number.replaceAll(' ', '\u00A0'),
          style: context.shifa.quietText,
        ),
      ],
    ),
  );
}

/// A tooth in a list of a `ShifaRowList`: pressing it is pressing the tooth.
class ShifaToothRow extends StatelessWidget {
  /// The tooth at [place].
  const new({
    required this.place,
    required this.number,
    required this.lines,
    required this.selected,
    required this.onPressed,
    super.key,
  });

  /// Where it is, in words.
  final String place;

  /// «السن 46».
  final String number;

  /// What is on it.
  final List<ShifaToothLine> lines;

  /// Whether it is the one with the ring.
  final bool selected;

  /// Tells of it.
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => ShifaPressable(
    onPressed: onPressed,
    selected: selected,
    builder: (context, state) {
      final shifa = context.shifa;
      final c = shifa.colors;
      return AnimatedContainer(
        duration: ShifaMotion.duration(context, shifa.motion.fast),
        curve: shifa.motion.standard,
        constraints: const BoxConstraints(minHeight: ShifaTokens.space16),
        padding: EdgeInsets.symmetric(
          vertical: shifa.spacing.space3,
          horizontal: shifa.spacing.space4,
        ),
        color: selected
            ? c.selectionDefault
            : c.selectionSubtle.withValues(alpha: state.pressed ? 1 : 0),
        foregroundDecoration: state.focused
            ? BoxDecoration(
                border: Border.all(
                  color: c.borderFocus,
                  width: shifa.shapes.borderFocus,
                ),
              )
            : null,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          spacing: shifa.spacing.space1,
          children: [
            _ToothName(place, number),
            DefaultTextStyle.merge(
              style: shifa.typography.paragraphData.copyWith(
                color: c.textDefault,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: lines,
              ),
            ),
          ],
        ),
      );
    },
  );
}

/// What the pressed tooth has, in sentences, above the picture; before a
/// press, how to ask. A screen reader says it when it changes.
class ShifaToothTold extends StatelessWidget {
  /// Says [words].
  const new({required this.words, this.place, this.number, super.key});

  /// All of the tooth, or what to do.
  final String words;

  /// Where the pressed tooth is.
  final String? place;

  /// «السن 46».
  final String? number;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        width: double.infinity,
        // Room for the name and two lines, so that the picture rarely moves.
        constraints: const BoxConstraints(
          minHeight: ShifaTokens.space16 + ShifaTokens.space10,
        ),
        padding: EdgeInsets.symmetric(
          vertical: shifa.spacing.space3,
          horizontal: shifa.spacing.space4,
        ),
        decoration: BoxDecoration(
          color: c.cardBg,
          borderRadius: BorderRadius.circular(shifa.shapes.radiusSurface),
          border: Border.all(
            color: c.brandPrimary,
            width: shifa.shapes.borderDefault,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          spacing: shifa.spacing.space1,
          children: [
            if (place case final place?) _ToothName(place, number ?? ''),
            Text(
              words,
              style: shifa.typography.paragraphMd.copyWith(
                color: c.textDefault,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
