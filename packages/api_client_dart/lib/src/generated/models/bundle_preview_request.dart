// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'bundle_preview_request.g.dart';

@JsonSerializable()
class BundlePreviewRequest {
  const BundlePreviewRequest({required this.bundleId});

  factory BundlePreviewRequest.fromJson(Map<String, Object?> json) =>
      _$BundlePreviewRequestFromJson(json);

  final String bundleId;

  Map<String, Object?> toJson() => _$BundlePreviewRequestToJson(this);
}
