// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'person.dart';

part 'person_list.g.dart';

@JsonSerializable()
class PersonList {
  const PersonList({required this.items});

  factory PersonList.fromJson(Map<String, Object?> json) =>
      _$PersonListFromJson(json);

  final List<Person> items;

  Map<String, Object?> toJson() => _$PersonListToJson(this);
}
