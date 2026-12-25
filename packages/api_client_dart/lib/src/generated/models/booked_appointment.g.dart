// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booked_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookedAppointment _$BookedAppointmentFromJson(Map<String, dynamic> json) =>
    BookedAppointment(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$MyAppointmentActEnumMap, e))
          .toList(),
      appLink: json['appLink'] as String?,
      branch: BookingBranch.fromJson(json['branch'] as Map<String, dynamic>),
      bring: json['bring'] as String?,
      changeUntil: json['changeUntil'] == null
          ? null
          : DateTime.parse(json['changeUntil'] as String),
      clinic: BookingClinic.fromJson(json['clinic'] as Map<String, dynamic>),
      confirmed: json['confirmed'] == null
          ? null
          : MyConfirmation.fromJson(json['confirmed'] as Map<String, dynamic>),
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
      movedByClinic: json['movedByClinic'] == null
          ? null
          : MovedByClinic.fromJson(
              json['movedByClinic'] as Map<String, dynamic>,
            ),
      movesLeft: (json['movesLeft'] as num).toInt(),
      optIn: json['optIn'] == null
          ? null
          : OptInInvite.fromJson(json['optIn'] as Map<String, dynamic>),
      papers: (json['papers'] as num).toInt(),
      person: MyPerson.fromJson(json['person'] as Map<String, dynamic>),
      queue: json['queue'] == null
          ? null
          : BookingQueue.fromJson(json['queue'] as Map<String, dynamic>),
      reason: $enumDecodeNullable(_$DeclineReasonEnumMap, json['reason']),
      startsAt: DateTime.parse(json['startsAt'] as String),
      state: $enumDecode(_$MyAppointmentStateEnumMap, json['state']),
      type: BookingType.fromJson(json['type'] as Map<String, dynamic>),
      unavailable: json['unavailable'] as bool,
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$BookedAppointmentToJson(BookedAppointment instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'appLink': instance.appLink,
      'branch': instance.branch,
      'bring': instance.bring,
      'changeUntil': instance.changeUntil?.toIso8601String(),
      'clinic': instance.clinic,
      'confirmed': instance.confirmed,
      'decideBy': instance.decideBy?.toIso8601String(),
      'doctor': instance.doctor,
      'endedBy': instance.endedBy,
      'fee': instance.fee,
      'id': instance.id,
      'move': instance.move,
      'movedByClinic': instance.movedByClinic,
      'movesLeft': instance.movesLeft,
      'optIn': instance.optIn,
      'papers': instance.papers,
      'person': instance.person,
      'queue': instance.queue,
      'reason': instance.reason,
      'startsAt': instance.startsAt.toIso8601String(),
      'state': instance.state,
      'type': instance.type,
      'unavailable': instance.unavailable,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$MyAppointmentActEnumMap = {
  MyAppointmentAct.move: 'move',
  MyAppointmentAct.cancel: 'cancel',
  MyAppointmentAct.rebook: 'rebook',
  MyAppointmentAct.call: 'call',
  MyAppointmentAct.confirm: 'confirm',
  MyAppointmentAct.checkIn: 'check_in',
  MyAppointmentAct.directions: 'directions',
  MyAppointmentAct.follow: 'follow',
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
