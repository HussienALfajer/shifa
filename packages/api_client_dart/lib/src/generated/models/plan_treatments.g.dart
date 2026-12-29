// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_treatments.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanTreatments _$PlanTreatmentsFromJson(Map<String, dynamic> json) =>
    PlanTreatments(
      items: (json['items'] as List<dynamic>)
          .map((e) => PlanTreatment.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PlanTreatmentsToJson(PlanTreatments instance) =>
    <String, dynamic>{'items': instance.items};
