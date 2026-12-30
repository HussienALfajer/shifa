// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'withdraw_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WithdrawPlanRequest _$WithdrawPlanRequestFromJson(Map<String, dynamic> json) =>
    WithdrawPlanRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$WithdrawPlanRequestToJson(
  WithdrawPlanRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
};
