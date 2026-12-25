// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'new_person_name.dart';
import 'sex.dart';

part 'save_self_request.g.dart';

@JsonSerializable()
class SaveSelfRequest {
  const SaveSelfRequest({
    required this.birthDate,
    required this.expectVersion,
    required this.name,
    required this.sex,
  });

  factory SaveSelfRequest.fromJson(Map<String, Object?> json) =>
      _$SaveSelfRequestFromJson(json);

  final String birthDate;
  final int expectVersion;
  final NewPersonName name;
  final Sex sex;

  Map<String, Object?> toJson() => _$SaveSelfRequestToJson(this);
}
