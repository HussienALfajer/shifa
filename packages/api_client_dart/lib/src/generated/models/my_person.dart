// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'person_name.dart';
import 'person_relation.dart';

part 'my_person.g.dart';

@JsonSerializable()
class MyPerson {
  const MyPerson({
    required this.id,
    required this.name,
    required this.relation,
  });

  factory MyPerson.fromJson(Map<String, Object?> json) =>
      _$MyPersonFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? id;
  final PersonName name;
  final PersonRelation relation;

  Map<String, Object?> toJson() => _$MyPersonToJson(this);
}
