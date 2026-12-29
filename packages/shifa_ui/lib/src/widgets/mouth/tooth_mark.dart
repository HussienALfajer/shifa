import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/mouth/marks.dart';

/// Words after the mark they belong to: a line of the legend or of a list.
class ShifaToothLine extends StatelessWidget {
  /// The [text] of [kind].
  const new({required this.kind, required this.text, super.key});

  /// Its mark.
  final ShifaToothKind kind;

  /// Its words.
  final String text;

  @override
  Widget build(BuildContext context) {
    final style = DefaultTextStyle.of(context).style;
    final size = MediaQuery.textScalerOf(context).scale(style.fontSize!);
    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          height: size * (style.height ?? 1),
          child: Center(
            child: ToothMark(kind: kind, size: size * 0.7),
          ),
        ),
        SizedBox(width: size * 0.45),
        Flexible(child: Text(text)),
      ],
    );
  }
}

/// The mark of a kind; words always stand beside it or in the lists.
class ToothMark extends StatelessWidget {
  /// The mark of [kind], [size] across.
  const new({
    required this.kind,
    required this.size,
    this.onTooth = false,
    super.key,
  });

  /// What it says.
  final ShifaToothKind kind;

  /// How wide it is.
  final double size;

  /// On the picture: with a light line between it and the tooth.
  final bool onTooth;

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size.square(size),
    painter: _MarkPainter(this, context.shifa),
  );
}

class _MarkPainter extends CustomPainter {
  const new(this.mark, this.shifa);

  final ToothMark mark;
  final ShifaThemeData shifa;

  @override
  void paint(Canvas canvas, Size size) {
    final c = shifa.colors;
    final all = Offset.zero & size;
    final middle = all.center;
    final radius = size.width / 2;
    final line = shifa.shapes.borderDefault * 1.5;
    Paint stroke(Color color, double width) => Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = width;
    if (mark.onTooth && mark.kind != ShifaToothKind.gone) {
      canvas.drawCircle(
        middle,
        radius + line,
        Paint()..color = c.mouthSheetLight,
      );
    }
    switch (mark.kind) {
      case ShifaToothKind.found:
        canvas.drawCircle(middle, radius, Paint()..color = c.toothFinding);
      case ShifaToothKind.has:
        canvas.drawCircle(middle, radius, Paint()..color = c.toothExisting);
      case ShifaToothKind.watch:
        final width = size.width * 0.3;
        canvas.drawCircle(
          middle,
          radius - width / 2,
          stroke(c.textDefault, width),
        );
      case ShifaToothKind.plan:
        canvas
          ..save()
          ..clipPath(Path()..addOval(all));
        final step = size.width * 0.38;
        for (var at = -size.width; at < size.width * 2; at += step) {
          canvas.drawLine(
            Offset(at, 0),
            Offset(at + size.width, size.height),
            stroke(c.toothPlanned, step * 0.42),
          );
        }
        canvas
          ..restore()
          ..drawCircle(middle, radius - line / 2, stroke(c.toothPlanned, line));
      case ShifaToothKind.out:
        final arm = radius * 0.72;
        final paint = stroke(c.toothPlanned, size.width * 0.2)
          ..strokeCap = StrokeCap.round;
        for (final way in [1, -1]) {
          final to = Offset(arm, arm * way);
          canvas.drawLine(middle - to, middle + to, paint);
        }
      case ShifaToothKind.gone:
        final box = RRect.fromRectAndRadius(
          all.deflate(line / 2),
          Radius.circular(size.width * 0.38),
        );
        if (mark.onTooth) {
          canvas.drawRRect(
            box,
            Paint()..color = c.mouthSheetLight.withValues(alpha: 0.35),
          );
        }
        final path = Path()..addRRect(box);
        for (final around in path.computeMetrics()) {
          final dashes = math.max(6, (around.length / (line * 4.4)).round());
          final step = around.length / dashes;
          for (var i = 0; i < dashes; i++) {
            canvas.drawPath(
              around.extractPath(i * step, (i + 0.6) * step),
              stroke(c.textDefault, line),
            );
          }
        }
    }
  }

  @override
  bool shouldRepaint(_MarkPainter old) =>
      old.mark.kind != mark.kind ||
      old.mark.size != mark.size ||
      old.mark.onTooth != mark.onTooth ||
      old.shifa != shifa;
}
