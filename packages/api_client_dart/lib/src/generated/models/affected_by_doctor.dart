// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'affected_by_doctor.g.dart';

@JsonSerializable()
class AffectedByDoctor {
  const AffectedByDoctor({
    required this.count,
    required this.memberId,
    required this.name,
  });

  factory AffectedByDoctor.fromJson(Map<String, Object?> json) =>
      _$AffectedByDoctorFromJson(json);

  final int count;
  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$AffectedByDoctorToJson(this);
}
