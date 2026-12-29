// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'preview_teeth_request.g.dart';

@JsonSerializable()
class PreviewTeethRequest {
  const PreviewTeethRequest({required this.branchId, required this.day});

  factory PreviewTeethRequest.fromJson(Map<String, Object?> json) =>
      _$PreviewTeethRequestFromJson(json);

  final String branchId;
  final String day;

  Map<String, Object?> toJson() => _$PreviewTeethRequestToJson(this);
}
