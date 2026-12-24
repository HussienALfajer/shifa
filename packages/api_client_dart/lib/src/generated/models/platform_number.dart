// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_number_state.dart';
import 'platform_number_today.dart';

part 'platform_number.g.dart';

@JsonSerializable()
class PlatformNumber {
  const PlatformNumber({
    required this.lastSeenAt,
    required this.phoneMasked,
    required this.state,
    required this.today,
  });

  factory PlatformNumber.fromJson(Map<String, Object?> json) =>
      _$PlatformNumberFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? lastSeenAt;
  @JsonKey(includeIfNull: true)
  final String? phoneMasked;
  final PlatformNumberState state;
  final PlatformNumberToday today;

  Map<String, Object?> toJson() => _$PlatformNumberToJson(this);
}
