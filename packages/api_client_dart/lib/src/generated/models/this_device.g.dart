// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'this_device.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ThisDevice _$ThisDeviceFromJson(Map<String, dynamic> json) => ThisDevice(
  battery: $enumDecode(_$DeviceBatteryEnumMap, json['battery']),
  channel: $enumDecode(_$DeviceChannelEnumMap, json['channel']),
  id: json['id'] as String,
  lastReceiptAt: json['lastReceiptAt'] == null
      ? null
      : DateTime.parse(json['lastReceiptAt'] as String),
  leaveNow: json['leaveNow'] as bool,
  liveTurn: json['liveTurn'] as bool,
  permission: $enumDecode(_$DevicePermissionEnumMap, json['permission']),
  reachable: json['reachable'] as bool,
);

Map<String, dynamic> _$ThisDeviceToJson(ThisDevice instance) =>
    <String, dynamic>{
      'battery': instance.battery,
      'channel': instance.channel,
      'id': instance.id,
      'lastReceiptAt': instance.lastReceiptAt?.toIso8601String(),
      'leaveNow': instance.leaveNow,
      'liveTurn': instance.liveTurn,
      'permission': instance.permission,
      'reachable': instance.reachable,
    };

const _$DeviceBatteryEnumMap = {
  DeviceBattery.free: 'free',
  DeviceBattery.restricted: 'restricted',
  DeviceBattery.unknown: 'unknown',
};

const _$DeviceChannelEnumMap = {
  DeviceChannel.high: 'high',
  DeviceChannel.valueDefault: 'default',
  DeviceChannel.low: 'low',
  DeviceChannel.none: 'none',
};

const _$DevicePermissionEnumMap = {
  DevicePermission.granted: 'granted',
  DevicePermission.denied: 'denied',
  DevicePermission.notAsked: 'not_asked',
};
