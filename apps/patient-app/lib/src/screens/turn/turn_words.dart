import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What the app says of a live turn.
extension TurnWords on AppWords {
  /// The words around the figures of [who]'s turn; [number] is null of an
  /// appointment by time before its patient arrives.
  ShifaTurnLabels turnLabels(String who, String name, int? number) =>
      ShifaTurnLabels(
        title: patientAppTurnToday(who: who, name: name),
        mine: number == null
            ? patientAppTurnTime(who: who)
            : patientAppTurnMine(who: who),
        now: patientAppTurnNow,
        ahead: patientAppTurnAhead(who: who),
        expected: patientAppTurnExpected,
        notStarted: patientAppTurnNotStarted,
      );

  /// How [turn] stands, for [who].
  ShifaBadge turnBadge(Turn turn, String who) => switch (turn.state) {
    TurnState.called => _info(patientAppTurnCalled, ShifaGlyphs.bellRing),
    TurnState.inside => _info(patientAppTurnInside, ShifaGlyphs.stethoscope),
    TurnState.done => ShifaBadge(
      label: patientAppStateVisited,
      tone: ShifaStatusTone.neutral,
      glyph: ShifaGlyphs.check,
    ),
    TurnState.passed => _warning(
      patientAppTurnPassed(who: who),
      ShifaGlyphs.warning,
    ),
    TurnState.stopped ||
    TurnState.dayOff => _warning(patientAppTurnStopped, ShifaGlyphs.clock),
    TurnState.cancelled => ShifaBadge(
      label: patientAppAppointmentCancelled,
      tone: ShifaStatusTone.neutral,
      glyph: ShifaGlyphs.close,
    ),
    TurnState.waiting => ShifaBadge(
      label: patientAppArrivedAt,
      tone: ShifaStatusTone.success,
      glyph: ShifaGlyphs.check,
    ),
    TurnState.coming when turn.now == null => ShifaBadge(
      label: patientAppTurnNotStartedYet,
      tone: ShifaStatusTone.neutral,
      glyph: ShifaGlyphs.clock,
    ),
    TurnState.coming => _info(patientAppTurnMoving, ShifaGlyphs.clock),
  };

  /// «كما كان الساعة 09:12», in place of [turnBadge] without a connection.
  ShifaBadge turnAsOf(DateTime readAt) =>
      _warning(patientAppAsOfTime(time: clock(readAt)), ShifaGlyphs.offline);

  /// «العيادة 2», unless it is only the doctor's name.
  String? roomOf(Appointment item, Turn turn) =>
      turn.room == item.doctor.name ? null : turn.room;

  /// «11:46 ثم 11:48».
  String times(List<DateTime> calls) => calls
      .map(clock)
      .reduce((first, next) => patientAppTurnThen(first: first, next: next));

  /// «20 دقيقة», «ساعة».
  String travelTime(int minutes) =>
      minutes == 60 ? patientAppHour : patientAppMinutes(count: minutes);

  static ShifaBadge _info(String label, ShifaGlyphData glyph) =>
      ShifaBadge(label: label, tone: ShifaStatusTone.info, glyph: glyph);

  static ShifaBadge _warning(String label, ShifaGlyphData glyph) =>
      ShifaBadge(label: label, tone: ShifaStatusTone.warning, glyph: glyph);
}
