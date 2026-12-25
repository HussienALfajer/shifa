import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// How a [ShifaPanel] is filled.
enum ShifaPanelTone {
  /// The brand's tint: what is being booked.
  tint,

  /// The brand itself: a call that must be seen.
  solid,
}

/// A filled block without a shadow: the time being booked, and the call on
/// the home screen. Text and glyphs inside take the colour that reads on it.
class ShifaPanel extends StatelessWidget {
  /// A block holding [child].
  const new({
    required this.child,
    this.tone = ShifaPanelTone.tint,
    super.key,
  });

  /// The content.
  final Widget child;

  /// The fill.
  final ShifaPanelTone tone;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final c = shifa.colors;
    final (bg, fg) = switch (tone) {
      ShifaPanelTone.tint => (c.selectionDefault, c.textDefault),
      ShifaPanelTone.solid => (c.brandPrimary, c.brandOnPrimary),
    };
    return Container(
      width: double.infinity,
      padding: EdgeInsetsDirectional.all(shifa.spacing.space4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusSurface),
      ),
      child: IconTheme.merge(
        data: IconThemeData(color: fg),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: fg),
          child: child,
        ),
      ),
    );
  }
}
