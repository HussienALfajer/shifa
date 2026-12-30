// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendPlanRequest _$SendPlanRequestFromJson(Map<String, dynamic> json) =>
    SendPlanRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      offerNumber: json['offerNumber'] as String,
    );

Map<String, dynamic> _$SendPlanRequestToJson(SendPlanRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'offerNumber': instance.offerNumber,
    };
