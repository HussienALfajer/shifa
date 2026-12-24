// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'installment_call_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InstallmentCallResult _$InstallmentCallResultFromJson(
  Map<String, dynamic> json,
) => InstallmentCallResult(
  installmentId: json['installmentId'] as String,
  lastCall: InstallmentCall.fromJson(json['lastCall'] as Map<String, dynamic>),
);

Map<String, dynamic> _$InstallmentCallResultToJson(
  InstallmentCallResult instance,
) => <String, dynamic>{
  'installmentId': instance.installmentId,
  'lastCall': instance.lastCall,
};
