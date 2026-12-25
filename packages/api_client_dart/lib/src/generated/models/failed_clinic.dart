// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'failed_clinic.g.dart';

@JsonSerializable()
class FailedClinic {
  const FailedClinic({required this.name});

  factory FailedClinic.fromJson(Map<String, Object?> json) =>
      _$FailedClinicFromJson(json);

  final String name;

  Map<String, Object?> toJson() => _$FailedClinicToJson(this);
}
