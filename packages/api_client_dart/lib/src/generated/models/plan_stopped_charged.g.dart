// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_stopped_charged.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanStoppedCharged _$PlanStoppedChargedFromJson(Map<String, dynamic> json) =>
    PlanStoppedCharged(
      desk: json['desk'] == null
          ? null
          : DeskPlan.fromJson(json['desk'] as Map<String, dynamic>),
      plan: json['plan'] == null
          ? null
          : DentalPlan.fromJson(json['plan'] as Map<String, dynamic>),
      receipts: (json['receipts'] as List<dynamic>)
          .map((e) => Receipt.fromJson(e as Map<String, dynamic>))
          .toList(),
      reductions: (json['reductions'] as List<dynamic>)
          .map((e) => InvoiceReduction.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PlanStoppedChargedToJson(PlanStoppedCharged instance) =>
    <String, dynamic>{
      'desk': instance.desk,
      'plan': instance.plan,
      'receipts': instance.receipts,
      'reductions': instance.reductions,
    };
