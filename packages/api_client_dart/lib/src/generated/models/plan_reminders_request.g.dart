// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_reminders_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanRemindersRequest _$PlanRemindersRequestFromJson(
  Map<String, dynamic> json,
) => PlanRemindersRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  onValue: json['on'] as bool,
);

Map<String, dynamic> _$PlanRemindersRequestToJson(
  PlanRemindersRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'on': instance.onValue,
};
