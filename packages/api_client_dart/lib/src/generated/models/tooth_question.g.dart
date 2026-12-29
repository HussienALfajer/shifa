// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_question.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothQuestion _$ToothQuestionFromJson(Map<String, dynamic> json) =>
    ToothQuestion(
      charts: (json['charts'] as List<dynamic>)
          .map((e) => (e as List<dynamic>).map((e) => e as String).toList())
          .toList(),
      tooth: json['tooth'],
    );

Map<String, dynamic> _$ToothQuestionToJson(ToothQuestion instance) =>
    <String, dynamic>{'charts': instance.charts, 'tooth': ?instance.tooth};
