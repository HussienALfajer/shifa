// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'delay_way.dart';

part 'delay_person.g.dart';

@JsonSerializable()
class DelayPerson {
  const DelayPerson({
    required this.appointmentId,
    required this.name,
    required this.startsAt,
    required this.way,
  });

  factory DelayPerson.fromJson(Map<String, Object?> json) =>
      _$DelayPersonFromJson(json);

  final String appointmentId;
  @JsonKey(includeIfNull: true)
  final String? name;
  final DateTime startsAt;
  final DelayWay way;

  Map<String, Object?> toJson() => _$DelayPersonToJson(this);
}
