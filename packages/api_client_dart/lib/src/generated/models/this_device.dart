// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'device_battery.dart';
import 'device_channel.dart';
import 'device_permission.dart';

part 'this_device.g.dart';

@JsonSerializable()
class ThisDevice {
  const ThisDevice({
    required this.battery,
    required this.channel,
    required this.id,
    required this.lastReceiptAt,
    required this.leaveNow,
    required this.liveTurn,
    required this.permission,
    required this.reachable,
  });

  factory ThisDevice.fromJson(Map<String, Object?> json) =>
      _$ThisDeviceFromJson(json);

  final DeviceBattery battery;
  final DeviceChannel channel;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? lastReceiptAt;
  final bool leaveNow;
  final bool liveTurn;
  final DevicePermission permission;
  final bool reachable;

  Map<String, Object?> toJson() => _$ThisDeviceToJson(this);
}
