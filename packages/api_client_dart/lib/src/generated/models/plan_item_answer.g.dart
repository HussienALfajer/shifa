// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_item_answer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanItemAnswer _$PlanItemAnswerFromJson(Map<String, dynamic> json) =>
    PlanItemAnswer(
      answer: $enumDecode(_$PlanAnswerEnumMap, json['answer']),
      id: json['id'] as String,
    );

Map<String, dynamic> _$PlanItemAnswerToJson(PlanItemAnswer instance) =>
    <String, dynamic>{'answer': instance.answer, 'id': instance.id};

const _$PlanAnswerEnumMap = {
  PlanAnswer.yes: 'yes',
  PlanAnswer.no: 'no',
  PlanAnswer.open: 'open',
};
