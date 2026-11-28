// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'recent_patients.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecentPatients _$RecentPatientsFromJson(Map<String, dynamic> json) =>
    RecentPatients(
      items: (json['items'] as List<dynamic>)
          .map((e) => RecentPatient.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$RecentPatientsToJson(RecentPatients instance) =>
    <String, dynamic>{'items': instance.items};
