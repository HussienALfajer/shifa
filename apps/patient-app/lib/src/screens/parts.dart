import 'package:flutter/widgets.dart';
import 'package:patient_app/src/screens/say.dart';
import 'package:shifa_ui/shifa_ui.dart';

export 'package:patient_app/src/screens/say.dart';

/// Things that belong together under each other, as wide as the screen.
class Stacked extends StatelessWidget {
  /// The [children], 12 apart unless [gap] says otherwise.
  const new({required this.children, this.gap, super.key});

  /// From the top.
  final List<Widget> children;

  /// The space between two.
  final double? gap;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: gap ?? context.shifa.spacing.space3,
    children: children,
  );
}

/// Small buttons beside each other, on more lines when they do not fit.
class ButtonRow extends StatelessWidget {
  /// The [children] from the start.
  const new({required this.children, super.key});

  /// The buttons.
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: context.shifa.spacing.space2,
    runSpacing: context.shifa.spacing.space2,
    // A button takes all the width it is offered; here only its words'.
    children: [for (final child in children) IntrinsicWidth(child: child)],
  );
}

/// The main action of a screen, as wide as it.
class MainButton extends StatelessWidget {
  /// Says [label] and does [onPressed].
  const new(
    this.label,
    this.onPressed, {
    this.glyph,
    this.busy = false,
    super.key,
  }) : variant = ShifaButtonVariant.primary;

  /// A second one, outlined.
  const new second(
    this.label,
    this.onPressed, {
    this.glyph,
    this.busy = false,
    super.key,
  }) : variant = ShifaButtonVariant.secondary;

  /// A light one: the way out.
  const new light(
    this.label,
    this.onPressed, {
    this.glyph,
    this.busy = false,
    super.key,
  }) : variant = ShifaButtonVariant.ghost;

  /// One that ends or erases something.
  const new danger(
    this.label,
    this.onPressed, {
    this.glyph,
    this.busy = false,
    super.key,
  }) : variant = ShifaButtonVariant.danger;

  /// Its verb.
  final String label;

  /// What it does; null disables it.
  final VoidCallback? onPressed;

  /// Its look.
  final ShifaButtonVariant variant;

  /// A picture before the words.
  final ShifaGlyphData? glyph;

  /// Under way.
  final bool busy;

  @override
  Widget build(BuildContext context) => ShifaButton(
    label: label,
    onPressed: onPressed,
    variant: variant,
    loading: busy,
    expand: true,
    icon: switch (glyph) {
      null => null,
      final glyph => ShifaGlyph(glyph),
    },
  );
}

/// A picture, a line and what it means: the middle of a screen that says one
/// thing.
class OneThing extends StatelessWidget {
  /// Says [title] under [glyph].
  const new({
    required this.glyph,
    this.title = '',
    this.lines = const [],
    this.tone = ShifaIconBoxTone.brand,
    super.key,
  });

  /// The picture.
  final ShifaGlyphData glyph;

  /// Its fill.
  final ShifaIconBoxTone tone;

  /// What happened; empty when the bar says it.
  final String title;

  /// What it means.
  final List<String> lines;

  @override
  Widget build(BuildContext context) => Stacked(
    gap: context.shifa.spacing.space4,
    children: [
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: ShifaIconBox.large(glyph, tone: tone),
      ),
      if (title.isNotEmpty) Say.title(title),
      for (final line in lines) Say.quiet(line),
    ],
  );
}
