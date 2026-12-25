// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'account_person.dart';

part 'person_list.g.dart';

@JsonSerializable()
class PersonList {
  const PersonList({
    required this.items,
    required this.limit,
    required this.unavailable,
  });

  factory PersonList.fromJson(Map<String, Object?> json) =>
      _$PersonListFromJson(json);

  final List<AccountPerson> items;
  final int limit;
  final List<String> unavailable;

  Map<String, Object?> toJson() => _$PersonListToJson(this);
}
