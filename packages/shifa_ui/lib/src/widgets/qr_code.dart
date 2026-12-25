import 'package:flutter/widgets.dart';
import 'package:qr/qr.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/theme.dart';

/// A code for another phone's camera: a square of [value], dark on white in
/// both themes with its quiet margin, since scanners expect it so.
class ShifaQrCode extends StatelessWidget {
  /// The code of [value], read out as [label].
  const new({required this.value, required this.label, super.key});

  /// What the code says.
  final String value;

  /// What a screen reader calls it.
  final String label;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return Semantics(
      label: label,
      image: true,
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: ShifaTokens.width60),
          child: AspectRatio(
            aspectRatio: 1,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: ShifaThemeData.light().colors.bgSurface,
                borderRadius: BorderRadius.circular(shifa.shapes.radiusSurface),
                border: Border.all(
                  color: shifa.colors.borderDefault,
                  width: shifa.shapes.borderDefault,
                ),
              ),
              child: CustomPaint(
                painter: _QrPainter(
                  value,
                  ShifaThemeData.light().colors.textDefault,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _QrPainter extends CustomPainter {
  new(this.value, this.color)
    : _image = QrImage(
        // Medium correction: a glare on the screen still reads.
        QrCode(payload: QrPayload.fromString(value)),
      );

  final String value;
  final Color color;
  final QrImage _image;

  /// The quiet margin the standard asks for, in modules.
  static const _margin = 4;

  @override
  void paint(Canvas canvas, Size size) {
    final count = _image.moduleCount;
    final side = size.width / (count + _margin * 2);
    // No soft edge between two dark modules.
    final paint = Paint()
      ..color = color
      ..isAntiAlias = false;
    for (var row = 0; row < count; row++) {
      for (var column = 0; column < count; column++) {
        if (!_image.isDark(row, column)) continue;
        canvas.drawRect(
          Rect.fromLTWH(
            (column + _margin) * side,
            (row + _margin) * side,
            side,
            side,
          ),
          paint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_QrPainter old) =>
      old.value != value || old.color != color;
}
