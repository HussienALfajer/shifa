// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'person_name.dart';
import 'person_relation.dart';
import 'sex.dart';

part 'person.g.dart';

@JsonSerializable()
class Person {
  const Person({
    required this.birthDate,
    required this.birthDateEstimated,
    required this.id,
    required this.name,
    required this.relation,
    required this.sex,
  });

  factory Person.fromJson(Map<String, Object?> json) => _$PersonFromJson(json);

  final String birthDate;
  final bool birthDateEstimated;
  final String id;
  final PersonName name;
  final PersonRelation relation;
  final Sex sex;

  Map<String, Object?> toJson() => _$PersonToJson(this);
}
