// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'device_battery.dart';
import 'device_channel.dart';
import 'device_permission.dart';

part 'save_device.g.dart';

@JsonSerializable()
class SaveDevice {
  const SaveDevice({
    required this.appVersion,
    required this.battery,
    required this.brand,
    required this.channel,
    required this.leaveNow,
    required this.liveTurn,
    required this.model,
    required this.permission,
    required this.pushToken,
    required this.sdk,
  });

  factory SaveDevice.fromJson(Map<String, Object?> json) =>
      _$SaveDeviceFromJson(json);

  final String appVersion;
  final DeviceBattery battery;
  @JsonKey(includeIfNull: true)
  final String? brand;
  final DeviceChannel channel;
  final bool leaveNow;
  final bool liveTurn;
  @JsonKey(includeIfNull: true)
  final String? model;
  final DevicePermission permission;
  @JsonKey(includeIfNull: true)
  final String? pushToken;
  @JsonKey(includeIfNull: true)
  final int? sdk;

  Map<String, Object?> toJson() => _$SaveDeviceToJson(this);
}
