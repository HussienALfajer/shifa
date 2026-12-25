// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'opening_role.dart';

part 'file_opening.g.dart';

@JsonSerializable()
class FileOpening {
  const FileOpening({
    required this.clinicName,
    required this.day,
    required this.role,
  });

  factory FileOpening.fromJson(Map<String, Object?> json) =>
      _$FileOpeningFromJson(json);

  final String clinicName;
  final String day;
  final OpeningRole role;

  Map<String, Object?> toJson() => _$FileOpeningToJson(this);
}
