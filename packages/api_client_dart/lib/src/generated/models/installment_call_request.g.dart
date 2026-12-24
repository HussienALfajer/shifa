// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'installment_call_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InstallmentCallRequest _$InstallmentCallRequestFromJson(
  Map<String, dynamic> json,
) => InstallmentCallRequest(
  commandId: json['commandId'] as String,
  result: $enumDecode(_$InstallmentCallOutcomeEnumMap, json['result']),
  promisedOn: json['promisedOn'] as String?,
);

Map<String, dynamic> _$InstallmentCallRequestToJson(
  InstallmentCallRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'promisedOn': ?instance.promisedOn,
  'result': instance.result,
};

const _$InstallmentCallOutcomeEnumMap = {
  InstallmentCallOutcome.promised: 'promised',
  InstallmentCallOutcome.noAnswer: 'no_answer',
  InstallmentCallOutcome.wrongNumber: 'wrong_number',
};
