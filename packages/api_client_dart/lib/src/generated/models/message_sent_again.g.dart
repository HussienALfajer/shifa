// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_sent_again.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageSentAgain _$MessageSentAgainFromJson(Map<String, dynamic> json) =>
    MessageSentAgain(
      message: MessageHead.fromJson(json['message'] as Map<String, dynamic>),
      task: json['task'] == null
          ? null
          : Task.fromJson(json['task'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$MessageSentAgainToJson(MessageSentAgain instance) =>
    <String, dynamic>{'message': instance.message, 'task': instance.task};
