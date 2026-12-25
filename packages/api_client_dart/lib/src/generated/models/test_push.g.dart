// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'test_push.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TestPush _$TestPushFromJson(Map<String, dynamic> json) => TestPush(
  messageId: json['messageId'] as String,
  sentAt: DateTime.parse(json['sentAt'] as String),
);

Map<String, dynamic> _$TestPushToJson(TestPush instance) => <String, dynamic>{
  'messageId': instance.messageId,
  'sentAt': instance.sentAt.toIso8601String(),
};
