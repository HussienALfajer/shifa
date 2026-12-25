// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'chart_link.dart';
import 'person_name.dart';
import 'person_relation.dart';
import 'sex.dart';

part 'account_person.g.dart';

@JsonSerializable()
class AccountPerson {
  const AccountPerson({
    required this.appointments,
    required this.birthDate,
    required this.birthDateEstimated,
    required this.id,
    required this.isHolder,
    required this.links,
    required this.minor,
    required this.name,
    required this.relation,
    required this.sex,
    required this.turns18On,
    required this.version,
  });

  factory AccountPerson.fromJson(Map<String, Object?> json) =>
      _$AccountPersonFromJson(json);

  final int appointments;
  final String birthDate;
  final bool birthDateEstimated;
  final String id;
  final bool isHolder;
  final List<ChartLink> links;
  final bool minor;
  final PersonName name;
  final PersonRelation relation;
  final Sex sex;
  @JsonKey(includeIfNull: true)
  final String? turns18On;
  final int version;

  Map<String, Object?> toJson() => _$AccountPersonToJson(this);
}
