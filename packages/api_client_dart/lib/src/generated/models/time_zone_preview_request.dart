// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'iana_time_zone.dart';

part 'time_zone_preview_request.g.dart';

@JsonSerializable()
class TimeZonePreviewRequest {
  const TimeZonePreviewRequest({required this.timeZone});

  factory TimeZonePreviewRequest.fromJson(Map<String, Object?> json) =>
      _$TimeZonePreviewRequestFromJson(json);

  final IanaTimeZone timeZone;

  Map<String, Object?> toJson() => _$TimeZonePreviewRequestToJson(this);
}
