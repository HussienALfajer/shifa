// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_parts_input.dart';

part 'change_bundle_request.g.dart';

@JsonSerializable()
class ChangeBundleRequest {
  const ChangeBundleRequest({
    required this.expectVersion,
    required this.name,
    required this.parts,
    required this.shared,
  });

  factory ChangeBundleRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeBundleRequestFromJson(json);

  final int expectVersion;
  final String name;
  final BundlePartsInput parts;
  final bool shared;

  Map<String, Object?> toJson() => _$ChangeBundleRequestToJson(this);
}
