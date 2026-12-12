// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'lab_cost_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LabCostRequest _$LabCostRequestFromJson(Map<String, dynamic> json) =>
    LabCostRequest(
      amount: json['amount'] as AmountMinor?,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$LabCostRequestToJson(LabCostRequest instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'expectVersion': instance.expectVersion,
    };
