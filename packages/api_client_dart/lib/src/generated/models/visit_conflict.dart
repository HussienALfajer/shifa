// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'visit_section_saved.dart';

part 'visit_conflict.g.dart';

@JsonSerializable()
class VisitConflict {
  const VisitConflict({required this.linkId, required this.server});

  factory VisitConflict.fromJson(Map<String, Object?> json) =>
      _$VisitConflictFromJson(json);

  final String linkId;
  final VisitSectionSaved server;

  Map<String, Object?> toJson() => _$VisitConflictToJson(this);
}
