import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// Who arrived, or who may have when several of the family have an
/// appointment there today.
typedef ArrivalAnswer = ({List<String> arrived, List<Appointment> choose});

/// The way to the live channel, for five minutes.
typedef TurnChannel = ({String token, String path});

/// The appointments of the account and what can be done with them.
class AppointmentsRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// «الرئيسية», as it is kept on the phone.
  Future<Json> home() async => plainJson(await answerOf(_api.patientHome()));

  /// The appointments, as they are kept on the phone.
  Future<Json> list() async =>
      plainJson(await answerOf(_api.patientAppointments()));

  /// Those of [personId], or the next page from [cursor].
  Future<AppointmentList> page({String? personId, String? cursor}) async =>
      AppointmentList.fromJson(
        plainJson(
          await answerOf(
            _api.patientAppointments(personId: personId, cursor: cursor),
          ),
        ),
      );

  /// One of them.
  Future<Json> one(String id) async =>
      plainJson(await answerOf(_api.patientAppointment(id: id)));

  /// Says that the patient comes to the appointment as they saw it at
  /// [updatedAt]. It was pressed at [pressedAt]: what they wrote to the clinic
  /// since then stays for a person to answer.
  Future<Json> confirm(
    String id, {
    required String commandId,
    required DateTime updatedAt,
    required DateTime pressedAt,
  }) async => plainJson(
    await answerOf(
      _api.patientAppointmentConfirm(
        id: id,
        body: api.ConfirmMyAppointment(
          commandId: commandId,
          expectedUpdatedAt: updatedAt,
          pressedAt: pressedAt.toUtc(),
        ),
      ),
    ),
  );

  /// Calls it off.
  Future<Json> cancel(
    String id, {
    required String commandId,
    required DateTime updatedAt,
  }) async => plainJson(
    await answerOf(
      _api.patientAppointmentCancel(
        id: id,
        body: api.CancelMyAppointmentRequest(
          commandId: commandId,
          expectedUpdatedAt: updatedAt,
        ),
      ),
    ),
  );

  /// Moves it to [startsAt], or asks the clinic to; once for each [moveId].
  Future<Json> move(
    String id, {
    required String moveId,
    required DateTime startsAt,
    required DateTime updatedAt,
  }) async => plainJson(
    await answerOf(
      _api.patientAppointmentMove(
        id: id,
        body: api.MoveMyAppointmentRequest(
          id: moveId,
          startsAt: startsAt,
          expectedUpdatedAt: updatedAt,
        ),
      ),
    ),
  );

  /// Takes back a move the clinic has not answered.
  Future<Json> withdrawMove(String id) async =>
      plainJson(await answerOf(_api.patientMoveWithdraw(id: id)));

  /// The live turn, as it is kept on the phone.
  Future<Json> turn(String id) async =>
      plainJson(await answerOf(_api.patientAppointmentTurn(id: id)));

  /// When to be told: at [near] before me, and how long the way [travel]s.
  Future<Json> alerts(
    String id, {
    required int? near,
    required int? travel,
  }) async => plainJson(
    await answerOf(
      _api.patientTurnAlerts(
        id: id,
        body: api.SaveTurnAlerts(near: near, travelMinutes: travel),
      ),
    ),
  );

  /// «سجّل وصولي» with [code]; [whom] once several could be meant.
  Future<ArrivalAnswer> checkIn(
    String code, {
    required String commandId,
    List<String>? whom,
  }) async {
    final answer = await answerOf(
      _api.patientCheckIn(
        body: api.CheckInRequest(
          commandId: commandId,
          code: code,
          appointmentIds: whom,
        ),
      ),
    );
    return (
      arrived: [for (final one in answer.arrived) one.appointmentId],
      choose: [for (final one in answer.choose) Appointment.of(one)],
    );
  }

  /// The way to the live channel of today's turns.
  Future<TurnChannel> channel() async {
    final channel = await answerOf(_api.patientRealtimeToken());
    return (token: channel.token, path: channel.url);
  }
}
