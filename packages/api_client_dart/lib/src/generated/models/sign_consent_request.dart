// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_signature.dart';
import 'signer_relation.dart';
import 'why_not_patient.dart';

part 'sign_consent_request.g.dart';

@JsonSerializable()
class SignConsentRequest {
  const SignConsentRequest({
    required this.commandId,
    required this.name,
    required this.relation,
    required this.signature,
    required this.whyNotPatient,
  });

  factory SignConsentRequest.fromJson(Map<String, Object?> json) =>
      _$SignConsentRequestFromJson(json);

  final String commandId;
  final String name;
  @JsonKey(includeIfNull: true)
  final SignerRelation? relation;
  final PlanSignature signature;
  @JsonKey(includeIfNull: true)
  final WhyNotPatient? whyNotPatient;

  Map<String, Object?> toJson() => _$SignConsentRequestToJson(this);
}
