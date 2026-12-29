// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'tooth_write_visit.g.dart';

@JsonSerializable()
class ToothWriteVisit {
  const ToothWriteVisit({
    required this.updatedAt,
    required this.version,
    required this.writtenOn,
  });

  factory ToothWriteVisit.fromJson(Map<String, Object?> json) =>
      _$ToothWriteVisitFromJson(json);

  final DateTime updatedAt;
  final int version;
  @JsonKey(includeIfNull: true)
  final int? writtenOn;

  Map<String, Object?> toJson() => _$ToothWriteVisitToJson(this);
}
