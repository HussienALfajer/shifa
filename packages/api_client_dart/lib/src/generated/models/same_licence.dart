// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'same_licence.g.dart';

@JsonSerializable()
class SameLicence {
  const SameLicence({
    required this.clinic,
    required this.id,
    required this.name,
    required this.since,
  });

  factory SameLicence.fromJson(Map<String, Object?> json) =>
      _$SameLicenceFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? clinic;
  final String id;
  final String name;
  final DateTime since;

  Map<String, Object?> toJson() => _$SameLicenceToJson(this);
}
