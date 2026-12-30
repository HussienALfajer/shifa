// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_parts_input.dart';

part 'save_consent_text_request.g.dart';

@JsonSerializable()
class SaveConsentTextRequest {
  const SaveConsentTextRequest({
    required this.commandId,
    required this.expectVersion,
    required this.parts,
    required this.statement,
    required this.title,
  });

  factory SaveConsentTextRequest.fromJson(Map<String, Object?> json) =>
      _$SaveConsentTextRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final ConsentPartsInput parts;
  final String statement;
  final String title;

  Map<String, Object?> toJson() => _$SaveConsentTextRequestToJson(this);
}
