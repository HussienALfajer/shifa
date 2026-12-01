// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'register_device_request.g.dart';

@JsonSerializable()
class RegisterDeviceRequest {
  const RegisterDeviceRequest({required this.label, this.deviceId});

  factory RegisterDeviceRequest.fromJson(Map<String, Object?> json) =>
      _$RegisterDeviceRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? deviceId;
  final String label;

  Map<String, Object?> toJson() => _$RegisterDeviceRequestToJson(this);
}
