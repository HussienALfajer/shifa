// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_signer_input.dart';
import 'plan_signature.dart';

part 'refuse_consent_request.g.dart';

@JsonSerializable()
class RefuseConsentRequest {
  const RefuseConsentRequest({
    required this.commandId,
    required this.expectVersion,
    required this.onValue,
    required this.reason,
    required this.signature,
    required this.signer,
  });

  factory RefuseConsentRequest.fromJson(Map<String, Object?> json) =>
      _$RefuseConsentRequestFromJson(json);

  final String commandId;
  final int expectVersion;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  @JsonKey(includeIfNull: true)
  final String? reason;
  @JsonKey(includeIfNull: true)
  final PlanSignature? signature;
  @JsonKey(includeIfNull: true)
  final ConsentSignerInput? signer;

  Map<String, Object?> toJson() => _$RefuseConsentRequestToJson(this);
}
