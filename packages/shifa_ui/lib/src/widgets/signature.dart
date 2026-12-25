import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:shifa_ui/src/generated/tokens.g.dart';
import 'package:shifa_ui/src/theme/metrics.dart';
import 'package:shifa_ui/src/theme/theme.dart';
import 'package:shifa_ui/src/widgets/glyph.dart';

/// The two signature animations of the patient app (criterion 33): my turn
/// has come, and my appointment is booked. Each plays once and rests on the
/// approved still picture, which is all that shows under reduced motion.
/// Drawn here and not in Rive, so they add nothing to the app's size and
/// follow the theme.

/// How long a signature animation plays: six slow steps, once.
Duration _length(BuildContext context) =>
    ShifaMotion.duration(context, context.shifa.motion.slow) * 6;

mixin _PlaysOnce<T extends StatefulWidget> on State<T>, TickerProvider {
  late final AnimationController _play = AnimationController(vsync: this);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final length = _length(context);
    if (length == Duration.zero) {
      _play.value = 1;
    } else if (!_started) {
      _play.duration = length;
      _play.forward();
    }
    _started = true;
  }

  @override
  void dispose() {
    _play.dispose();
    super.dispose();
  }

  /// 0 to 1 between [from] and [to] of the whole.
  double _part(double from, double to) => Interval(
    from,
    to,
    curve: context.shifa.motion.enter,
  ).transform(_play.value);
}

/// My number in its gold ring: the ring draws itself, the number arrives,
/// and two soft circles leave it, as a call does. The ring is 220 and the
/// number keeps its size at any text size.
class ShifaCallRing extends StatefulWidget {
  /// The ring around [number].
  const new({required this.number, this.size = diameter, super.key});

  /// The ring's diameter, as drawn.
  static const double diameter = 220;

  /// The diameter here: smaller where large words need the room.
  final double size;

  /// My number.
  final int number;

  @override
  State<ShifaCallRing> createState() => _ShifaCallRingState();
}

class _ShifaCallRingState extends State<ShifaCallRing>
    with SingleTickerProviderStateMixin, _PlaysOnce {
  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return AnimatedBuilder(
      animation: _play,
      builder: (context, number) => CustomPaint(
        painter: _RingPainter(
          color: shifa.colors.brandAccent,
          width: ShifaTokens.space2,
          drawn: _part(0, 0.45),
          halos: [_part(0.4, 0.8), _part(0.6, 1)],
        ),
        child: SizedBox.square(
          dimension: widget.size,
          child: Opacity(
            opacity: _part(0.1, 0.4),
            child: Transform.scale(
              scale: 0.8 + 0.2 * _part(0.1, 0.5),
              child: number,
            ),
          ),
        ),
      ),
      child: Padding(
        padding: EdgeInsets.all(shifa.spacing.space5),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            '${widget.number}',
            textScaler: TextScaler.noScaling,
            style: shifa.typography.callNumber.copyWith(
              color: shifa.colors.brandOnPrimary,
            ),
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const new({
    required this.color,
    required this.width,
    required this.drawn,
    required this.halos,
  });

  final Color color;
  final double width;
  final double drawn;
  final List<double> halos;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    final radius = size.shortestSide / 2 - width / 2;
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    for (final halo in halos) {
      if (halo <= 0 || halo >= 1) continue;
      canvas.drawCircle(
        centre,
        radius * (1 + halo / 2),
        stroke
          ..strokeWidth = width / 2
          ..color = color.withValues(alpha: (1 - halo) / 2),
      );
    }
    canvas.drawArc(
      Rect.fromCircle(center: centre, radius: radius),
      -math.pi / 2,
      2 * math.pi * drawn,
      false,
      stroke
        ..strokeWidth = width
        ..color = color,
    );
  }

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.color != color ||
      old.width != width ||
      old.drawn != drawn ||
      old.halos.join() != halos.join();
}

/// The mark of a booked appointment: a round tint opens, the tick is drawn,
/// and the four jasmine petals of the logo open and go. Decorative: the
/// words beside it say what happened.
class ShifaBookedMark extends StatefulWidget {
  /// The mark, 96 across.
  const new({super.key});

  @override
  State<ShifaBookedMark> createState() => _ShifaBookedMarkState();
}

class _ShifaBookedMarkState extends State<ShifaBookedMark>
    with SingleTickerProviderStateMixin, _PlaysOnce {
  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    return ExcludeSemantics(
      child: AnimatedBuilder(
        animation: _play,
        builder: (context, tick) => CustomPaint(
          painter: _BloomPainter(
            circle: shifa.colors.selectionDefault,
            petal: shifa.colors.brandAccent,
            opened: _part(0, 0.35),
            bloom: _part(0.3, 1),
          ),
          child: SizedBox.square(
            dimension: ShifaTokens.sizeIllustrationLg,
            child: ClipRect(clipper: _Reveal(_part(0.3, 0.6)), child: tick),
          ),
        ),
        child: Center(
          child: ShifaGlyph(
            ShifaGlyphs.check,
            size: shifa.spacing.space6,
            color: shifa.colors.textDefault,
          ),
        ),
      ),
    );
  }
}

/// Uncovers the tick the way a hand draws it, from its short arm.
class _Reveal extends CustomClipper<Rect> {
  const new(this.shown);

  final double shown;

  @override
  Rect getClip(Size size) =>
      Rect.fromLTWH(0, 0, size.width * shown, size.height);

  @override
  bool shouldReclip(_Reveal old) => old.shown != shown;
}

class _BloomPainter extends CustomPainter {
  const new({
    required this.circle,
    required this.petal,
    required this.opened,
    required this.bloom,
  });

  final Color circle;
  final Color petal;
  final double opened;
  final double bloom;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    final radius = size.shortestSide / 2;
    if (bloom > 0 && bloom < 1) {
      final paint = Paint()..color = petal.withValues(alpha: 1 - bloom);
      for (var i = 0; i < 4; i++) {
        canvas
          ..save()
          ..translate(centre.dx, centre.dy)
          ..rotate(math.pi / 4 + i * math.pi / 2)
          ..drawOval(
            Rect.fromCenter(
              center: Offset(0, -radius * (0.7 + 0.6 * bloom)),
              width: radius * 0.3,
              height: radius * 0.55,
            ),
            paint,
          )
          ..restore();
      }
    }
    canvas.drawCircle(
      centre,
      radius * (0.6 + 0.4 * opened),
      Paint()..color = circle.withValues(alpha: circle.a * opened),
    );
  }

  @override
  bool shouldRepaint(_BloomPainter old) =>
      old.circle != circle ||
      old.petal != petal ||
      old.opened != opened ||
      old.bloom != bloom;
}
