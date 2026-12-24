// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_clinic_messaging.g.dart';

@JsonSerializable()
class StopClinicMessaging {
  const StopClinicMessaging({
    required this.commandId,
    required this.expectVersion,
    required this.reason,
    required this.stopped,
  });

  factory StopClinicMessaging.fromJson(Map<String, Object?> json) =>
      _$StopClinicMessagingFromJson(json);

  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final String? reason;
  final bool stopped;

  Map<String, Object?> toJson() => _$StopClinicMessagingToJson(this);
}
