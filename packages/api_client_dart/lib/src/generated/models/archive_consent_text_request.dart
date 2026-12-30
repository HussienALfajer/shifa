// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'archive_consent_text_request.g.dart';

@JsonSerializable()
class ArchiveConsentTextRequest {
  const ArchiveConsentTextRequest({
    required this.commandId,
    required this.expectVersion,
  });

  factory ArchiveConsentTextRequest.fromJson(Map<String, Object?> json) =>
      _$ArchiveConsentTextRequestFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$ArchiveConsentTextRequestToJson(this);
}
