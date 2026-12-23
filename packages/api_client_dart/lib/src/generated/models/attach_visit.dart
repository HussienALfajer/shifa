// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'attach_visit.g.dart';

@JsonSerializable()
class AttachVisit {
  const AttachVisit({
    required this.doctorName,
    required this.id,
    required this.startedAt,
  });

  factory AttachVisit.fromJson(Map<String, Object?> json) =>
      _$AttachVisitFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? doctorName;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? startedAt;

  Map<String, Object?> toJson() => _$AttachVisitToJson(this);
}
