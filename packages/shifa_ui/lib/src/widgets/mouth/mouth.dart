import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/mouth/marks.dart';
import 'package:shifa_ui/src/widgets/mouth/still_jaw.dart';
import 'package:shifa_ui/src/widgets/mouth/tooth_mark.dart';

/// The mouth as a still picture of the solid one, on a light sheet in both
/// themes, with the marks of its legend. The patient's right is at the left,
/// as their dentist faces them.
///
/// A screen reader passes over the picture: whoever shows it also lists the
/// teeth in words.
class ShifaMouth extends StatelessWidget {
  /// The mouth of [teeth].
  const new({
    required this.teeth,
    required this.right,
    required this.left,
    required this.legend,
    required this.onTooth,
    this.chosen,
    super.key,
  });

  /// Every tooth that stands by its FDI number, from the patient's right to
  /// left, the upper ones first.
  final Map<int, ShifaToothMarks> teeth;

  /// The patient's right, in words.
  final String right;

  /// The patient's left.
  final String left;

  /// What each mark on it says.
  final Map<ShifaToothKind, String> legend;

  /// The tooth with a ring around it.
  final int? chosen;

  /// A tooth was pressed.
  final ValueChanged<int> onTooth;

  /// A wider picture would only be coarser.
  static const double _widest = 420;

  @override
  Widget build(BuildContext context) {
    final around = context.shifa;
    return ShifaTheme(
      data: ShifaThemeData.light(),
      child: Builder(
        builder: (context) {
          final shifa = context.shifa;
          final c = shifa.colors;
          final spacing = shifa.spacing;
          return Container(
            padding: EdgeInsets.symmetric(vertical: spacing.space3),
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: const Alignment(0, -0.3),
                radius: 1,
                colors: [c.mouthSheetLight, c.mouthSheet, c.mouthSheetEdge],
                stops: const [0, 0.55, 1],
              ),
              borderRadius: BorderRadius.circular(shifa.shapes.radiusSurface),
              border: Border.all(
                color: around.colors.borderDefault,
                width: shifa.shapes.borderDefault,
              ),
            ),
            child: DefaultTextStyle.merge(
              style: shifa.typography.paragraphData.copyWith(
                color: c.textDefault,
              ),
              child: Column(
                children: [
                  ExcludeSemantics(child: _picture(spacing.space3)),
                  SizedBox(height: spacing.space2),
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: spacing.space3),
                    child: Wrap(
                      alignment: WrapAlignment.center,
                      spacing: spacing.space4,
                      runSpacing: spacing.space1,
                      children: [
                        for (final MapEntry(key: kind, value: text)
                            in legend.entries)
                          ShifaToothLine(kind: kind, text: text),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _picture(double inset) {
    final layout = _layoutOf(teeth.keys);
    return Column(
      children: [
        Padding(
          padding: EdgeInsets.symmetric(horizontal: inset),
          child: Row(
            textDirection: TextDirection.ltr,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            spacing: inset,
            children: [
              Flexible(child: Text(right)),
              Flexible(child: Text(left)),
            ],
          ),
        ),
        for (final isUpper in [true, false])
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: _widest),
            child: _Jaw(
              file: '$layout-${isUpper ? 'upper' : 'lower'}',
              high: isUpper ? 226 : 246,
              teeth: [
                for (final tooth in teeth.entries)
                  if (_isUpper(tooth.key) == isUpper) tooth,
              ],
              chosen: chosen,
              onTooth: onTooth,
            ),
          ),
      ],
    );
  }

  /// The mouth its teeth belong to: the last molars tell it.
  static String _layoutOf(Iterable<int> teeth) {
    final last = [
      for (final n in teeth)
        if (n < 50) n % 10,
    ].fold(0, math.max);
    return last == 8
        ? 'permanent'
        : last > 5
        ? 'mixed'
        : 'primary';
  }

  static bool _isUpper(int n) => const {1, 2, 5, 6}.contains(n ~/ 10);
}

class _Jaw extends StatefulWidget {
  const new({
    required this.file,
    required this.high,
    required this.teeth,
    required this.chosen,
    required this.onTooth,
  });

  final String file;
  final double high;
  final List<MapEntry<int, ShifaToothMarks>> teeth;
  final int? chosen;
  final ValueChanged<int> onTooth;

  @override
  State<_Jaw> createState() => _JawState();
}

class _JawState extends State<_Jaw> {
  StillJaw? _still;
  ui.Image? _drawn;

  /// The last one that was begun; an older one is thrown away.
  int _turn = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_draw());
  }

  @override
  void didUpdateWidget(_Jaw old) {
    super.didUpdateWidget(old);
    final isSame =
        old.file == widget.file &&
        listEquals(
          [for (final t in old.teeth) (t.key, t.value)],
          [for (final t in widget.teeth) (t.key, t.value)],
        );
    if (!isSame) unawaited(_draw());
  }

  Future<void> _draw() async {
    final turn = ++_turn;
    final key = 'packages/shifa_ui/assets/mouth/${widget.file}.bin';
    // Not kept by the bundle: a megabyte that is read once.
    final still = StillJaw.read(await rootBundle.load(key));
    final drawn = await still.picture(widget.teeth);
    if (!mounted || turn != _turn) return drawn.dispose();
    setState(() {
      _drawn?.dispose();
      _drawn = drawn;
      _still = still;
    });
  }

  @override
  void dispose() {
    _drawn?.dispose();
    super.dispose();
  }

  void _press(Offset at) {
    final still = _still;
    if (still == null) return;
    for (final MapEntry(key: number) in widget.teeth) {
      final cell = still[number]?.cell;
      if (cell == null) continue;
      if ((Path()..addPolygon(cell, true)).contains(at)) {
        return widget.onTooth(number);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final still = _still;
    return AspectRatio(
      aspectRatio: StillJaw.wide / widget.high,
      child: FittedBox(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapUp: (details) => _press(details.localPosition),
          child: SizedBox(
            width: StillJaw.wide,
            height: widget.high,
            child: still == null
                ? null
                : Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Positioned.fill(
                        child: RawImage(image: _drawn, fit: BoxFit.fill),
                      ),
                      if (still[widget.chosen ?? 0] case final tooth?)
                        Positioned.fill(
                          child: CustomPaint(
                            painter: _RingPainter(
                              tooth.edge,
                              shifa.colors.brandPrimary,
                              shifa.shapes.borderFocus * 1.25,
                            ),
                          ),
                        ),
                      for (final MapEntry(key: number, value: marks)
                          in widget.teeth)
                        for (final badge
                            in still[number]?.badges(marks) ??
                                const <ToothBadge>[])
                          Positioned.fromRect(
                            rect: Rect.fromCircle(
                              center: badge.at,
                              radius: badge.size / 2,
                            ),
                            child: ToothMark(
                              kind: badge.kind,
                              size: badge.size,
                              onTooth: true,
                            ),
                          ),
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const new(this.edge, this.color, this.width);

  final List<Offset> edge;
  final Color color;
  final double width;

  @override
  void paint(Canvas canvas, Size size) => canvas.drawPath(
    Path()..addPolygon(edge, true),
    Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeJoin = StrokeJoin.round
      ..strokeWidth = width,
  );

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.edge != edge || old.color != color || old.width != width;
}
