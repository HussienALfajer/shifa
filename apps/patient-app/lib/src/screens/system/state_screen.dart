import 'package:flutter/widgets.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A whole screen that says one thing (board `A11bSystem`): a picture, a
/// title, a line or two, and at the bottom what can be done.
class StateScreen extends StatelessWidget {
  /// A screen titled [title].
  const new({
    required this.glyph,
    required this.title,
    required this.lines,
    this.tone = ShifaIconBoxTone.brand,
    this.actions = const [],
    super.key,
  });

  /// The picture.
  final ShifaGlyphData glyph;

  /// Its fill.
  final ShifaIconBoxTone tone;

  /// What happened.
  final String title;

  /// What it means.
  final List<String> lines;

  /// Buttons, the first one filled.
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final inset = MediaQuery.paddingOf(context);
    return Column(
      children: [
        Expanded(
          child: LayoutBuilder(
            builder: (context, box) => SingleChildScrollView(
              padding: EdgeInsetsDirectional.only(
                start: spacing.space4,
                end: spacing.space4,
                top: inset.top + spacing.space4,
                bottom: spacing.space4,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minWidth: double.infinity,
                  minHeight: box.maxHeight - inset.top - spacing.space4 * 2,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: spacing.space4,
                  children: [
                    ShifaIconBox.large(glyph, tone: tone),
                    Semantics(
                      header: true,
                      child: Text(
                        title,
                        style: shifa.typography.titleMd.copyWith(
                          color: shifa.colors.textDefault,
                        ),
                      ),
                    ),
                    for (final line in lines)
                      Text(
                        line,
                        style: shifa.typography.paragraphData.copyWith(
                          color: shifa.colors.textMuted,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (actions.isNotEmpty)
          Container(
            width: double.infinity,
            padding: EdgeInsetsDirectional.only(
              start: spacing.space4,
              end: spacing.space4,
              top: spacing.space3,
              bottom: spacing.space4 + inset.bottom,
            ),
            decoration: BoxDecoration(
              color: shifa.colors.bgApp,
              border: Border(
                top: BorderSide(
                  color: shifa.colors.borderDefault,
                  width: shifa.shapes.borderDefault,
                ),
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: spacing.space2,
              children: actions,
            ),
          ),
      ],
    );
  }
}
