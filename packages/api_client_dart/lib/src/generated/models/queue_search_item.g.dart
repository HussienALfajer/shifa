// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_search_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueSearchItem _$QueueSearchItemFromJson(
  Map<String, dynamic> json,
) => QueueSearchItem(
  actions: QueueSearchActions.fromJson(json['actions'] as Map<String, dynamic>),
  ahead: (json['ahead'] as num?)?.toInt(),
  appointmentId: json['appointmentId'] as String,
  approval: json['approval'] == null
      ? null
      : WaitingApproval.fromJson(json['approval'] as Map<String, dynamic>),
  arrivedAt: json['arrivedAt'] == null
      ? null
      : DateTime.parse(json['arrivedAt'] as String),
  arrivedBy: $enumDecodeNullable(_$ArrivedByEnumMap, json['arrivedBy']),
  calledAt: json['calledAt'] == null
      ? null
      : DateTime.parse(json['calledAt'] as String),
  confirmedVia: $enumDecodeNullable(
    _$ConfirmedViaEnumMap,
    json['confirmedVia'],
  ),
  doctor: QueueDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  emergencyReason: $enumDecodeNullable(
    _$EmergencyReasonEnumMap,
    json['emergencyReason'],
  ),
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  inRoomSince: json['inRoomSince'] == null
      ? null
      : DateTime.parse(json['inRoomSince'] as String),
  marks: (json['marks'] as List<dynamic>)
      .map((e) => $enumDecode(_$QueueMarkEnumMap, e))
      .toList(),
  noShowAt: json['noShowAt'] == null
      ? null
      : DateTime.parse(json['noShowAt'] as String),
  noShowBy: $enumDecodeNullable(_$NoShowByEnumMap, json['noShowBy']),
  patient: QueueEntryPatient.fromJson(json['patient'] as Map<String, dynamic>),
  phoneMasked: json['phoneMasked'] as String?,
  recallCount: (json['recallCount'] as num).toInt(),
  reply: $enumDecodeNullable(_$AppointmentReplyEnumMap, json['reply']),
  slotStart: json['slotStart'] == null
      ? null
      : DateTime.parse(json['slotStart'] as String),
  source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
  status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
  ticketNumber: (json['ticketNumber'] as num?)?.toInt(),
  type: QueueEntryType.fromJson(json['type'] as Map<String, dynamic>),
  invoice: json['invoice'] == null
      ? null
      : QueueEntryInvoice.fromJson(json['invoice'] as Map<String, dynamic>),
  invoices: (json['invoices'] as List<dynamic>?)
      ?.map((e) => QueueEntryInvoice.fromJson(e as Map<String, dynamic>))
      .toList(),
  similar: json['similar'] as bool?,
  visit: json['visit'] == null
      ? null
      : QueueEntryVisit.fromJson(json['visit'] as Map<String, dynamic>),
);

Map<String, dynamic> _$QueueSearchItemToJson(QueueSearchItem instance) =>
    <String, dynamic>{
      'actions': instance.actions,
      'ahead': instance.ahead,
      'appointmentId': instance.appointmentId,
      'approval': instance.approval,
      'arrivedAt': instance.arrivedAt?.toIso8601String(),
      'arrivedBy': instance.arrivedBy,
      'calledAt': instance.calledAt?.toIso8601String(),
      'confirmedVia': instance.confirmedVia,
      'doctor': instance.doctor,
      'emergencyReason': instance.emergencyReason,
      'expectedAt': instance.expectedAt?.toIso8601String(),
      'inRoomSince': instance.inRoomSince?.toIso8601String(),
      'invoice': ?instance.invoice,
      'invoices': ?instance.invoices,
      'marks': instance.marks,
      'noShowAt': instance.noShowAt?.toIso8601String(),
      'noShowBy': instance.noShowBy,
      'patient': instance.patient,
      'phoneMasked': instance.phoneMasked,
      'recallCount': instance.recallCount,
      'reply': instance.reply,
      'similar': ?instance.similar,
      'slotStart': instance.slotStart?.toIso8601String(),
      'source': instance.source,
      'status': instance.status,
      'ticketNumber': instance.ticketNumber,
      'type': instance.type,
      'visit': ?instance.visit,
    };

const _$ArrivedByEnumMap = {
  ArrivedBy.staff: 'staff',
  ArrivedBy.patient: 'patient',
};

const _$ConfirmedViaEnumMap = {
  ConfirmedVia.phone: 'phone',
  ConfirmedVia.whatsapp: 'whatsapp',
  ConfirmedVia.inPerson: 'in_person',
  ConfirmedVia.patient: 'patient',
};

const _$EmergencyReasonEnumMap = {
  EmergencyReason.pain: 'pain',
  EmergencyReason.trauma: 'trauma',
  EmergencyReason.bleeding: 'bleeding',
  EmergencyReason.other: 'other',
};

const _$QueueMarkEnumMap = {
  QueueMark.emergency: 'emergency',
  QueueMark.walkIn: 'walk_in',
  QueueMark.lateArrival: 'late_arrival',
  QueueMark.overCapacity: 'over_capacity',
  QueueMark.passedNumber: 'passed_number',
  QueueMark.manualOrder: 'manual_order',
};

const _$NoShowByEnumMap = {
  NoShowBy.manual: 'manual',
  NoShowBy.system: 'system',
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
