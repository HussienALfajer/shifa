// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_agreed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanAgreed _$PlanAgreedFromJson(Map<String, dynamic> json) => PlanAgreed(
  invoices: (json['invoices'] as List<dynamic>)
      .map((e) => Invoice.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PlanAgreedToJson(PlanAgreed instance) =>
    <String, dynamic>{'invoices': instance.invoices};
