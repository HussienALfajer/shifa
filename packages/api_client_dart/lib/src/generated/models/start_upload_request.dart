// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'file_purpose.dart';

part 'start_upload_request.g.dart';

@JsonSerializable()
class StartUploadRequest {
  const StartUploadRequest({
    required this.declaredMime,
    required this.purpose,
    required this.sha256,
    required this.size,
    this.fileName,
    this.patientId,
  });

  factory StartUploadRequest.fromJson(Map<String, Object?> json) =>
      _$StartUploadRequestFromJson(json);

  final String declaredMime;
  @JsonKey(includeIfNull: false)
  final String? fileName;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  final FilePurpose purpose;
  final String sha256;
  final int size;

  Map<String, Object?> toJson() => _$StartUploadRequestToJson(this);
}
