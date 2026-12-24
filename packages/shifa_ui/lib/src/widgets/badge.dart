import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/status_colors.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// What a status mark or a notice says.
enum ShifaStatusTone {
  /// Done, agreed: «أكّدت الحضور».
  success,

  /// Look at this: «بانتظار موافقة العيادة».
  warning,

  /// Wrong or void: «ملغاة».
  danger,

  /// Worth knowing: «الدور يتحرك».
  info,

  /// Over, no longer true: «ألغيته أنت».
  neutral;

  /// The locked colours of this tone in [status].
  ShifaTone colorsOf(ShifaStatusColors status) => switch (this) {
    success => status.success,
    warning => status.warning,
    danger => status.danger,
    info => status.info,
    neutral => status.neutral,
  };

  /// The glyph that says the same without colour.
  ShifaGlyphData get glyph => switch (this) {
    success => ShifaGlyphs.success,
    warning => ShifaGlyphs.warning,
    danger => ShifaGlyphs.cancelled,
    info => ShifaGlyphs.info,
    neutral => ShifaGlyphs.close,
  };
}

/// A status mark: a small pill with its tone's glyph and one or two words
/// (the web Badge). Never pressed; the status is never colour alone.
class ShifaBadge extends StatelessWidget {
  /// A pill that says [label].
  const new({required this.label, required this.tone, this.glyph, super.key});

  /// One or two words.
  final String label;

  /// The meaning.
  final ShifaStatusTone tone;

  /// Another glyph than the tone's, where that one would say something else:
  /// a clock on «لم يبدأ الدوام».
  final ShifaGlyphData? glyph;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final look = tone.colorsOf(shifa.status);
    return Container(
      constraints: BoxConstraints(minHeight: spacing.space6),
      padding: EdgeInsetsDirectional.symmetric(
        horizontal: spacing.space2,
        vertical: spacing.space05 / 2,
      ),
      decoration: BoxDecoration(
        color: look.bg,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
        border: Border.all(
          color: look.border,
          width: shifa.shapes.borderDefault,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ShifaGlyph(
            glyph ?? tone.glyph,
            size: glyphBeside(context, spacing.space3),
            color: look.fg,
          ),
          SizedBox(width: spacing.space1),
          Flexible(
            child: Text(
              label,
              style: shifa.typography.labelSm.copyWith(
                color: look.fg,
                fontSize: shifa.typography.paragraphCaption.fontSize,
                height: shifa.typography.callTitle.height,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
