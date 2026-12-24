// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'delay_call.g.dart';

@JsonSerializable()
class DelayCall {
  const DelayCall({
    required this.appointmentId,
    required this.name,
    required this.phone,
    required this.startsAt,
  });

  factory DelayCall.fromJson(Map<String, Object?> json) =>
      _$DelayCallFromJson(json);

  final String appointmentId;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final DateTime startsAt;

  Map<String, Object?> toJson() => _$DelayCallToJson(this);
}
