// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_doctor_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineDoctorDay _$OfflineDoctorDayFromJson(Map<String, dynamic> json) =>
    OfflineDoctorDay(
      cards: (json['cards'] as List<dynamic>)
          .map((e) => QueueCard.fromJson(e as Map<String, dynamic>))
          .toList(),
      counters: (json['counters'] as List<dynamic>)
          .map((e) => OfflineCounter.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OfflineDoctorDayToJson(OfflineDoctorDay instance) =>
    <String, dynamic>{'cards': instance.cards, 'counters': instance.counters};
