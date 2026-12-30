// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_preview_request.g.dart';

@JsonSerializable()
class StopPreviewRequest {
  const StopPreviewRequest({required this.itemIds});

  factory StopPreviewRequest.fromJson(Map<String, Object?> json) =>
      _$StopPreviewRequestFromJson(json);

  final List<String> itemIds;

  Map<String, Object?> toJson() => _$StopPreviewRequestToJson(this);
}
