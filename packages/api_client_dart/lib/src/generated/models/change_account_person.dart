// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'family_relation.dart';
import 'new_person_name.dart';
import 'sex.dart';

part 'change_account_person.g.dart';

@JsonSerializable()
class ChangeAccountPerson {
  const ChangeAccountPerson({
    required this.birthDate,
    required this.commandId,
    required this.expectVersion,
    required this.name,
    required this.relation,
    required this.sex,
  });

  factory ChangeAccountPerson.fromJson(Map<String, Object?> json) =>
      _$ChangeAccountPersonFromJson(json);

  final String birthDate;
  final String commandId;
  final int expectVersion;
  final NewPersonName name;
  final FamilyRelation relation;
  final Sex sex;

  Map<String, Object?> toJson() => _$ChangeAccountPersonToJson(this);
}
