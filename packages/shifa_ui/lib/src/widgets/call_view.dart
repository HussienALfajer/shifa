import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/signature.dart';

/// The screen while I am called: my number in its ring and where to go, on
/// the brand's green. It fills what it is given, scrolls when the text is
/// large, and a screen reader announces it at once.
class ShifaCallView extends StatelessWidget {
  /// Calls [number] with [title].
  const new({
    required this.number,
    required this.title,
    required this.who,
    this.detail,
    super.key,
  });

  /// My number; null of a call without one.
  final int? number;

  /// What to do: «تفضّل إلى العيادة 2».
  final String title;

  /// Whose turn and which doctor.
  final String who;

  /// The floor and when I was called.
  final String? detail;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final on = shifa.colors.brandOnPrimary;
    final body = shifa.typography.paragraphMd.copyWith(color: on);
    final detail = this.detail;
    return ColoredBox(
      color: shifa.colors.brandPrimary,
      child: LayoutBuilder(
        builder: (context, box) => SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: box.hasBoundedHeight ? box.maxHeight : 0,
              minWidth: box.maxWidth,
            ),
            child: Padding(
              padding: EdgeInsetsDirectional.symmetric(
                vertical: spacing.space6,
                horizontal: spacing.space5,
              ),
              child: MergeSemantics(
                child: Semantics(
                  container: true,
                  liveRegion: true,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    spacing: spacing.space5,
                    children: [
                      Text(who, textAlign: TextAlign.center, style: body),
                      if (number case final number?)
                        ShifaCallRing(number: number),
                      Text(
                        title,
                        textAlign: TextAlign.center,
                        style: shifa.typography.callTitle.copyWith(color: on),
                      ),
                      if (detail != null)
                        Text(detail, textAlign: TextAlign.center, style: body),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
