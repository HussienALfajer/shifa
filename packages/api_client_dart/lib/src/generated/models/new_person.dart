// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'new_person_name.dart';
import 'person_relation.dart';
import 'sex.dart';

part 'new_person.g.dart';

@JsonSerializable()
class NewPerson {
  const NewPerson({
    required this.name,
    required this.relation,
    required this.sex,
    this.ageYears,
    this.birthDate,
  });

  factory NewPerson.fromJson(Map<String, Object?> json) =>
      _$NewPersonFromJson(json);

  @JsonKey(includeIfNull: false)
  final int? ageYears;
  @JsonKey(includeIfNull: false)
  final String? birthDate;
  final NewPersonName name;
  final PersonRelation relation;
  final Sex sex;

  Map<String, Object?> toJson() => _$NewPersonToJson(this);
}
