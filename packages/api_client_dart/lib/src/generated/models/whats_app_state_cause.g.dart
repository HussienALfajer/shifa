// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_state_cause.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppStateCause _$WhatsAppStateCauseFromJson(Map<String, dynamic> json) =>
    WhatsAppStateCause(
      at: DateTime.parse(json['at'] as String),
      kind: $enumDecode(_$WhatsAppCauseKindEnumMap, json['kind']),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$WhatsAppStateCauseToJson(WhatsAppStateCause instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'kind': instance.kind,
      'note': instance.note,
    };

const _$WhatsAppCauseKindEnumMap = {
  WhatsAppCauseKind.restricted: 'restricted',
  WhatsAppCauseKind.capped: 'capped',
  WhatsAppCauseKind.warned: 'warned',
  WhatsAppCauseKind.platform: 'platform',
  WhatsAppCauseKind.platformAll: 'platform_all',
};
