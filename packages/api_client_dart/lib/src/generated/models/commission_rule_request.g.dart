// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commission_rule_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CommissionRuleRequest _$CommissionRuleRequestFromJson(
  Map<String, dynamic> json,
) => CommissionRuleRequest(
  effectiveFrom: json['effectiveFrom'] as String,
  lab: $enumDecode(_$LabModeEnumMap, json['lab']),
  memberId: json['memberId'] as String,
  pct: json['pct'] as String,
  labPct: json['labPct'] as String?,
);

Map<String, dynamic> _$CommissionRuleRequestToJson(
  CommissionRuleRequest instance,
) => <String, dynamic>{
  'effectiveFrom': instance.effectiveFrom,
  'lab': instance.lab,
  'labPct': ?instance.labPct,
  'memberId': instance.memberId,
  'pct': instance.pct,
};

const _$LabModeEnumMap = {
  LabMode.off: 'off',
  LabMode.full: 'full',
  LabMode.percent: 'percent',
};
