// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_answer_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanAnswerRow _$PlanAnswerRowFromJson(Map<String, dynamic> json) =>
    PlanAnswerRow(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      guardian: json['guardian'] == null
          ? null
          : PlanGuardian.fromJson(json['guardian'] as Map<String, dynamic>),
      how: $enumDecode(_$AnswerHowEnumMap, json['how']),
      items: (json['items'] as List<dynamic>)
          .map((e) => PlanItemAnswer.fromJson(e as Map<String, dynamic>))
          .toList(),
      offerNumber: json['offerNumber'] as DocumentNumber,
    );

Map<String, dynamic> _$PlanAnswerRowToJson(PlanAnswerRow instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'guardian': instance.guardian,
      'how': instance.how,
      'items': instance.items,
      'offerNumber': instance.offerNumber,
    };

const _$AnswerHowEnumMap = {
  AnswerHow.signed: 'signed',
  AnswerHow.spoken: 'spoken',
  AnswerHow.app: 'app',
};
