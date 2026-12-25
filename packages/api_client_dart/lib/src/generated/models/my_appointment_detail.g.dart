// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_appointment_detail.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyAppointmentDetail _$MyAppointmentDetailFromJson(Map<String, dynamic> json) =>
    MyAppointmentDetail(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$MyAppointmentActEnumMap, e))
          .toList(),
      branch: BookingBranch.fromJson(json['branch'] as Map<String, dynamic>),
      bring: json['bring'] as String?,
      changeUntil: json['changeUntil'] == null
          ? null
          : DateTime.parse(json['changeUntil'] as String),
      clinic: BookingClinic.fromJson(json['clinic'] as Map<String, dynamic>),
      decideBy: json['decideBy'] == null
          ? null
          : DateTime.parse(json['decideBy'] as String),
      doctor: MyDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
      endedBy: $enumDecodeNullable(_$EndedByEnumMap, json['endedBy']),
      fee: Fee.fromJson(json['fee'] as Map<String, dynamic>),
      id: json['id'] as String,
      move: json['move'] == null
          ? null
          : MyMove.fromJson(json['move'] as Map<String, dynamic>),
      movesLeft: (json['movesLeft'] as num).toInt(),
      nearest: (json['nearest'] as List<dynamic>)
          .map((e) => NextFree.fromJson(e as Map<String, dynamic>))
          .toList(),
      person: MyPerson.fromJson(json['person'] as Map<String, dynamic>),
      queue: json['queue'] == null
          ? null
          : BookingQueue.fromJson(json['queue'] as Map<String, dynamic>),
      reason: $enumDecodeNullable(_$DeclineReasonEnumMap, json['reason']),
      startsAt: DateTime.parse(json['startsAt'] as String),
      state: $enumDecode(_$MyAppointmentStateEnumMap, json['state']),
      type: BookingType.fromJson(json['type'] as Map<String, dynamic>),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$MyAppointmentDetailToJson(
  MyAppointmentDetail instance,
) => <String, dynamic>{
  'allowed': instance.allowed,
  'branch': instance.branch,
  'bring': instance.bring,
  'changeUntil': instance.changeUntil?.toIso8601String(),
  'clinic': instance.clinic,
  'decideBy': instance.decideBy?.toIso8601String(),
  'doctor': instance.doctor,
  'endedBy': instance.endedBy,
  'fee': instance.fee,
  'id': instance.id,
  'move': instance.move,
  'movesLeft': instance.movesLeft,
  'nearest': instance.nearest,
  'person': instance.person,
  'queue': instance.queue,
  'reason': instance.reason,
  'startsAt': instance.startsAt.toIso8601String(),
  'state': instance.state,
  'type': instance.type,
  'updatedAt': instance.updatedAt.toIso8601String(),
};

const _$MyAppointmentActEnumMap = {
  MyAppointmentAct.move: 'move',
  MyAppointmentAct.cancel: 'cancel',
  MyAppointmentAct.rebook: 'rebook',
  MyAppointmentAct.call: 'call',
};

const _$EndedByEnumMap = {
  EndedBy.patient: 'patient',
  EndedBy.clinic: 'clinic',
  EndedBy.system: 'system',
};

const _$DeclineReasonEnumMap = {
  DeclineReason.doctorUnavailable: 'doctor_unavailable',
  DeclineReason.otherDoctor: 'other_doctor',
  DeclineReason.callUs: 'call_us',
  DeclineReason.dayFull: 'day_full',
};

const _$MyAppointmentStateEnumMap = {
  MyAppointmentState.confirmed: 'confirmed',
  MyAppointmentState.waitingApproval: 'waiting_approval',
  MyAppointmentState.declined: 'declined',
  MyAppointmentState.unanswered: 'unanswered',
  MyAppointmentState.cancelled: 'cancelled',
  MyAppointmentState.movedByClinic: 'moved_by_clinic',
  MyAppointmentState.past: 'past',
};
