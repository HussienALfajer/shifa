// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppState _$WhatsAppStateFromJson(Map<String, dynamic> json) =>
    WhatsAppState(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$WhatsAppActionEnumMap, e))
          .toList(),
      cause: json['cause'] == null
          ? null
          : WhatsAppStateCause.fromJson(json['cause'] as Map<String, dynamic>),
      lastSeenAt: json['lastSeenAt'] == null
          ? null
          : DateTime.parse(json['lastSeenAt'] as String),
      linkedAt: json['linkedAt'] == null
          ? null
          : DateTime.parse(json['linkedAt'] as String),
      linkedBy: json['linkedBy'] as String?,
      optIns: WhatsAppOptIns.fromJson(json['optIns'] as Map<String, dynamic>),
      pausedUntil: json['pausedUntil'] == null
          ? null
          : DateTime.parse(json['pausedUntil'] as String),
      phoneMasked: json['phoneMasked'] as String?,
      roomThisHour: (json['roomThisHour'] as num).toInt(),
      sentToday: (json['sentToday'] as num).toInt(),
      state: $enumDecode(_$WhatsAppStateNameEnumMap, json['state']),
      unseenDays: (json['unseenDays'] as num?)?.toInt(),
      version: (json['version'] as num).toInt(),
      waiting: (json['waiting'] as num).toInt(),
    );

Map<String, dynamic> _$WhatsAppStateToJson(WhatsAppState instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'cause': instance.cause,
      'lastSeenAt': instance.lastSeenAt?.toIso8601String(),
      'linkedAt': instance.linkedAt?.toIso8601String(),
      'linkedBy': instance.linkedBy,
      'optIns': instance.optIns,
      'pausedUntil': instance.pausedUntil?.toIso8601String(),
      'phoneMasked': instance.phoneMasked,
      'roomThisHour': instance.roomThisHour,
      'sentToday': instance.sentToday,
      'state': instance.state,
      'unseenDays': instance.unseenDays,
      'version': instance.version,
      'waiting': instance.waiting,
    };

const _$WhatsAppActionEnumMap = {
  WhatsAppAction.link: 'link',
  WhatsAppAction.unlink: 'unlink',
  WhatsAppAction.linkOther: 'link_other',
  WhatsAppAction.resume: 'resume',
  WhatsAppAction.test: 'test',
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
