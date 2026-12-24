// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_parts_input.dart';

part 'add_bundle_request.g.dart';

@JsonSerializable()
class AddBundleRequest {
  const AddBundleRequest({
    required this.commandId,
    required this.name,
    required this.shared,
    this.fromVisitId,
    this.parts,
  });

  factory AddBundleRequest.fromJson(Map<String, Object?> json) =>
      _$AddBundleRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? fromVisitId;
  final String name;
  @JsonKey(includeIfNull: false)
  final BundlePartsInput? parts;
  final bool shared;

  Map<String, Object?> toJson() => _$AddBundleRequestToJson(this);
}
