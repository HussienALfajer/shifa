// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'platform_number_today.g.dart';

@JsonSerializable()
class PlatformNumberToday {
  const PlatformNumberToday({
    required this.hidden,
    required this.incomplete,
    required this.verified,
  });

  factory PlatformNumberToday.fromJson(Map<String, Object?> json) =>
      _$PlatformNumberTodayFromJson(json);

  final int hidden;
  final int incomplete;
  final int verified;

  Map<String, Object?> toJson() => _$PlatformNumberTodayToJson(this);
}
