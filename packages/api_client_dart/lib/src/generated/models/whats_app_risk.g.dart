// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_risk.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppRisk _$WhatsAppRiskFromJson(Map<String, dynamic> json) => WhatsAppRisk(
  points: (json['points'] as List<dynamic>)
      .map((e) => $enumDecode(_$WhatsAppRiskPointEnumMap, e))
      .toList(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$WhatsAppRiskToJson(WhatsAppRisk instance) =>
    <String, dynamic>{'points': instance.points, 'version': instance.version};

const _$WhatsAppRiskPointEnumMap = {
  WhatsAppRiskPoint.mayBeBanned: 'may_be_banned',
  WhatsAppRiskPoint.dedicatedNumber: 'dedicated_number',
  WhatsAppRiskPoint.keepOnline: 'keep_online',
  WhatsAppRiskPoint.noPersonalUse: 'no_personal_use',
};
