// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'alert_chip.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AlertChip _$AlertChipFromJson(Map<String, dynamic> json) => AlertChip(
  detail: json['detail'] as String?,
  historyItemId: json['historyItemId'] as String?,
  kind: $enumDecode(_$AlertChipKindEnumMap, json['kind']),
  label: json['label'] as String?,
  severity: $enumDecode(_$AlertSeverityEnumMap, json['severity']),
  source: $enumDecodeNullable(_$HistorySourceEnumMap, json['source']),
);

Map<String, dynamic> _$AlertChipToJson(AlertChip instance) => <String, dynamic>{
  'detail': instance.detail,
  'historyItemId': instance.historyItemId,
  'kind': instance.kind,
  'label': instance.label,
  'severity': instance.severity,
  'source': instance.source,
};

const _$AlertChipKindEnumMap = {
  AlertChipKind.allergy: 'allergy',
  AlertChipKind.noKnownAllergy: 'no_known_allergy',
  AlertChipKind.allergyNotRecorded: 'allergy_not_recorded',
  AlertChipKind.chronic: 'chronic',
  AlertChipKind.anticoagulant: 'anticoagulant',
  AlertChipKind.pregnancy: 'pregnancy',
  AlertChipKind.flagged: 'flagged',
};

const _$AlertSeverityEnumMap = {
  AlertSeverity.critical: 'critical',
  AlertSeverity.warning: 'warning',
  AlertSeverity.info: 'info',
  AlertSeverity.none: 'none',
};

const _$HistorySourceEnumMap = {
  HistorySource.clinic: 'clinic',
  HistorySource.selfReported: 'self_reported',
};
