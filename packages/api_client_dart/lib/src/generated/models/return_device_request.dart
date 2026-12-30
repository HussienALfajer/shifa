// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'return_device_request.g.dart';

@JsonSerializable()
class ReturnDeviceRequest {
  const ReturnDeviceRequest({required this.password});

  factory ReturnDeviceRequest.fromJson(Map<String, Object?> json) =>
      _$ReturnDeviceRequestFromJson(json);

  final String password;

  Map<String, Object?> toJson() => _$ReturnDeviceRequestToJson(this);
}
