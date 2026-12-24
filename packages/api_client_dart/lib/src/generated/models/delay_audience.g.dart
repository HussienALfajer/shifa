// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delay_audience.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DelayAudience _$DelayAudienceFromJson(Map<String, dynamic> json) =>
    DelayAudience(
      alreadyTold: (json['alreadyTold'] as num).toInt(),
      automatic: (json['automatic'] as num).toInt(),
      call: (json['call'] as num).toInt(),
      eventOn: json['eventOn'] as bool,
      manual: (json['manual'] as num).toInt(),
      people: (json['people'] as List<dynamic>)
          .map((e) => DelayPerson.fromJson(e as Map<String, dynamic>))
          .toList(),
      text: json['text'] as String?,
      total: (json['total'] as num).toInt(),
      whatsapp: $enumDecode(_$WhatsAppStateNameEnumMap, json['whatsapp']),
    );

Map<String, dynamic> _$DelayAudienceToJson(DelayAudience instance) =>
    <String, dynamic>{
      'alreadyTold': instance.alreadyTold,
      'automatic': instance.automatic,
      'call': instance.call,
      'eventOn': instance.eventOn,
      'manual': instance.manual,
      'people': instance.people,
      'text': instance.text,
      'total': instance.total,
      'whatsapp': instance.whatsapp,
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
