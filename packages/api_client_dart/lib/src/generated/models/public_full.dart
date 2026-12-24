// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'public_full.g.dart';

@JsonSerializable()
class PublicFull {
  const PublicFull({required this.opensAt});

  factory PublicFull.fromJson(Map<String, Object?> json) =>
      _$PublicFullFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? opensAt;

  Map<String, Object?> toJson() => _$PublicFullToJson(this);
}
