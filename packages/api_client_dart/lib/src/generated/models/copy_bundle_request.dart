// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'copy_bundle_request.g.dart';

@JsonSerializable()
class CopyBundleRequest {
  const CopyBundleRequest({required this.commandId});

  factory CopyBundleRequest.fromJson(Map<String, Object?> json) =>
      _$CopyBundleRequestFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$CopyBundleRequestToJson(this);
}
