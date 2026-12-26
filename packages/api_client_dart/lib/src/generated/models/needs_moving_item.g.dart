// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'needs_moving_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NeedsMovingItem _$NeedsMovingItemFromJson(
  Map<String, dynamic> json,
) => NeedsMovingItem(
  approval: json['approval'] == null
      ? null
      : WaitingApproval.fromJson(json['approval'] as Map<String, dynamic>),
  branchId: json['branchId'] as String,
  cause: $enumDecode(_$NeedsMovingCauseEnumMap, json['cause']),
  causeAt: DateTime.parse(json['causeAt'] as String),
  causeDetail: json['causeDetail'] as String?,
  confirmedVia: $enumDecodeNullable(
    _$ConfirmedViaEnumMap,
    json['confirmedVia'],
  ),
  doctor: AppointmentDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  end: DateTime.parse(json['end'] as String),
  id: json['id'] as String,
  nearest: json['nearest'] == null
      ? null
      : NearestFree.fromJson(json['nearest'] as Map<String, dynamic>),
  overbooked: json['overbooked'] as bool,
  past: json['past'] as bool,
  patient: NeedsMovingPatient.fromJson(json['patient'] as Map<String, dynamic>),
  queue: json['queue'] == null
      ? null
      : AppointmentQueue.fromJson(json['queue'] as Map<String, dynamic>),
  reply: $enumDecodeNullable(_$AppointmentReplyEnumMap, json['reply']),
  room: json['room'] == null
      ? null
      : AppointmentRoom.fromJson(json['room'] as Map<String, dynamic>),
  source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
  start: DateTime.parse(json['start'] as String),
  status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
  type: AppointmentTypeRef.fromJson(json['type'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$NeedsMovingItemToJson(NeedsMovingItem instance) =>
    <String, dynamic>{
      'approval': instance.approval,
      'branchId': instance.branchId,
      'cause': instance.cause,
      'causeAt': instance.causeAt.toIso8601String(),
      'causeDetail': instance.causeDetail,
      'confirmedVia': instance.confirmedVia,
      'doctor': instance.doctor,
      'end': instance.end.toIso8601String(),
      'id': instance.id,
      'nearest': instance.nearest,
      'overbooked': instance.overbooked,
      'past': instance.past,
      'patient': instance.patient,
      'queue': instance.queue,
      'reply': instance.reply,
      'room': instance.room,
      'source': instance.source,
      'start': instance.start.toIso8601String(),
      'status': instance.status,
      'type': instance.type,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$NeedsMovingCauseEnumMap = {
  NeedsMovingCause.doctorLeftBranch: 'doctor_left_branch',
  NeedsMovingCause.branchClosure: 'branch_closure',
  NeedsMovingCause.doctorLeave: 'doctor_leave',
  NeedsMovingCause.roomArchived: 'room_archived',
  NeedsMovingCause.typeLimits: 'type_limits',
  NeedsMovingCause.hoursChanged: 'hours_changed',
};

const _$ConfirmedViaEnumMap = {
  ConfirmedVia.phone: 'phone',
  ConfirmedVia.whatsapp: 'whatsapp',
  ConfirmedVia.inPerson: 'in_person',
  ConfirmedVia.patient: 'patient',
};

const _$AppointmentReplyEnumMap = {
  AppointmentReply.cancelRequested: 'cancel_requested',
  AppointmentReply.unclear: 'unclear',
};

const _$AppointmentSourceEnumMap = {
  AppointmentSource.phone: 'phone',
  AppointmentSource.inPerson: 'in_person',
  AppointmentSource.walkIn: 'walk_in',
  AppointmentSource.web: 'web',
  AppointmentSource.app: 'app',
};

const _$AppointmentStatusEnumMap = {
  AppointmentStatus.booked: 'booked',
  AppointmentStatus.confirmed: 'confirmed',
  AppointmentStatus.waiting: 'waiting',
  AppointmentStatus.inRoom: 'in_room',
  AppointmentStatus.done: 'done',
  AppointmentStatus.noShow: 'no_show',
  AppointmentStatus.cancelled: 'cancelled',
};
