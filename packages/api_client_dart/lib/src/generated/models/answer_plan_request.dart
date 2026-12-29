// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_answer_how.dart';
import 'document_number.dart';
import 'plan_answer_input.dart';
import 'plan_guardian_input.dart';
import 'plan_signature.dart';

part 'answer_plan_request.g.dart';

@JsonSerializable()
class AnswerPlanRequest {
  const AnswerPlanRequest({
    required this.answersVersion,
    required this.commandId,
    required this.guardian,
    required this.how,
    required this.items,
    required this.offerNumber,
    required this.signature,
  });

  factory AnswerPlanRequest.fromJson(Map<String, Object?> json) =>
      _$AnswerPlanRequestFromJson(json);

  final int answersVersion;
  final String commandId;
  @JsonKey(includeIfNull: true)
  final PlanGuardianInput? guardian;
  final ClinicAnswerHow how;
  final List<PlanAnswerInput> items;
  final DocumentNumber offerNumber;
  @JsonKey(includeIfNull: true)
  final PlanSignature? signature;

  Map<String, Object?> toJson() => _$AnswerPlanRequestToJson(this);
}
