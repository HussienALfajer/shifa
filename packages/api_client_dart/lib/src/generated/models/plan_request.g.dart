// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanRequest _$PlanRequestFromJson(Map<String, dynamic> json) => PlanRequest(
  downPayment: json['downPayment'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  installments: (json['installments'] as List<dynamic>)
      .map((e) => PlanInstallmentInput.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PlanRequestToJson(PlanRequest instance) =>
    <String, dynamic>{
      'downPayment': instance.downPayment,
      'expectVersion': instance.expectVersion,
      'installments': instance.installments,
    };
