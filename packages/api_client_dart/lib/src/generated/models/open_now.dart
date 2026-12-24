// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'open_now.g.dart';

@JsonSerializable()
class OpenNow {
  const OpenNow({required this.until});

  factory OpenNow.fromJson(Map<String, Object?> json) =>
      _$OpenNowFromJson(json);

  final DateTime until;

  Map<String, Object?> toJson() => _$OpenNowToJson(this);
}
