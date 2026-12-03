// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_doctor_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineDoctorDay _$OfflineDoctorDayFromJson(Map<String, dynamic> json) =>
    OfflineDoctorDay(
      card: json['card'] == null
          ? null
          : QueueCard.fromJson(json['card'] as Map<String, dynamic>),
      counters: (json['counters'] as List<dynamic>)
          .map((e) => OfflineCounter.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OfflineDoctorDayToJson(OfflineDoctorDay instance) =>
    <String, dynamic>{'card': instance.card, 'counters': instance.counters};
