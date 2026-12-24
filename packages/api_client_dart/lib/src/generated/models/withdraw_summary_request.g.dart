// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'withdraw_summary_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WithdrawSummaryRequest _$WithdrawSummaryRequestFromJson(
  Map<String, dynamic> json,
) => WithdrawSummaryRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
);

Map<String, dynamic> _$WithdrawSummaryRequestToJson(
  WithdrawSummaryRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
};
