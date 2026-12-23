// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'unsigned_doctor.dart';

part 'unsigned_by_doctor.g.dart';

@JsonSerializable()
class UnsignedByDoctor {
  const UnsignedByDoctor({required this.afterHours, required this.doctors});

  factory UnsignedByDoctor.fromJson(Map<String, Object?> json) =>
      _$UnsignedByDoctorFromJson(json);

  final int afterHours;
  final List<UnsignedDoctor> doctors;

  Map<String, Object?> toJson() => _$UnsignedByDoctorToJson(this);
}
