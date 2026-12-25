// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'public_area.g.dart';

@JsonSerializable()
class PublicArea {
  const PublicArea({required this.id, required this.name});

  factory PublicArea.fromJson(Map<String, Object?> json) =>
      _$PublicAreaFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$PublicAreaToJson(this);
}
