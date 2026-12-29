import 'package:flutter/widgets.dart';

import 'package:shifa_ui/src/generated/glyphs.g.dart';

/// Draws one glyph on a 24 × 24 grid with 1.5-wide round-capped strokes:
/// [miter] joins by default, [round] joins where the source sets them.
typedef ShifaGlyphPainter = void Function(
  Canvas canvas,
  Paint miter,
  Paint round,
);

/// How a glyph is drawn on a 24 × 24 grid (Solar's, Broken style, OD-65).
@immutable
class ShifaGlyphData {
  /// A glyph drawn by [paint]; [directional] glyphs mirror in right-to-left.
  const new(this.name, this.paint, {this.directional = false});

  /// The glyph's name (for tests and debugging).
  final String name;

  /// Draws it.
  final ShifaGlyphPainter paint;

  /// Whether it points along the reading direction (arrows, chevrons).
  final bool directional;
}

/// The curated glyphs of the base widgets: Solar icons by 480 Design (CC BY
/// 4.0), Broken style, generated into `glyphs.g.dart` by
/// `packages/ui/scripts/icons-sync.ts` (licence: `packages/ui/src/icons/solar/LICENSE.md`).
abstract final class ShifaGlyphs {
  /// A tick.
  static const check = ShifaGlyphData('check', paintCheck);

  /// A cross: close.
  static const close = ShifaGlyphData('close', paintClose);

  /// Points toward the logical end: the next screen (left in Arabic).
  static const chevronForward = ShifaGlyphData(
    'chevronForward',
    paintChevronForward,
    directional: true,
  );

  /// Points toward the logical start: back (right in Arabic).
  static const arrowBack = ShifaGlyphData(
    'arrowBack',
    paintArrowBack,
    directional: true,
  );

  /// A calendar page.
  static const calendar = ShifaGlyphData('calendar', paintCalendar);

  /// A bell: notifications and reminders.
  static const bell = ShifaGlyphData('bell', paintBell);

  /// Three dots: more actions.
  static const more = ShifaGlyphData('more', paintMore);

  /// A ring with a mark: an error.
  static const error = ShifaGlyphData('error', paintError);

  /// A ring with a tick: done.
  static const success = ShifaGlyphData('success', paintSuccess);

  /// A house: «الرئيسية».
  static const home = ShifaGlyphData('home', paintHome);

  /// A magnifier: «بحث».
  static const search = ShifaGlyphData('search', paintSearch);

  /// A written page: a report, «ملفي».
  static const document = ShifaGlyphData('document', paintDocument);

  /// One person: «حسابي».
  static const person = ShifaGlyphData('person', paintPerson);

  /// A tooth: a dental chart (Healthicons, CC0; Solar has none).
  static const tooth = ShifaGlyphData('tooth', paintTooth);

  /// Several people: the family.
  static const people = ShifaGlyphData('people', paintPeople);

  /// A pill: a prescription.
  static const medicines = ShifaGlyphData('medicines', paintMedicines);

  /// A clock face: a time, a wait.
  static const clock = ShifaGlyphData('clock', paintClock);

  /// A ring with an i: information.
  static const info = ShifaGlyphData('info', paintInfo);

  /// A triangle with a mark: a warning.
  static const warning = ShifaGlyphData('warning', paintWarning);

  /// A ring with a cross: cancelled, wrong.
  static const cancelled = ShifaGlyphData('cancelled', paintCancelled);

  /// A cloud with a cross: no connection.
  static const offline = ShifaGlyphData('offline', paintOffline);

  /// A telephone receiver: call.
  static const phone = ShifaGlyphData('phone', paintPhone);

  /// A gear: settings.
  static const settings = ShifaGlyphData('settings', paintSettings);

  /// A calendar page with a plus: book.
  static const calendarAdd = ShifaGlyphData('calendarAdd', paintCalendarAdd);

  /// Buildings: the clinic.
  static const buildings = ShifaGlyphData('buildings', paintBuildings);

  /// Share.
  static const share = ShifaGlyphData('share', paintShare);

  /// A bin: delete.
  static const trash = ShifaGlyphData('trash', paintTrash);

  /// A plus.
  static const add = ShifaGlyphData('add', paintAdd);

  /// A minus.
  static const minus = ShifaGlyphData('minus', paintMinus);

  /// A padlock: a locked file.
  static const lock = ShifaGlyphData('lock', paintLock);

  /// A fingerprint: open with a finger.
  static const fingerprint = ShifaGlyphData('fingerprint', paintFingerprint);

  /// A heart: a favourite doctor.
  static const heart = ShifaGlyphData('heart', paintHeart);

  /// A map pin: a place.
  static const mapPin = ShifaGlyphData('mapPin', paintMapPin);

  /// A QR code.
  static const qr = ShifaGlyphData('qr', paintQr);

  /// A viewfinder: scan a code.
  static const scan = ShifaGlyphData('scan', paintScan);

  /// A phone: a device of the account.
  static const device = ShifaGlyphData('device', paintDevice);

  /// A battery: background limits.
  static const battery = ShifaGlyphData('battery', paintBattery);

  /// A shield with a tick: privacy.
  static const shield = ShifaGlyphData('shield', paintShield);

  /// A road between two points: travel time.
  static const route = ShifaGlyphData('route', paintRoute);

  /// A ringing bell: alert me.
  static const bellRing = ShifaGlyphData('bellRing', paintBellRing);

  /// A square clock: waiting for something.
  static const hourglass = ShifaGlyphData('hourglass', paintHourglass);

  /// A heart with a pulse: how I feel.
  static const smile = ShifaGlyphData('smile', paintSmile);

  /// A picture.
  static const picture = ShifaGlyphData('picture', paintPicture);

  /// An arrow down to a line: download.
  static const download = ShifaGlyphData('download', paintDownload);

  /// A turning arrow: again.
  static const rotate = ShifaGlyphData('rotate', paintRotate);

  /// A banknote: a price.
  static const banknote = ShifaGlyphData('banknote', paintBanknote);

  /// An eye: who sees something.
  static const eye = ShifaGlyphData('eye', paintEye);

  /// A closed eye: hidden.
  static const eyeOff = ShifaGlyphData('eyeOff', paintEyeOff);

  /// A pencil: change it.
  static const pencil = ShifaGlyphData('pencil', paintPencil);

  /// The sun: light and dark.
  static const sun = ShifaGlyphData('sun', paintSun);

  /// An arrow out of a door: sign out. Solar draws it leaving to the left,
  /// which is forward in Arabic, so it is not turned.
  static const signOut = ShifaGlyphData('signOut', paintSignOut);

  /// Lines under each other: a record of what happened.
  static const list = ShifaGlyphData('list', paintList);

  /// A stethoscope: with the doctor.
  static const stethoscope = ShifaGlyphData('stethoscope', paintStethoscope);

  /// A drop: the blood group.
  static const drop = ShifaGlyphData('drop', paintDrop);

  /// Points toward the logical end: sent on, to another doctor.
  static const arrowForward = ShifaGlyphData(
    'arrowForward',
    paintArrowForward,
    directional: true,
  );
}

/// One glyph, sized and coloured by the ambient [IconTheme] unless [size] or
/// [color] say otherwise. Decorative unless [semanticLabel] names it.
class ShifaGlyph extends StatelessWidget {
  /// Draws [data].
  const new(this.data, {this.size, this.color, this.semanticLabel, super.key});

  /// What to draw.
  final ShifaGlyphData data;

  /// The side of the square; the icon theme's size by default.
  final double? size;

  /// The stroke; the icon theme's colour by default.
  final Color? color;

  /// What a screen reader says; none for a decorative glyph.
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final theme = IconTheme.of(context);
    final side = size ?? theme.size ?? 24;
    final mirror =
        data.directional && Directionality.of(context) == TextDirection.rtl;
    Widget glyph = CustomPaint(
      size: Size.square(side),
      painter: _GlyphPainter(data, color ?? theme.color!),
    );
    if (mirror) glyph = Transform.flip(flipX: true, child: glyph);
    final label = semanticLabel;
    if (label == null) return ExcludeSemantics(child: glyph);
    return Semantics(
      label: label,
      image: true,
      excludeSemantics: true,
      child: glyph,
    );
  }
}

class _GlyphPainter extends CustomPainter {
  const new(this.data, this.color);

  final ShifaGlyphData data;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..scale(size.width / 24);
    final miter = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round;
    final round = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    data.paint(canvas, miter, round);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_GlyphPainter old) =>
      old.data != data || old.color != color;
}
