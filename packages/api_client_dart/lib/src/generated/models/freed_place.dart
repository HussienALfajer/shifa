// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'freed_place.g.dart';

@JsonSerializable()
class FreedPlace {
  const FreedPlace({
    required this.doctorId,
    required this.minutes,
    required this.startsAt,
  });

  factory FreedPlace.fromJson(Map<String, Object?> json) =>
      _$FreedPlaceFromJson(json);

  final String doctorId;
  final int minutes;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$FreedPlaceToJson(this);
}
