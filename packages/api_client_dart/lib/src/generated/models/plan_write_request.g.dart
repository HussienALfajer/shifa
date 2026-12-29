// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_write_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanWriteRequest _$PlanWriteRequestFromJson(Map<String, dynamic> json) =>
    PlanWriteRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$PlanWriteRequestToJson(PlanWriteRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
