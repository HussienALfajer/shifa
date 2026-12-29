import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui';

import 'package:shifa_ui/src/widgets/mouth/marks.dart';

/// The still picture of one jaw and what is laid on it (OD-335), read from
/// `assets/mouth/`. `packages/mouth/src/still/` makes the files and has the
/// same rules for the clinic's preview; a change goes into both.
class StillJaw {
  const new _({required this.high, required this._base, required this._teeth});

  /// From the bytes of a file: the length of its table, the table, and the
  /// pictures one after the other.
  factory read(ByteData file) {
    final long = file.getUint32(0);
    final bytes = file.buffer.asUint8List(
      file.offsetInBytes,
      file.lengthInBytes,
    );
    final table = jsonDecode(
      utf8.decode(Uint8List.sublistView(bytes, 4, 4 + long)),
    ) as Map<String, Object?>;
    final pictures = Uint8List.sublistView(bytes, 4 + long);
    return StillJaw._(
      high: _number(table['high']),
      base: _cut(pictures, table['base']),
      teeth: {
        for (final MapEntry(:key, :value)
            in (table['teeth']! as Map<String, Object?>).entries)
          int.parse(key): StillTooth._of(
            value! as Map<String, Object?>,
            pictures,
          ),
      },
    );
  }

  /// The width of the sheet every place is measured on.
  static const double wide = 350;

  /// Points of a picture for one of the sheet.
  static const double fine = 3;

  /// The sheet's height.
  final double high;

  final StillCut _base;
  final Map<int, StillTooth> _teeth;

  /// Where a tooth is.
  StillTooth? operator [](int number) => _teeth[number];

  /// The jaw with what is on [teeth], from the patient's right.
  Future<Image> picture(List<MapEntry<int, ShifaToothMarks>> teeth) async {
    final recorder = PictureRecorder();
    final canvas = Canvas(recorder)..scale(fine);
    final cuts = [(cut: _base, place: null), ..._cutsOf(teeth)];
    final images = await Future.wait([
      for (final (:cut, :place) in cuts)
        (cut.image(), place?.image() ?? Future<Image?>.value()).wait,
    ]);
    final smooth = Paint()..filterQuality = FilterQuality.medium;
    for (final (i, (image, out)) in images.indexed) {
      final (:cut, :place) = cuts[i];
      if (place == null || out == null) {
        _lay(canvas, image, cut.at, smooth);
      } else {
        // What was there goes first, by as much as the new picture brings.
        _lay(canvas, out, place.at, Paint()..blendMode = BlendMode.dstOut);
        canvas.saveLayer(place.at, Paint()..blendMode = BlendMode.plus);
        _lay(canvas, image, cut.at, smooth);
        _lay(canvas, out, place.at, Paint()..blendMode = BlendMode.dstIn);
        canvas.restore();
      }
    }
    final drawn = recorder.endRecording();
    final whole = await drawn.toImage(
      (wide * fine).round(),
      (high * fine).round(),
    );
    drawn.dispose();
    for (final (image, out) in images) {
      image.dispose();
      out?.dispose();
    }
    return whole;
  }

  static void _lay(Canvas canvas, Image image, Rect at, Paint paint) =>
      canvas.drawImageRect(
        image,
        Offset.zero & Size(image.width.toDouble(), image.height.toDouble()),
        at,
        paint,
      );

  /// In the order they are laid; `place`: what a picture stands in place of.
  List<({StillCut cut, StillCut? place})> _cutsOf(
    List<MapEntry<int, ShifaToothMarks>> teeth,
  ) {
    String beside(int i, bool Function(MapEntry<int, ShifaToothMarks>) test) {
      String at(int k) =>
          k >= 0 && k < teeth.length && test(teeth[k]) ? '1' : '0';
      return '${at(i - 1)}${at(i + 1)}';
    }

    bool isOther(MapEntry<int, ShifaToothMarks> one) =>
        _teeth[one.key]?.instead != null;
    final places = <({StillCut cut, StillCut? place})>[];
    final paints = <({StillCut cut, StillCut? place})>[];
    for (final (i, MapEntry(key: number, value: marks)) in teeth.indexed) {
      final own = _teeth[number];
      final usual = _teeth[own?.instead ?? number];
      if (own == null || usual == null) continue;
      final cut = marks.isOpen
          ? usual.parts['gone${beside(i, (one) => one.value.isOpen)}']
          : own.parts['instead${beside(i, isOther)}'];
      final place = usual.parts['place'];
      if (cut != null && place != null) places.add((cut: cut, place: place));
      final parts = marks.isOpen
          ? [if (marks.isBarePost) usual.parts['implant']]
          : [
              if (marks.isCrowned) own.parts['crown'],
              for (final side in marks.filled) own.parts['fill${side.letter}'],
              for (final side in marks.decay) own.parts['decay${side.letter}'],
              if (marks.isOut) own.parts['out'],
            ];
      paints.addAll([
        for (final cut in parts.nonNulls) (cut: cut, place: null),
      ]);
    }
    return [...places, ...paints];
  }
}

/// A picture and its place on the sheet.
class StillCut {
  const new _(this.at, this._bytes);

  /// Its place.
  final Rect at;

  final Uint8List _bytes;

  /// Its points; the caller disposes of it.
  Future<Image> image() async {
    final codec = await instantiateImageCodec(_bytes);
    final frame = await codec.getNextFrame();
    codec.dispose();
    return frame.image;
  }
}

/// A tooth on the sheet of its jaw.
class StillTooth {
  const new _({
    required this.middle,
    required this.gap,
    required this.sides,
    required this.edge,
    required this.cell,
    required this.parts,
    required this.instead,
  });

  factory _of(Map<String, Object?> json, Uint8List pictures) {
    final sides = json['sides']! as Map<String, Object?>;
    return StillTooth._(
      middle: _point(json['middle']),
      gap: _point(json['gap']),
      sides: {
        for (final side in ShifaToothSide.values)
          if (sides[side.letter] case final at?) side: _point(at),
      },
      edge: _line(json['edge']),
      cell: _line(json['cell']),
      parts: {
        for (final MapEntry(:key, :value)
            in (json['parts']! as Map<String, Object?>).entries)
          key: _cut(pictures, value),
      },
      instead: json['instead'] as int?,
    );
  }

  /// The middle of its chewing side.
  final Offset middle;

  /// The middle of its place where no tooth stands.
  final Offset gap;

  /// The middle of four of its sides.
  final Map<ShifaToothSide, Offset> sides;

  /// The line around it.
  final List<Offset> edge;

  /// The line around its place, where it is pressed.
  final List<Offset> cell;

  /// The pictures of it, by name (`packages/mouth/src/still/pack.ts`).
  final Map<String, StillCut> parts;

  /// The tooth of the base picture whose place it takes.
  final int? instead;

  /// What cannot be read off the paint, inside the tooth's own edge.
  List<ToothBadge> badges(ShifaToothMarks marks) {
    final middle = marks.isOpen ? gap : this.middle;
    Offset towards(ShifaToothSide side, double by) =>
        Offset.lerp(middle, sides[side], by)!;
    final onTop = marks.decay.contains(ShifaToothSide.top);
    final side =
        [
          ShifaToothSide.mesial,
          ShifaToothSide.distal,
          ShifaToothSide.cheek,
          ShifaToothSide.tongue,
        ].where(marks.decay.contains).firstOrNull ??
        (marks.decay.contains(ShifaToothSide.neck)
            ? ShifaToothSide.cheek
            : null);
    final told =
        marks.dot ?? (side != null && !onTop ? ShifaToothKind.found : null);
    final shares = marks.isPlanned && (told != null || onTop);
    final isPainted =
        marks.isCrowned || marks.filled.contains(ShifaToothSide.top);
    return [
      if (marks.isMissing)
        (
          kind: ShifaToothKind.gone,
          at: middle,
          size:
              (sides[ShifaToothSide.mesial]! - sides[ShifaToothSide.distal]!)
                  .distance /
              0.62 *
              0.86,
        ),
      if (marks.isPlanned)
        (
          kind: ShifaToothKind.plan,
          at: shares ? towards(ShifaToothSide.tongue, 0.5) : middle,
          size: 13,
        ),
      if (told != null)
        (
          kind: told,
          at: marks.isPlanned || marks.isOut
              ? towards(ShifaToothSide.cheek, 0.55)
              : side != null && marks.dot == null
              ? towards(side, 0.5)
              : middle,
          size: 11,
        ),
      if (marks.isTreated &&
          !marks.isOpen &&
          !isPainted &&
          !marks.isPlanned &&
          told == null &&
          !onTop &&
          !marks.isOut)
        (kind: ShifaToothKind.has, at: middle, size: 11),
    ];
  }
}

double _number(Object? value) => (value! as num).toDouble();

Offset _point(Object? value) => switch (value) {
  [final num x, final num y] => Offset(x.toDouble(), y.toDouble()),
  _ => throw FormatException('a point of a still jaw', value),
};

List<Offset> _line(Object? value) => [
  for (final point in value! as List<Object?>) _point(point),
];

StillCut _cut(Uint8List pictures, Object? value) => switch (value) {
  [
    final num x,
    final num y,
    final num w,
    final num h,
    final int from,
    final int length,
  ] =>
    StillCut._(
      Rect.fromLTWH(x.toDouble(), y.toDouble(), w.toDouble(), h.toDouble()),
      Uint8List.sublistView(pictures, from, from + length),
    ),
  _ => throw FormatException('a picture of a still jaw', value),
};
