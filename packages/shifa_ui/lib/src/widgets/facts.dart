import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// One line of [ShifaFacts]: a glyph, what is so, and a small line on it.
@immutable
class ShifaFact {
  /// The fact [title].
  const new(this.glyph, this.title, [this.detail]);

  /// Its picture.
  final ShifaGlyphData glyph;

  /// The line.
  final String title;

  /// The small line under it.
  final String? detail;
}

/// Short facts under each other, each beside its glyph: what a booking
/// costs, what deleting the account erases, where the clinic is.
class ShifaFacts extends StatelessWidget {
  /// The [facts] from the top.
  const new({required this.facts, super.key});

  /// The lines.
  final List<ShifaFact> facts;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: spacing.space3,
      children: [
        for (final fact in facts)
          MergeSemantics(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: spacing.space3,
              children: [
                Padding(
                  padding: EdgeInsetsDirectional.only(top: spacing.space05),
                  child: ShifaGlyph(
                    fact.glyph,
                    size: glyphBeside(context, spacing.space5),
                    color: shifa.colors.textMuted,
                  ),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        fact.title,
                        style: shifa.typography.paragraphData.copyWith(
                          color: shifa.colors.textDefault,
                        ),
                      ),
                      if (fact.detail case final detail?)
                        Text(detail, style: shifa.smallText),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
