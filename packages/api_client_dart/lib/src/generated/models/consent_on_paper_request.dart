// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_signer_input.dart';

part 'consent_on_paper_request.g.dart';

@JsonSerializable()
class ConsentOnPaperRequest {
  const ConsentOnPaperRequest({
    required this.attachmentId,
    required this.commandId,
    required this.expectVersion,
    required this.signedOn,
    required this.signer,
  });

  factory ConsentOnPaperRequest.fromJson(Map<String, Object?> json) =>
      _$ConsentOnPaperRequestFromJson(json);

  final String attachmentId;
  final String commandId;
  final int expectVersion;
  final String signedOn;
  @JsonKey(includeIfNull: true)
  final ConsentSignerInput? signer;

  Map<String, Object?> toJson() => _$ConsentOnPaperRequestToJson(this);
}
