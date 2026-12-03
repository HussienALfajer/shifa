// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_change_data_sealed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Map<String, dynamic> _$OfflineChangeDataSealedToJson(
  OfflineChangeDataSealed instance,
) => <String, dynamic>{};

OfflineChangeDataSealedOfflineDoctorDay
_$OfflineChangeDataSealedOfflineDoctorDayFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedOfflineDoctorDay(
      card: json['card'] == null
          ? null
          : QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      counters: (json['counters'] as List<dynamic>)
          .map((e) => OfflineCounter.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OfflineChangeDataSealedOfflineDoctorDayToJson(
  OfflineChangeDataSealedOfflineDoctorDay instance,
) => <String, dynamic>{'card': ?instance.card, 'counters': instance.counters};

OfflineChangeDataSealedOfflineAppointment
_$OfflineChangeDataSealedOfflineAppointmentFromJson(
  Map<String, dynamic> json,
) => OfflineChangeDataSealedOfflineAppointment(
  endsAt: DateTime.parse(json['endsAt'] as String),
  id: json['id'] as String,
  memberId: json['memberId'] as String,
  patientId: json['patientId'] as String,
  queueId: json['queueId'] as String?,
  roomId: json['roomId'] as String?,
  source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
  startsAt: DateTime.parse(json['startsAt'] as String),
  status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
  ticketNumber: (json['ticketNumber'] as num?)?.toInt(),
  typeId: json['typeId'] as String,
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$OfflineChangeDataSealedOfflineAppointmentToJson(
  OfflineChangeDataSealedOfflineAppointment instance,
) => <String, dynamic>{
  'endsAt': instance.endsAt.toIso8601String(),
  'id': instance.id,
  'memberId': instance.memberId,
  'patientId': instance.patientId,
  'queueId': ?instance.queueId,
  'roomId': ?instance.roomId,
  'source': instance.source,
  'startsAt': instance.startsAt.toIso8601String(),
  'status': instance.status,
  'ticketNumber': ?instance.ticketNumber,
  'typeId': instance.typeId,
  'updatedAt': instance.updatedAt.toIso8601String(),
};

const _$AppointmentSourceEnumMap = {
  AppointmentSource.phone: 'phone',
  AppointmentSource.inPerson: 'in_person',
  AppointmentSource.walkIn: 'walk_in',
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

OfflineChangeDataSealedOfflinePatient
_$OfflineChangeDataSealedOfflinePatientFromJson(Map<String, dynamic> json) =>
    OfflineChangeDataSealedOfflinePatient(
      ageYears: (json['ageYears'] as num).toInt(),
      contactPhone: json['contactPhone'] as String,
      displayName: json['displayName'] as String,
      fileNumber: (json['fileNumber'] as num).toInt(),
      id: json['id'] as String,
      noShowCount: (json['noShowCount'] as num).toInt(),
      sex: $enumDecode(_$SexEnumMap, json['sex']),
    );

Map<String, dynamic> _$OfflineChangeDataSealedOfflinePatientToJson(
  OfflineChangeDataSealedOfflinePatient instance,
) => <String, dynamic>{
  'ageYears': instance.ageYears,
  'contactPhone': instance.contactPhone,
  'displayName': instance.displayName,
  'fileNumber': instance.fileNumber,
  'id': instance.id,
  'noShowCount': instance.noShowCount,
  'sex': instance.sex,
};

const _$SexEnumMap = {Sex.male: 'male', Sex.female: 'female'};
