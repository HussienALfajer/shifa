// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'device_ref.g.dart';

@JsonSerializable()
class DeviceRef {
  const DeviceRef({required this.deviceId, required this.label});

  factory DeviceRef.fromJson(Map<String, Object?> json) =>
      _$DeviceRefFromJson(json);

  final String deviceId;
  final String label;

  Map<String, Object?> toJson() => _$DeviceRefToJson(this);
}
