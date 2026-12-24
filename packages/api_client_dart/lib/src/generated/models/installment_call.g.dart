// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'installment_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InstallmentCall _$InstallmentCallFromJson(Map<String, dynamic> json) =>
    InstallmentCall(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      promisedOn: json['promisedOn'] as String?,
      result: $enumDecode(_$InstallmentCallOutcomeEnumMap, json['result']),
    );

Map<String, dynamic> _$InstallmentCallToJson(InstallmentCall instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'promisedOn': instance.promisedOn,
      'result': instance.result,
    };

const _$InstallmentCallOutcomeEnumMap = {
  InstallmentCallOutcome.promised: 'promised',
  InstallmentCallOutcome.noAnswer: 'no_answer',
  InstallmentCallOutcome.wrongNumber: 'wrong_number',
};
