// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_account.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanAccount _$PlanAccountFromJson(Map<String, dynamic> json) => PlanAccount(
  invoices: (json['invoices'] as List<dynamic>)
      .map((e) => PlanInvoice.fromJson(e as Map<String, dynamic>))
      .toList(),
  parts: (json['parts'] as List<dynamic>)
      .map((e) => PlanAccountPart.fromJson(e as Map<String, dynamic>))
      .toList(),
  patientCredit: Money.fromJson(json['patientCredit'] as Map<String, dynamic>),
  planId: json['planId'] as String,
);

Map<String, dynamic> _$PlanAccountToJson(PlanAccount instance) =>
    <String, dynamic>{
      'invoices': instance.invoices,
      'parts': instance.parts,
      'patientCredit': instance.patientCredit,
      'planId': instance.planId,
    };
