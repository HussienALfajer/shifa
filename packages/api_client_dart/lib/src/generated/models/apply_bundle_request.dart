// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'apply_bundle_request.g.dart';

@JsonSerializable()
class ApplyBundleRequest {
  const ApplyBundleRequest({
    required this.bundleId,
    required this.bundleVersion,
    required this.commandId,
    required this.expectVersion,
    required this.parts,
  });

  factory ApplyBundleRequest.fromJson(Map<String, Object?> json) =>
      _$ApplyBundleRequestFromJson(json);

  final String bundleId;
  final int bundleVersion;
  final String commandId;
  final int expectVersion;
  final List<dynamic> parts;

  Map<String, Object?> toJson() => _$ApplyBundleRequestToJson(this);
}
