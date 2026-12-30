// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'desk_answer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeskAnswer _$DeskAnswerFromJson(Map<String, dynamic> json) => DeskAnswer(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  how: $enumDecode(_$AnswerHowEnumMap, json['how']),
);

Map<String, dynamic> _$DeskAnswerToJson(DeskAnswer instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'how': instance.how,
    };

const _$AnswerHowEnumMap = {
  AnswerHow.signed: 'signed',
  AnswerHow.spoken: 'spoken',
  AnswerHow.app: 'app',
};
