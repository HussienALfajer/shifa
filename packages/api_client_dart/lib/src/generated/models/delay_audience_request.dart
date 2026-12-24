// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'delay_audience_request.g.dart';

@JsonSerializable()
class DelayAudienceRequest {
  const DelayAudienceRequest({required this.minutes});

  factory DelayAudienceRequest.fromJson(Map<String, Object?> json) =>
      _$DelayAudienceRequestFromJson(json);

  final int minutes;

  Map<String, Object?> toJson() => _$DelayAudienceRequestToJson(this);
}
