// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_prefill_allergy.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportPrefillAllergy _$ReportPrefillAllergyFromJson(
  Map<String, dynamic> json,
) => ReportPrefillAllergy(
  agent: json['agent'] as String,
  historyItemId: json['historyItemId'] as String,
  revision: (json['revision'] as num).toInt(),
  text: json['text'] as String,
);

Map<String, dynamic> _$ReportPrefillAllergyToJson(
  ReportPrefillAllergy instance,
) => <String, dynamic>{
  'agent': instance.agent,
  'historyItemId': instance.historyItemId,
  'revision': instance.revision,
  'text': instance.text,
};
