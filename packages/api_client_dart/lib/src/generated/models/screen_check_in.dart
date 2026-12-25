// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'screen_check_in.g.dart';

@JsonSerializable()
class ScreenCheckIn {
  const ScreenCheckIn({required this.code, required this.qr});

  factory ScreenCheckIn.fromJson(Map<String, Object?> json) =>
      _$ScreenCheckInFromJson(json);

  final String code;
  final String qr;

  Map<String, Object?> toJson() => _$ScreenCheckInToJson(this);
}
