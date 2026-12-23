// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'visit_type.g.dart';

@JsonSerializable()
class VisitType {
  const VisitType({required this.id, required this.name});

  factory VisitType.fromJson(Map<String, Object?> json) =>
      _$VisitTypeFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$VisitTypeToJson(this);
}
