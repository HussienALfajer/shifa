// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_answers.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppAnswers _$AppAnswersFromJson(Map<String, dynamic> json) => AppAnswers(
  count: (json['count'] as num).toInt(),
  rows: (json['rows'] as List<dynamic>)
      .map((e) => AppAnswerRow.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$AppAnswersToJson(AppAnswers instance) =>
    <String, dynamic>{'count': instance.count, 'rows': instance.rows};
