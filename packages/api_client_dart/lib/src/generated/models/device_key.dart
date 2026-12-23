// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'device_key.g.dart';

@JsonSerializable()
class DeviceKey {
  const DeviceKey({
    required this.key,
    required this.tenantId,
    required this.userId,
  });

  factory DeviceKey.fromJson(Map<String, Object?> json) =>
      _$DeviceKeyFromJson(json);

  final String key;
  final String tenantId;
  final String userId;

  Map<String, Object?> toJson() => _$DeviceKeyToJson(this);
}
