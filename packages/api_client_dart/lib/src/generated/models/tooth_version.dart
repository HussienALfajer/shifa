// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'tooth_version.g.dart';

@JsonSerializable()
class ToothVersion {
  const ToothVersion({required this.tooth, required this.version});

  factory ToothVersion.fromJson(Map<String, Object?> json) =>
      _$ToothVersionFromJson(json);

  final dynamic tooth;
  final int version;

  Map<String, Object?> toJson() => _$ToothVersionToJson(this);
}
