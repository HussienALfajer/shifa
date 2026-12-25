// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'sign_in_birth_year.g.dart';

@JsonSerializable()
class SignInBirthYear {
  const SignInBirthYear({this.newHolder, this.year});

  factory SignInBirthYear.fromJson(Map<String, Object?> json) =>
      _$SignInBirthYearFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? newHolder;
  @JsonKey(includeIfNull: false)
  final int? year;

  Map<String, Object?> toJson() => _$SignInBirthYearToJson(this);
}
