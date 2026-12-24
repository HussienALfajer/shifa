// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_events.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingEvents _$MessagingEventsFromJson(Map<String, dynamic> json) =>
    MessagingEvents(
      items: (json['items'] as List<dynamic>)
          .map((e) => MessagingEventItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      quiet: MessagingQuietHours.fromJson(
        json['quiet'] as Map<String, dynamic>,
      ),
      version: (json['version'] as num).toInt(),
      whatsapp: $enumDecode(_$WhatsAppStateNameEnumMap, json['whatsapp']),
    );

Map<String, dynamic> _$MessagingEventsToJson(MessagingEvents instance) =>
    <String, dynamic>{
      'items': instance.items,
      'quiet': instance.quiet,
      'version': instance.version,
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
