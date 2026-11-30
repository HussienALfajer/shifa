// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'type_preview_request.g.dart';

@JsonSerializable()
class TypePreviewRequest {
  const TypePreviewRequest({required this.doctorIds, required this.roomIds});

  factory TypePreviewRequest.fromJson(Map<String, Object?> json) =>
      _$TypePreviewRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final List<String>? doctorIds;
  final List<String> roomIds;

  Map<String, Object?> toJson() => _$TypePreviewRequestToJson(this);
}
