// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commission_rule.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CommissionRule _$CommissionRuleFromJson(Map<String, dynamic> json) =>
    CommissionRule(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      effectiveFrom: json['effectiveFrom'] as String,
      lab: $enumDecode(_$LabModeEnumMap, json['lab']),
      labPct: json['labPct'] as String?,
      pct: json['pct'] as String,
    );

Map<String, dynamic> _$CommissionRuleToJson(CommissionRule instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'effectiveFrom': instance.effectiveFrom,
      'lab': instance.lab,
      'labPct': instance.labPct,
      'pct': instance.pct,
    };

const _$LabModeEnumMap = {
  LabMode.off: 'off',
  LabMode.full: 'full',
  LabMode.percent: 'percent',
};
