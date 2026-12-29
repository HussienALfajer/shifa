// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_record.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanRecord _$PlanRecordFromJson(Map<String, dynamic> json) => PlanRecord(
  recordIds: (json['recordIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  serviceId: json['serviceId'] as String,
);

Map<String, dynamic> _$PlanRecordToJson(PlanRecord instance) =>
    <String, dynamic>{
      'recordIds': instance.recordIds,
      'serviceId': instance.serviceId,
    };
