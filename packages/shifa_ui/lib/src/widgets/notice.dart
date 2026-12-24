import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/badge.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/row_list.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// A message inside a page (the web Callout): its tone's fill, outline and
/// glyph, a title and a sentence. A warning or an error that appears after a
/// press is announced at once; the page text itself stays the default colour.
class ShifaNotice extends StatelessWidget {
  /// A message titled [title].
  const new({
    required this.title,
    required this.tone,
    this.text,
    this.glyph,
    this.action,
    super.key,
  });

  /// A few words in weight 500.
  final String title;

  /// One or two sentences.
  final String? text;

  /// The meaning.
  final ShifaStatusTone tone;

  /// In place of the tone's glyph: a clock for a delay.
  final ShifaGlyphData? glyph;

  /// At most one button, under the words.
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final look = tone.colorsOf(shifa.status);
    final body = shifa.typography.paragraphData.copyWith(
      color: shifa.colors.textDefault,
    );
    final text = this.text;
    return Semantics(
      container: true,
      liveRegion:
          tone == ShifaStatusTone.warning || tone == ShifaStatusTone.danger,
      child: Container(
        padding: EdgeInsetsDirectional.symmetric(
          vertical: spacing.space3,
          horizontal: spacing.space4,
        ),
        decoration: BoxDecoration(
          color: look.bg,
          borderRadius: BorderRadius.circular(shifa.shapes.radiusInput),
          border: Border.all(
            color: look.border,
            width: shifa.shapes.borderDefault,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: spacing.space3,
          children: [
            Padding(
              padding: EdgeInsetsDirectional.only(top: spacing.space05),
              child: ShifaGlyph(
                glyph ?? tone.glyph,
                size: glyphBeside(context, spacing.space5),
                color: look.fg,
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                spacing: spacing.space1,
                children: [
                  Text(
                    title,
                    style: body.copyWith(
                      fontWeight: shifa.typography.labelMd.fontWeight,
                    ),
                  ),
                  if (text != null) Text(text, style: body),
                  ?action,
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The band under the app bar while there is no connection: what is shown
/// and from when. Announced when it appears.
class ShifaOfflineBand extends StatelessWidget {
  /// A band that says [text].
  const new({required this.text, this.glyph = ShifaGlyphs.offline, super.key});

  /// «لا اتصال. ترى ما حُفظ على هاتفك اليوم 09:12.»
  final String text;

  /// The picture before it.
  final ShifaGlyphData glyph;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final look = shifa.status.warning;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        width: double.infinity,
        color: look.bg,
        padding: EdgeInsetsDirectional.symmetric(
          vertical: spacing.space2,
          horizontal: spacing.space4,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: spacing.space2,
          children: [
            Padding(
              padding: EdgeInsetsDirectional.only(
                top: shifa.shapes.borderDefault,
              ),
              child: ShifaGlyph(
                glyph,
                size: glyphBeside(context, spacing.space5),
                color: look.fg,
              ),
            ),
            Expanded(
              child: Text(
                text,
                style: shifa.typography.paragraphData.copyWith(color: look.fg),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Nothing here yet: a picture in a circle, what is missing, what will be
/// here, and the one thing to do about it.
class ShifaEmptyState extends StatelessWidget {
  /// An empty place titled [title].
  const new({
    required this.glyph,
    required this.title,
    required this.text,
    this.action,
    super.key,
  });

  /// The picture.
  final ShifaGlyphData glyph;

  /// «لا مواعيد قادمة».
  final String title;

  /// What will show here.
  final String text;

  /// A button, as wide as the place.
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: spacing.space4,
      children: [
        Center(child: ShifaIconBox.large(glyph, tone: ShifaIconBoxTone.quiet)),
        Semantics(
          header: true,
          child: Text(
            title,
            textAlign: TextAlign.center,
            style: shifa.typography.titleSm.copyWith(
              color: shifa.colors.textDefault,
            ),
          ),
        ),
        Text(
          text,
          textAlign: TextAlign.center,
          style: shifa.typography.paragraphData.copyWith(
            color: shifa.colors.textMuted,
          ),
        ),
        ?action,
      ],
    );
  }
}
