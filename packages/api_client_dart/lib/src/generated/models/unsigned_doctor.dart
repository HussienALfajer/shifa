// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'unsigned_doctor.g.dart';

@JsonSerializable()
class UnsignedDoctor {
  const UnsignedDoctor({
    required this.active,
    required this.count,
    required this.memberId,
    required this.name,
    required this.oldestHours,
  });

  factory UnsignedDoctor.fromJson(Map<String, Object?> json) =>
      _$UnsignedDoctorFromJson(json);

  final bool active;
  final int count;
  final String memberId;
  final String name;
  final int oldestHours;

  Map<String, Object?> toJson() => _$UnsignedDoctorToJson(this);
}
