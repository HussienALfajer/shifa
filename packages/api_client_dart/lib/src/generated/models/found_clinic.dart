// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'found_clinic.g.dart';

@JsonSerializable()
class FoundClinic {
  const FoundClinic({
    required this.address,
    required this.area,
    required this.name,
  });

  factory FoundClinic.fromJson(Map<String, Object?> json) =>
      _$FoundClinicFromJson(json);

  final String address;
  @JsonKey(includeIfNull: true)
  final String? area;
  final String name;

  Map<String, Object?> toJson() => _$FoundClinicToJson(this);
}
