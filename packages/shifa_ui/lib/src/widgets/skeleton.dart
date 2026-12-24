import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/avatar.dart';
import 'package:shifa_ui/src/widgets/card.dart';

/// The shape of a card that is coming: a circle, two short lines beside it
/// and [lines] below, the last one shorter. It breathes softly and is still
/// under reduced motion; a screen reader hears [label] once.
class ShifaSkeletonCard extends StatefulWidget {
  /// A card of [lines] lines.
  const new({
    this.lines = 3,
    this.avatar = true,
    this.label = 'جارٍ التحميل',
    super.key,
  });

  /// Lines under the head.
  final int lines;

  /// Whether the head, a circle and two lines, shows.
  final bool avatar;

  /// What is coming.
  final String label;

  @override
  State<ShifaSkeletonCard> createState() => _ShifaSkeletonCardState();
}

class _ShifaSkeletonCardState extends State<ShifaSkeletonCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    value: 1,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final step = ShifaMotion.duration(context, context.shifa.motion.slow);
    if (step == Duration.zero) {
      _pulse
        ..stop()
        ..value = 1;
    } else if (!_pulse.isAnimating) {
      _pulse
        ..duration = step * 4
        ..repeat(reverse: true, min: 0.5, max: 1);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final spacing = context.shifa.spacing;
    return Semantics(
      container: true,
      liveRegion: true,
      label: widget.label,
      excludeSemantics: true,
      child: ShifaCard(
        padding: spacing.space4,
        child: FadeTransition(
          opacity: _pulse,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            spacing: spacing.space2,
            children: [
              if (widget.avatar)
                Padding(
                  padding: EdgeInsetsDirectional.only(bottom: spacing.space1),
                  child: Row(
                    spacing: spacing.space3,
                    children: [
                      _Shape(
                        width: ShifaAvatarSize.md.side,
                        height: ShifaAvatarSize.md.side,
                      ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: spacing.space2,
                          children: const [_Line(0.5), _Line(1 / 3)],
                        ),
                      ),
                    ],
                  ),
                ),
              for (var i = 0; i < widget.lines; i++)
                _Line(i == widget.lines - 1 ? 0.6 : 1),
            ],
          ),
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const new(this.part);

  final double part;

  @override
  Widget build(BuildContext context) => FractionallySizedBox(
    widthFactor: part,
    child: const _Shape(height: ShifaTokens.space3),
  );
}

class _Shape extends StatelessWidget {
  const new({required this.height, this.width});

  final double height;
  final double? width;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: shifa.colors.bgSurfaceRaised,
        borderRadius: BorderRadius.circular(shifa.shapes.radiusPill),
      ),
    );
  }
}
