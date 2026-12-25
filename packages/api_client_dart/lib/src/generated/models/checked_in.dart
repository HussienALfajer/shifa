// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'checked_in.g.dart';

@JsonSerializable()
class CheckedIn {
  const CheckedIn({
    required this.appointmentId,
    required this.at,
    required this.number,
  });

  factory CheckedIn.fromJson(Map<String, Object?> json) =>
      _$CheckedInFromJson(json);

  final String appointmentId;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final int? number;

  Map<String, Object?> toJson() => _$CheckedInToJson(this);
}
