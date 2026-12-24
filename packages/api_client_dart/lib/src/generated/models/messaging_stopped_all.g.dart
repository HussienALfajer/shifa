// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_stopped_all.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingStoppedAll _$MessagingStoppedAllFromJson(Map<String, dynamic> json) =>
    MessagingStoppedAll(
      at: json['at'] == null ? null : DateTime.parse(json['at'] as String),
      reason: json['reason'] as String?,
      stopped: json['stopped'] as bool,
    );

Map<String, dynamic> _$MessagingStoppedAllToJson(
  MessagingStoppedAll instance,
) => <String, dynamic>{
  'at': instance.at?.toIso8601String(),
  'reason': instance.reason,
  'stopped': instance.stopped,
};
