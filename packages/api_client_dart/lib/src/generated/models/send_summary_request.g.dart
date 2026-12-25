// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_summary_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendSummaryRequest _$SendSummaryRequestFromJson(Map<String, dynamic> json) =>
    SendSummaryRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      followUp: json['followUp'] as String,
      found: json['found'] as String,
      todo: json['todo'] as String,
    );

Map<String, dynamic> _$SendSummaryRequestToJson(SendSummaryRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'followUp': instance.followUp,
      'found': instance.found,
      'todo': instance.todo,
    };
