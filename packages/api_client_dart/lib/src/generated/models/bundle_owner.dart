// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'bundle_owner.g.dart';

@JsonSerializable()
class BundleOwner {
  const BundleOwner({required this.active, required this.name});

  factory BundleOwner.fromJson(Map<String, Object?> json) =>
      _$BundleOwnerFromJson(json);

  final bool active;
  final String name;

  Map<String, Object?> toJson() => _$BundleOwnerToJson(this);
}
