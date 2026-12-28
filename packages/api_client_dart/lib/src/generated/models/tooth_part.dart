// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bridge_role.dart';
import 'mouth_area.dart';
import 'tooth_number.dart';

part 'tooth_part.g.dart';

@JsonSerializable()
class ToothPart {
  const ToothPart({
    required this.area,
    required this.recordId,
    required this.role,
    required this.tooth,
    this.beside = false,
  });

  factory ToothPart.fromJson(Map<String, Object?> json) =>
      _$ToothPartFromJson(json);

  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  final bool beside;
  final String recordId;
  @JsonKey(includeIfNull: true)
  final BridgeRole? role;
  @JsonKey(includeIfNull: true)
  final ToothNumber? tooth;

  Map<String, Object?> toJson() => _$ToothPartToJson(this);
}
