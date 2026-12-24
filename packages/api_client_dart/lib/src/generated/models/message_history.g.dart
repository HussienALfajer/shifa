// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_history.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageHistory _$MessageHistoryFromJson(Map<String, dynamic> json) =>
    MessageHistory(
      items: (json['items'] as List<dynamic>)
          .map((e) => MessageHead.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
      optIn: OptIn.fromJson(json['optIn'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$MessageHistoryToJson(MessageHistory instance) =>
    <String, dynamic>{
      'items': instance.items,
      'nextCursor': instance.nextCursor,
      'optIn': instance.optIn,
    };
