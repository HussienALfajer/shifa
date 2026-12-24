// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'current_medication.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CurrentMedication _$CurrentMedicationFromJson(Map<String, dynamic> json) =>
    CurrentMedication(
      anticoagulant: json['anticoagulant'] as bool,
      documentId: json['documentId'] as String?,
      dose: json['dose'] as String?,
      historyItemId: json['historyItemId'] as String,
      name: json['name'] as String,
      source: $enumDecode(_$HistorySourceEnumMap, json['source']),
    );

Map<String, dynamic> _$CurrentMedicationToJson(CurrentMedication instance) =>
    <String, dynamic>{
      'anticoagulant': instance.anticoagulant,
      'documentId': instance.documentId,
      'dose': instance.dose,
      'historyItemId': instance.historyItemId,
      'name': instance.name,
      'source': instance.source,
    };

const _$HistorySourceEnumMap = {
  HistorySource.clinic: 'clinic',
  HistorySource.selfReported: 'self_reported',
};
