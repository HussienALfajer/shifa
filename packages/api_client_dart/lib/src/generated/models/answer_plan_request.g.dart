// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'answer_plan_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnswerPlanRequest _$AnswerPlanRequestFromJson(Map<String, dynamic> json) =>
    AnswerPlanRequest(
      answersVersion: (json['answersVersion'] as num).toInt(),
      commandId: json['commandId'] as String,
      guardian: json['guardian'] == null
          ? null
          : PlanGuardianInput.fromJson(
              json['guardian'] as Map<String, dynamic>,
            ),
      how: $enumDecode(_$ClinicAnswerHowEnumMap, json['how']),
      items: (json['items'] as List<dynamic>)
          .map((e) => PlanAnswerInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      offerNumber: json['offerNumber'] as DocumentNumber,
      signature: json['signature'] == null
          ? null
          : PlanSignature.fromJson(json['signature'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AnswerPlanRequestToJson(AnswerPlanRequest instance) =>
    <String, dynamic>{
      'answersVersion': instance.answersVersion,
      'commandId': instance.commandId,
      'guardian': instance.guardian,
      'how': instance.how,
      'items': instance.items,
      'offerNumber': instance.offerNumber,
      'signature': instance.signature,
    };

const _$ClinicAnswerHowEnumMap = {
  ClinicAnswerHow.signed: 'signed',
  ClinicAnswerHow.spoken: 'spoken',
};
