// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'online_type.g.dart';

@JsonSerializable()
class OnlineType {
  const OnlineType({
    required this.bring,
    required this.id,
    required this.minutes,
    required this.name,
    required this.version,
  });

  factory OnlineType.fromJson(Map<String, Object?> json) =>
      _$OnlineTypeFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? bring;
  final String id;
  final int minutes;
  final String name;
  final int version;

  Map<String, Object?> toJson() => _$OnlineTypeToJson(this);
}
