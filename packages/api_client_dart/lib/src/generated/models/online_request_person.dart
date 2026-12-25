// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sex.dart';

part 'online_request_person.g.dart';

@JsonSerializable()
class OnlineRequestPerson {
  const OnlineRequestPerson({
    required this.ageYears,
    required this.name,
    required this.patientId,
    required this.sex,
  });

  factory OnlineRequestPerson.fromJson(Map<String, Object?> json) =>
      _$OnlineRequestPersonFromJson(json);

  final int ageYears;
  @JsonKey(includeIfNull: true)
  final String? name;
  final String patientId;
  final Sex sex;

  Map<String, Object?> toJson() => _$OnlineRequestPersonToJson(this);
}
