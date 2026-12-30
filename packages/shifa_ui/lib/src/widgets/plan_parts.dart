import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/text_roles.dart';

/// A dashed line around the solutions for one place: together they are one
/// question.
class ShifaDashedFrame extends StatelessWidget {
  /// Around [children], from the top.
  const new({required this.children, super.key});

  /// A line of words, the solutions, and what refuses them all.
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return CustomPaint(
      painter: _Dashes(
        color: shifa.colors.borderStrong,
        width: shifa.shapes.borderDefault,
        radius: shifa.shapes.radiusSurface,
        dash: shifa.spacing.space1,
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.all(shifa.spacing.space3),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: shifa.spacing.space3,
          children: children,
        ),
      ),
    );
  }
}

class _Dashes extends CustomPainter {
  const new({
    required this.color,
    required this.width,
    required this.radius,
    required this.dash,
  });

  final Color color;
  final double width;
  final double radius;
  final double dash;

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(
      (Offset.zero & size).deflate(width / 2),
      Radius.circular(radius),
    );
    final brush = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = width;
    for (final around in (Path()..addRRect(box)).computeMetrics()) {
      final count = math.max(1, (around.length / (dash * 2)).round());
      final step = around.length / count;
      for (var i = 0; i < count; i++) {
        canvas.drawPath(around.extractPath(i * step, (i + 0.55) * step), brush);
      }
    }
  }

  @override
  bool shouldRepaint(_Dashes old) =>
      old.color != color ||
      old.width != width ||
      old.radius != radius ||
      old.dash != dash;
}

/// A sum of a plan, one line for each currency: two are never added.
class ShifaPlanSum extends StatelessWidget {
  /// The [amounts] called [label].
  const new({required this.label, required this.amounts, this.note, super.key});

  /// «مجموع الخطة».
  final String label;

  /// «618 دولار», «1,600 ل.ت».
  final List<String> amounts;

  /// What is counted in it.
  final String? note;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final name = Text(
      label,
      style: shifa.typography.paragraphData.copyWith(
        color: shifa.colors.textDefault,
      ),
    );
    final sums = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final amount in amounts) Text(amount, style: shifa.strongText),
      ],
    );
    return MergeSemantics(
      child: Container(
        padding: EdgeInsetsDirectional.symmetric(
          vertical: spacing.space3,
          horizontal: spacing.space4,
        ),
        decoration: BoxDecoration(
          color: shifa.colors.bgSurfaceRaised,
          borderRadius: BorderRadius.circular(shifa.shapes.radiusSurface),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: spacing.space2,
          children: [
            if (stacksAt(context)) ...[
              name,
              sums,
            ] else
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: spacing.space3,
                children: [
                  Expanded(child: name),
                  sums,
                ],
              ),
            if (note case final note?) Text(note, style: shifa.smallText),
          ],
        ),
      ),
    );
  }
}

/// A group of the last page: what is accepted with its price, or what is
/// not, each treatment on a line.
class ShifaPlanLines extends StatelessWidget {
  /// The [lines] of treatments.
  const new({required this.lines, super.key});

  /// «سحب عصب», «السن 46», «60 دولار».
  final List<({String title, String place, String? price})> lines;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final spacing = shifa.spacing;
    final stack = stacksAt(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: spacing.space2,
      children: [
        for (final (:title, :place, :price) in lines)
          MergeSemantics(
            child: Flex(
              direction: stack ? Axis.vertical : Axis.horizontal,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Flexible(
                  fit: stack ? FlexFit.loose : FlexFit.tight,
                  flex: stack ? 0 : 1,
                  child: Text.rich(
                    TextSpan(
                      text: title,
                      children: [
                        if (place.isNotEmpty)
                          TextSpan(text: '  $place', style: shifa.smallText),
                      ],
                    ),
                    style: shifa.typography.paragraphMd.copyWith(
                      color: shifa.colors.textDefault,
                    ),
                  ),
                ),
                if (price != null) ...[
                  if (!stack) SizedBox(width: spacing.space3),
                  Text(price, style: shifa.strongText),
                ],
              ],
            ),
          ),
      ],
    );
  }
}
