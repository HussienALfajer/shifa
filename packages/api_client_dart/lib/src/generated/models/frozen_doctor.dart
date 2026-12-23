// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'doctor_title.dart';
import 'frozen_licence.dart';

part 'frozen_doctor.g.dart';

@JsonSerializable()
class FrozenDoctor {
  const FrozenDoctor({
    required this.licence,
    required this.name,
    required this.specialty,
    required this.title,
  });

  factory FrozenDoctor.fromJson(Map<String, Object?> json) =>
      _$FrozenDoctorFromJson(json);

  @JsonKey(includeIfNull: true)
  final FrozenLicence? licence;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? specialty;
  final DoctorTitle title;

  Map<String, Object?> toJson() => _$FrozenDoctorToJson(this);
}
