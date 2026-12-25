// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'online_hold.g.dart';

@JsonSerializable()
class OnlineHold {
  const OnlineHold({
    required this.doctorId,
    required this.endsAt,
    required this.startsAt,
    required this.until,
  });

  factory OnlineHold.fromJson(Map<String, Object?> json) =>
      _$OnlineHoldFromJson(json);

  final String doctorId;
  @JsonKey(includeIfNull: true)
  final DateTime? endsAt;
  final DateTime startsAt;
  final DateTime until;

  Map<String, Object?> toJson() => _$OnlineHoldToJson(this);
}
