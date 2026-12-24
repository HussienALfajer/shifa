// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'hidden_parts.g.dart';

@JsonSerializable()
class HiddenParts {
  const HiddenParts({required this.photo, required this.text});

  factory HiddenParts.fromJson(Map<String, Object?> json) =>
      _$HiddenPartsFromJson(json);

  final bool photo;
  final bool text;

  Map<String, Object?> toJson() => _$HiddenPartsToJson(this);
}
