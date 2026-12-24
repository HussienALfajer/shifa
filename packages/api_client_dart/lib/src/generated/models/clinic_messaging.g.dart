// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_messaging.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicMessaging _$ClinicMessagingFromJson(Map<String, dynamic> json) =>
    ClinicMessaging(
      days: (json['days'] as List<dynamic>)
          .map((e) => MessagingDay.fromJson(e as Map<String, dynamic>))
          .toList(),
      hiddenNumbers: (json['hiddenNumbers'] as num).toInt(),
      lastSeenAt: json['lastSeenAt'] == null
          ? null
          : DateTime.parse(json['lastSeenAt'] as String),
      optIns: (json['optIns'] as num).toInt(),
      pausedUntil: json['pausedUntil'] == null
          ? null
          : DateTime.parse(json['pausedUntil'] as String),
      since: json['since'] == null
          ? null
          : DateTime.parse(json['since'] as String),
      state: $enumDecode(_$WhatsAppStateNameEnumMap, json['state']),
      stopReason: json['stopReason'] as String?,
      stopped: json['stopped'] as bool,
      stoppedAt: json['stoppedAt'] == null
          ? null
          : DateTime.parse(json['stoppedAt'] as String),
      version: (json['version'] as num).toInt(),
      warnings30d: (json['warnings30d'] as num).toInt(),
    );

Map<String, dynamic> _$ClinicMessagingToJson(ClinicMessaging instance) =>
    <String, dynamic>{
      'days': instance.days,
      'hiddenNumbers': instance.hiddenNumbers,
      'lastSeenAt': instance.lastSeenAt?.toIso8601String(),
      'optIns': instance.optIns,
      'pausedUntil': instance.pausedUntil?.toIso8601String(),
      'since': instance.since?.toIso8601String(),
      'state': instance.state,
      'stopReason': instance.stopReason,
      'stopped': instance.stopped,
      'stoppedAt': instance.stoppedAt?.toIso8601String(),
      'version': instance.version,
      'warnings30d': instance.warnings30d,
    };

const _$WhatsAppStateNameEnumMap = {
  WhatsAppStateName.notIncluded: 'not_included',
  WhatsAppStateName.notLinked: 'not_linked',
  WhatsAppStateName.scanning: 'scanning',
  WhatsAppStateName.linking: 'linking',
  WhatsAppStateName.linked: 'linked',
  WhatsAppStateName.unlinkedByPhone: 'unlinked_by_phone',
  WhatsAppStateName.paused: 'paused',
  WhatsAppStateName.awaitingResume: 'awaiting_resume',
  WhatsAppStateName.gatewayDown: 'gateway_down',
  WhatsAppStateName.stoppedByPlatform: 'stopped_by_platform',
};
