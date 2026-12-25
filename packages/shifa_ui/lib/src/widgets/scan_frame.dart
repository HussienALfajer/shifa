import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// Where to hold a code while the camera looks: the picture of [child] on a
/// dark ground, with a square outline in its middle.
class ShifaScanFrame extends StatelessWidget {
  /// A frame over [child].
  const new({required this.child, super.key});

  /// The camera's picture.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return ColoredBox(
      color: ShifaThemeData.light().colors.textDefault,
      child: Stack(
        fit: StackFit.expand,
        children: [
          child,
          Center(
            child: Padding(
              padding: EdgeInsets.all(shifa.spacing.space8),
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  maxWidth: ShifaTokens.width60,
                ),
                child: AspectRatio(
                  aspectRatio: 1,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(
                        shifa.shapes.radiusOverlay,
                      ),
                      border: Border.all(
                        color: ShifaThemeData.light().colors.bgSurface,
                        width: shifa.spacing.space1,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
