// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'person_name.g.dart';

@JsonSerializable()
class PersonName {
  const PersonName({
    required this.family,
    required this.father,
    required this.given,
  });

  factory PersonName.fromJson(Map<String, Object?> json) =>
      _$PersonNameFromJson(json);

  final String family;
  @JsonKey(includeIfNull: true)
  final String? father;
  final String given;

  Map<String, Object?> toJson() => _$PersonNameToJson(this);
}
