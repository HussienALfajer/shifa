import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/badge.dart';
import 'package:shifa_ui/src/widgets/card.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// How the square behind a row's glyph looks.
enum ShifaIconBoxTone {
  /// The brand's tint: a kind of thing.
  brand,

  /// A warning about it.
  warning,

  /// Something wrong or void.
  danger,

  /// Nothing here, or over.
  quiet,
}

/// A glyph in a tinted square (40) at the head of a row, or in a circle (96)
/// at the head of an empty or whole-screen state. Decorative.
class ShifaIconBox extends StatelessWidget {
  /// A square around [glyph].
  const new(this.glyph, {this.tone = ShifaIconBoxTone.brand, super.key})
    : large = false;

  /// A circle around [glyph], 96 across.
  const new large(this.glyph, {this.tone = ShifaIconBoxTone.brand, super.key})
    : large = true;

  /// What it draws.
  final ShifaGlyphData glyph;

  /// Its fill.
  final ShifaIconBoxTone tone;

  /// The circle of a state, not the square of a row.
  final bool large;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final (bg, fg) = switch (tone) {
      ShifaIconBoxTone.brand => (c.selectionDefault, c.textDefault),
      ShifaIconBoxTone.warning => (
        shifa.status.warning.bg,
        shifa.status.warning.fg,
      ),
      ShifaIconBoxTone.danger => (
        shifa.status.danger.bg,
        shifa.status.danger.fg,
      ),
      ShifaIconBoxTone.quiet => (c.bgSurfaceRaised, c.textMuted),
    };
    final side = large
        ? ShifaTokens.sizeIllustrationLg
        : ShifaTokens.sizeAvatarMd;
    return Container(
      width: side,
      height: side,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(
          large ? shifa.shapes.radiusPill : shifa.shapes.radiusControl,
        ),
      ),
      child: ShifaGlyph(
        glyph,
        size: glyphBeside(context, shifa.spacing.space6),
        color: fg,
      ),
    );
  }
}

/// Rows in one card, a line between each two ([ShifaRow], [ShifaPaperRow]).
class ShifaRowList extends StatelessWidget {
  /// The [rows] from the top.
  const new({required this.rows, super.key});

  /// The rows.
  final List<Widget> rows;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return ShifaCard(
      padding: 0,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(
          shifa.shapes.radiusSurface - shifa.shapes.borderDefault,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (i, row) in rows.indexed) ...[
              if (i > 0)
                SizedBox(
                  height: shifa.shapes.borderDefault,
                  child: ColoredBox(color: shifa.colors.borderDefault),
                ),
              row,
            ],
          ],
        ),
      ),
    );
  }
}

/// A row of the patient app: a tinted glyph, a bold line, a quiet line and a
/// small one, and at the end a value, a mark or a chevron. At large text the
/// end goes under the words.
class ShifaRow extends StatelessWidget {
  /// A row titled [title].
  const new({
    required this.title,
    this.subtitle,
    this.detail,
    this.leading,
    this.end,
    this.chevron = true,
    this.onPressed,
    super.key,
  });

  /// The bold line.
  final String title;

  /// The quiet line.
  final String? subtitle;

  /// The small line.
  final String? detail;

  /// A [ShifaIconBox] or an avatar.
  final Widget? leading;

  /// A value, a mark, a switch's state.
  final Widget? end;

  /// Whether a row that opens something shows a chevron.
  final bool chevron;

  /// Opens it; null makes a plain row.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final onPressed = this.onPressed;
    if (onPressed == null) {
      return MergeSemantics(child: _face(context, null));
    }
    return ShifaPressable(onPressed: onPressed, builder: _face);
  }

  Widget _face(BuildContext context, ShifaPressState? state) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final spacing = shifa.spacing;
    final stack = stacksAt(context);
    final subtitle = this.subtitle;
    final detail = this.detail;
    final end = this.end;
    final ending = end == null
        ? null
        : DefaultTextStyle.merge(style: shifa.quietText, child: end);
    final words = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(title, style: shifa.strongText),
        if (subtitle != null) Text(subtitle, style: shifa.quietText),
        if (detail != null) Text(detail, style: shifa.smallText),
        if (stack && ending != null) ...[
          SizedBox(height: spacing.space2),
          ending,
        ],
      ],
    );
    return AnimatedContainer(
      duration: ShifaMotion.duration(context, shifa.motion.fast),
      curve: shifa.motion.standard,
      constraints: const BoxConstraints(minHeight: ShifaTokens.space16),
      padding: EdgeInsetsDirectional.symmetric(
        vertical: spacing.space3,
        horizontal: spacing.space4,
      ),
      decoration: BoxDecoration(
        color: state?.pressed ?? false
            ? c.selectionSubtle
            : c.selectionSubtle.withValues(alpha: 0),
      ),
      foregroundDecoration: state?.focused ?? false
          ? BoxDecoration(
              border: Border.all(
                color: c.borderFocus,
                width: shifa.shapes.borderFocus,
              ),
            )
          : null,
      child: Row(
        children: [
          if (leading case final leading?) ...[
            leading,
            SizedBox(width: spacing.space3),
          ],
          Expanded(child: words),
          if (!stack && ending != null) ...[
            SizedBox(width: spacing.space3),
            ending,
          ],
          if (onPressed != null && chevron) ...[
            SizedBox(width: spacing.space2),
            ShifaGlyph(
              ShifaGlyphs.chevronForward,
              size: spacing.space5,
              color: c.iconMuted,
            ),
          ],
        ],
      ),
    );
  }
}

/// How a paper stands for the person reading it.
enum ShifaPaperState {
  /// Not opened yet: a dot and a word.
  fresh,

  /// Opened before.
  read,

  /// Void: it still opens, marked.
  cancelled,

  /// Something is asked of the reader: «تنتظر ردك».
  waiting,

  /// It asked, and that is over: «انتهى العرض».
  over,
}

/// A paper of «ملفي»: a prescription, a report, a leave. New ones say so
/// in a word beside the dot, so the state is never colour alone.
class ShifaPaperRow extends StatelessWidget {
  /// The paper called [title].
  const new({
    required this.title,
    required this.doctor,
    required this.clinic,
    required this.glyph,
    required this.onPressed,
    this.state = ShifaPaperState.read,
    this.freshLabel = 'جديد',
    this.cancelledLabel = 'ملغاة',
    this.askLabel = '',
    super.key,
  });

  /// «وصفة طبية».
  final String title;

  /// Who issued it.
  final String doctor;

  /// Where.
  final String clinic;

  /// Its kind.
  final ShifaGlyphData glyph;

  /// New, read or void.
  final ShifaPaperState state;

  /// The word of a new one.
  final String freshLabel;

  /// The word of a void one.
  final String cancelledLabel;

  /// The words of one that waits, or whose question is over.
  final String askLabel;

  /// Opens it.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final end = switch (state) {
      ShifaPaperState.fresh => Row(
        mainAxisSize: MainAxisSize.min,
        spacing: shifa.spacing.space2,
        children: [
          Container(
            width: shifa.spacing.space2,
            height: shifa.spacing.space2,
            decoration: BoxDecoration(
              color: shifa.colors.brandPrimary,
              shape: BoxShape.circle,
            ),
          ),
          Text(
            freshLabel,
            style: shifa.strongText.copyWith(
              fontSize: shifa.typography.paragraphData.fontSize,
            ),
          ),
        ],
      ),
      ShifaPaperState.read => null,
      ShifaPaperState.cancelled => ShifaBadge(
        label: cancelledLabel,
        tone: ShifaStatusTone.danger,
      ),
      ShifaPaperState.waiting => Container(
        padding: EdgeInsetsDirectional.symmetric(
          horizontal: shifa.spacing.space3,
          vertical: shifa.spacing.space1,
        ),
        decoration: BoxDecoration(
          color: shifa.colors.brandPrimary,
          borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
        ),
        child: Text(
          askLabel,
          style: shifa.smallText.copyWith(
            color: shifa.colors.brandOnPrimary,
            fontWeight: shifa.typography.labelMd.fontWeight,
          ),
        ),
      ),
      ShifaPaperState.over => Text(askLabel, style: shifa.smallText),
    };
    return ShifaRow(
      title: title,
      subtitle: doctor,
      detail: clinic,
      leading: ShifaIconBox(glyph),
      end: end,
      chevron: state != ShifaPaperState.cancelled,
      onPressed: onPressed,
    );
  }
}
