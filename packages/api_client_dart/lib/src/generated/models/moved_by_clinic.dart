// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'moved_by_clinic.g.dart';

@JsonSerializable()
class MovedByClinic {
  const MovedByClinic({required this.at, required this.from});

  factory MovedByClinic.fromJson(Map<String, Object?> json) =>
      _$MovedByClinicFromJson(json);

  final DateTime at;
  final DateTime from;

  Map<String, Object?> toJson() => _$MovedByClinicToJson(this);
}
