// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'my_device.g.dart';

@JsonSerializable()
class MyDevice {
  const MyDevice({
    required this.current,
    required this.id,
    required this.lastUsedAt,
    required this.model,
  });

  factory MyDevice.fromJson(Map<String, Object?> json) =>
      _$MyDeviceFromJson(json);

  final bool current;
  final String id;
  final DateTime lastUsedAt;
  @JsonKey(includeIfNull: true)
  final String? model;

  Map<String, Object?> toJson() => _$MyDeviceToJson(this);
}
