// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopPlanRequest _$StopPlanRequestFromJson(Map<String, dynamic> json) =>
    StopPlanRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      reason: json['reason'] as String,
      items: (json['items'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$StopPlanRequestToJson(StopPlanRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'items': ?instance.items,
      'reason': instance.reason,
    };
