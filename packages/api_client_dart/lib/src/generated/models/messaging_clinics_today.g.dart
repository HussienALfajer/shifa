// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_clinics_today.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingClinicsToday _$MessagingClinicsTodayFromJson(
  Map<String, dynamic> json,
) => MessagingClinicsToday(
  failedToday: (json['failedToday'] as num).toInt(),
  linked: (json['linked'] as num).toInt(),
  sentToday: (json['sentToday'] as num).toInt(),
);

Map<String, dynamic> _$MessagingClinicsTodayToJson(
  MessagingClinicsToday instance,
) => <String, dynamic>{
  'failedToday': instance.failedToday,
  'linked': instance.linked,
  'sentToday': instance.sentToday,
};
