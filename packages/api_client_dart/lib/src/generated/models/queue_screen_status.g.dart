// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_screen_status.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueScreenStatus _$QueueScreenStatusFromJson(Map<String, dynamic> json) =>
    QueueScreenStatus(
      id: json['id'] as String,
      lastCall: json['lastCall'] == null
          ? null
          : QueueScreenCall.fromJson(json['lastCall'] as Map<String, dynamic>),
      lastSeenAt: json['lastSeenAt'] == null
          ? null
          : DateTime.parse(json['lastSeenAt'] as String),
      name: json['name'] as String,
      sound: SoundState.fromJson(json['sound'] as Map<String, dynamic>),
      status: $enumDecode(_$QueueScreenStateEnumMap, json['status']),
    );

Map<String, dynamic> _$QueueScreenStatusToJson(QueueScreenStatus instance) =>
    <String, dynamic>{
      'id': instance.id,
      'lastCall': instance.lastCall,
      'lastSeenAt': instance.lastSeenAt?.toIso8601String(),
      'name': instance.name,
      'sound': instance.sound,
      'status': instance.status,
    };

const _$QueueScreenStateEnumMap = {
  QueueScreenState.online: 'online',
  QueueScreenState.polling: 'polling',
  QueueScreenState.offline: 'offline',
};
