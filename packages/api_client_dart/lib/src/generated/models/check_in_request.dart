// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'check_in_request.g.dart';

@JsonSerializable()
class CheckInRequest {
  const CheckInRequest({
    required this.code,
    required this.commandId,
    this.appointmentIds,
  });

  factory CheckInRequest.fromJson(Map<String, Object?> json) =>
      _$CheckInRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final List<String>? appointmentIds;
  final String code;
  final String commandId;

  Map<String, Object?> toJson() => _$CheckInRequestToJson(this);
}
