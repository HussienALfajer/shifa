// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'late_arrival.g.dart';

@JsonSerializable()
class LateArrival {
  const LateArrival({required this.minutes});

  factory LateArrival.fromJson(Map<String, Object?> json) =>
      _$LateArrivalFromJson(json);

  final int minutes;

  Map<String, Object?> toJson() => _$LateArrivalToJson(this);
}
