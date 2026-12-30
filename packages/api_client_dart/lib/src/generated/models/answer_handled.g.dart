// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'answer_handled.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnswerHandled _$AnswerHandledFromJson(Map<String, dynamic> json) =>
    AnswerHandled(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
    );

Map<String, dynamic> _$AnswerHandledToJson(AnswerHandled instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
    };
