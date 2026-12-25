// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'linked_clinic.g.dart';

@JsonSerializable()
class LinkedClinic {
  const LinkedClinic({
    required this.id,
    required this.name,
    required this.phone,
  });

  factory LinkedClinic.fromJson(Map<String, Object?> json) =>
      _$LinkedClinicFromJson(json);

  final String id;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phone;

  Map<String, Object?> toJson() => _$LinkedClinicToJson(this);
}
