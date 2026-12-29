// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_paper.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanPaper _$PlanPaperFromJson(Map<String, dynamic> json) => PlanPaper(
  items: (json['items'] as List<dynamic>)
      .map((e) => PaperTreatment.fromJson(e as Map<String, dynamic>))
      .toList(),
  phases: (json['phases'] as List<dynamic>)
      .map((e) => PlanPhase.fromJson(e as Map<String, dynamic>))
      .toList(),
  totals: (json['totals'] as List<dynamic>)
      .map((e) => PaperTotal.fromJson(e as Map<String, dynamic>))
      .toList(),
  validUntil: json['validUntil'] as String,
);

Map<String, dynamic> _$PlanPaperToJson(PlanPaper instance) => <String, dynamic>{
  'items': instance.items,
  'phases': instance.phases,
  'totals': instance.totals,
  'validUntil': instance.validUntil,
};
