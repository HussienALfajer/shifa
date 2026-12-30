// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'answer_paper_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnswerPaperRequest _$AnswerPaperRequestFromJson(Map<String, dynamic> json) =>
    AnswerPaperRequest(
      answersVersion: (json['answersVersion'] as num).toInt(),
      commandId: json['commandId'] as String,
      items: (json['items'] as List<dynamic>)
          .map((e) => PlanAnswerInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      lockProven: json['lockProven'] as bool?,
      offerNumber: json['offerNumber'] as String,
    );

Map<String, dynamic> _$AnswerPaperRequestToJson(AnswerPaperRequest instance) =>
    <String, dynamic>{
      'answersVersion': instance.answersVersion,
      'commandId': instance.commandId,
      'items': instance.items,
      'lockProven': instance.lockProven,
      'offerNumber': instance.offerNumber,
    };
