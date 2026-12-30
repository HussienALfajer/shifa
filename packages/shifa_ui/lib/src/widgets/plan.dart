import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/card.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';
import 'package:shifa_ui/src/widgets/pressable.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// What a line under a treatment says.
enum ShifaTreatmentTone {
  /// Good: «قبلته», «أُنجز».
  good,

  /// What changed since: «جديد», «كان …، صار …».
  changed,

  /// The rest: «يقترحه الطبيب», «لم تقبله».
  quiet,
}

/// A line under a treatment: words, with a check when it is made.
@immutable
class ShifaTreatmentNote {
  /// Says [text].
  const new(
    this.text, {
    this.tone = ShifaTreatmentTone.quiet,
    this.checked = false,
  });

  /// «قبلته».
  final String text;

  /// Its colour; the words say the same.
  final ShifaTreatmentTone tone;

  /// Whether a check stands before it.
  final bool checked;
}

/// A treatment of a plan (B-02 drawings, `app-offered`): plain words first,
/// then the tooth and the clinic's name for it, the price, and what became
/// of it. Heard as one sentence; what answers it stands below.
class ShifaTreatment extends StatelessWidget {
  /// The treatment [title] at [price].
  const new({
    required this.title,
    required this.detail,
    required this.price,
    this.priceNote,
    this.notes = const [],
    this.answers = const [],
    this.answersLabel,
    this.change,
    super.key,
  });

  /// «سحب عصب».
  final String title;

  /// «السن 46 · معالجة لبّية لرحى».
  final String detail;

  /// «60 دولار».
  final String price;

  /// «قبل الحسم 120 دولار».
  final String? priceNote;

  /// From the top.
  final List<ShifaTreatmentNote> notes;

  /// The [ShifaAnswerButton]s, beside each other when they fit.
  final List<Widget> answers;

  /// What a screen reader hears before them: «ردك على سحب عصب».
  final String? answersLabel;

  /// Opens a sent answer again.
  final ShifaTreatmentChange? change;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final stack = stacksAt(context);
    final change = this.change;
    final cost = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(price, style: shifa.strongText),
        if (priceNote case final note?) Text(note, style: shifa.smallText),
      ],
    );
    final words = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(title, style: shifa.strongText),
        Text(detail, style: shifa.smallText),
        for (final note in notes) _Note(note),
      ],
    );
    return ShifaCard(
      padding: spacing.space4,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: spacing.space3,
        children: [
          MergeSemantics(
            child: stack
                ? Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: spacing.space2,
                    children: [words, cost],
                  )
                : Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: spacing.space3,
                    children: [
                      Expanded(child: words),
                      ConstrainedBox(
                        constraints: BoxConstraints(
                          maxWidth: MediaQuery.sizeOf(context).width / 3,
                        ),
                        child: cost,
                      ),
                    ],
                  ),
          ),
          if (answers.isNotEmpty)
            Semantics(
              container: true,
              explicitChildNodes: true,
              label: answersLabel,
              child: stack
                  ? Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: spacing.space2,
                      children: answers,
                    )
                  : Row(
                      spacing: spacing.space2,
                      children: [
                        for (final answer in answers) Expanded(child: answer),
                      ],
                    ),
            ),
          if (change != null) _Change(change),
        ],
      ),
    );
  }
}

/// The way to answer again.
@immutable
class ShifaTreatmentChange {
  /// Says [label]; a screen reader hears [spoken], which names the treatment.
  const new({
    required this.label,
    required this.spoken,
    required this.onPressed,
  });

  /// «غيّر ردي».
  final String label;

  /// «غيّر ردك على سحب عصب».
  final String spoken;

  /// Opens it.
  final VoidCallback onPressed;
}

class _Note extends StatelessWidget {
  const new(this.note);

  final ShifaTreatmentNote note;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final color = switch (note.tone) {
      ShifaTreatmentTone.good => shifa.status.success.fg,
      ShifaTreatmentTone.changed => shifa.status.info.fg,
      ShifaTreatmentTone.quiet => shifa.colors.textMuted,
    };
    final words = Text(
      note.text,
      style: shifa.smallText.copyWith(
        color: color,
        fontWeight: note.tone == ShifaTreatmentTone.changed
            ? shifa.typography.titleSm.fontWeight
            : null,
      ),
    );
    if (!note.checked) return words;
    return Row(
      spacing: shifa.spacing.space1,
      children: [
        ShifaGlyph(
          ShifaGlyphs.check,
          size: glyphBeside(context, shifa.spacing.space4),
          color: color,
        ),
        Flexible(child: words),
      ],
    );
  }
}

class _Change extends StatelessWidget {
  const new(this.change);

  final ShifaTreatmentChange change;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          height: shifa.shapes.borderDefault,
          child: ColoredBox(color: c.borderDefault),
        ),
        ShifaPressable(
          onPressed: change.onPressed,
          semanticLabel: change.spoken,
          builder: (context, state) => _Pill(
            state: state,
            bg: state.pressed
                ? c.selectionSubtle
                : c.selectionSubtle.withValues(alpha: 0),
            border: c.borderDefault.withValues(alpha: 0),
            child: ExcludeSemantics(
              child: Text(
                change.label,
                textAlign: TextAlign.center,
                style: shifa.typography.labelMd.copyWith(color: c.brandPrimary),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// One answer to a treatment: pressed it is filled and marked, pressed again
/// it is taken back. Yes and no look different, each with its own glyph.
class ShifaAnswerButton extends StatelessWidget {
  /// Says [label].
  const new({
    required this.label,
    required this.selected,
    required this.onPressed,
    this.refuses = false,
    super.key,
  });

  /// «أقبل», «لا أريده».
  final String label;

  /// Whether it is the answer now.
  final bool selected;

  /// Whether it says no.
  final bool refuses;

  /// Gives it, or takes it back.
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    return ShifaPressable(
      onPressed: onPressed,
      selected: selected,
      builder: (context, state) {
        final (bg, fg, border) = switch ((selected, refuses)) {
          (true, false) => (
            state.pressed ? c.buttonPrimaryBgPressed : c.buttonPrimaryBg,
            c.buttonPrimaryFg,
            c.buttonPrimaryBg,
          ),
          (true, true) => (c.bgSurfaceRaised, c.textDefault, c.textDefault),
          (false, _) => (
            state.pressed ? c.selectionSubtle : c.cardBg,
            c.textDefault,
            c.borderStrong,
          ),
        };
        return _Pill(
          state: state,
          bg: bg,
          border: border,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: shifa.spacing.space1,
            children: [
              if (selected)
                ShifaGlyph(
                  refuses ? ShifaGlyphs.close : ShifaGlyphs.check,
                  size: glyphBeside(context, shifa.spacing.space5),
                  color: fg,
                ),
              Flexible(
                child: Text(
                  label,
                  textAlign: TextAlign.center,
                  style: shifa.typography.labelMd.copyWith(color: fg),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _Pill extends StatelessWidget {
  const new({
    required this.state,
    required this.bg,
    required this.border,
    required this.child,
  });

  final ShifaPressState state;
  final Color bg;
  final Color border;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final shapes = shifa.shapes;
    final spacing = shifa.spacing;
    return AnimatedContainer(
      duration: ShifaMotion.duration(context, shifa.motion.fast),
      curve: shifa.motion.standard,
      constraints: BoxConstraints(minHeight: spacing.touchTarget),
      alignment: Alignment.center,
      padding: EdgeInsetsDirectional.symmetric(
        horizontal: spacing.space3,
        vertical: spacing.space2,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(shapes.radiusControl),
        border: state.focused
            ? Border.all(
                color: shifa.colors.borderFocus,
                width: shapes.borderFocus,
              )
            : Border.all(color: border, width: shapes.borderDefault),
      ),
      child: child,
    );
  }
}
