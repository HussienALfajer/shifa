// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_answer_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanAnswerInput _$PlanAnswerInputFromJson(Map<String, dynamic> json) =>
    PlanAnswerInput(
      answer: $enumDecode(_$PlanAnswerEnumMap, json['answer']),
      id: json['id'] as String,
    );

Map<String, dynamic> _$PlanAnswerInputToJson(PlanAnswerInput instance) =>
    <String, dynamic>{'answer': instance.answer, 'id': instance.id};

const _$PlanAnswerEnumMap = {
  PlanAnswer.yes: 'yes',
  PlanAnswer.no: 'no',
  PlanAnswer.open: 'open',
};
