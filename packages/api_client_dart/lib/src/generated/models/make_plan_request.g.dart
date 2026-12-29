// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'make_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MakePlanRequest _$MakePlanRequestFromJson(Map<String, dynamic> json) =>
    MakePlanRequest(
      branchId: json['branchId'] as String,
      commandId: json['commandId'] as String,
      name: json['name'] as String,
      records: (json['records'] as List<dynamic>)
          .map((e) => PlanRecord.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$MakePlanRequestToJson(MakePlanRequest instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'commandId': instance.commandId,
      'name': instance.name,
      'records': instance.records,
    };
