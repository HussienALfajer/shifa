// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'web_deletion_birth_year.g.dart';

@JsonSerializable()
class WebDeletionBirthYear {
  const WebDeletionBirthYear({required this.year});

  factory WebDeletionBirthYear.fromJson(Map<String, Object?> json) =>
      _$WebDeletionBirthYearFromJson(json);

  final int year;

  Map<String, Object?> toJson() => _$WebDeletionBirthYearToJson(this);
}
