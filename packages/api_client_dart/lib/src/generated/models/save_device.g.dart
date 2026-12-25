// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_device.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveDevice _$SaveDeviceFromJson(Map<String, dynamic> json) => SaveDevice(
  appVersion: json['appVersion'] as String,
  battery: $enumDecode(_$DeviceBatteryEnumMap, json['battery']),
  brand: json['brand'] as String?,
  channel: $enumDecode(_$DeviceChannelEnumMap, json['channel']),
  leaveNow: json['leaveNow'] as bool,
  liveTurn: json['liveTurn'] as bool,
  model: json['model'] as String?,
  permission: $enumDecode(_$DevicePermissionEnumMap, json['permission']),
  pushToken: json['pushToken'] as String?,
  sdk: (json['sdk'] as num?)?.toInt(),
);

Map<String, dynamic> _$SaveDeviceToJson(SaveDevice instance) =>
    <String, dynamic>{
      'appVersion': instance.appVersion,
      'battery': instance.battery,
      'brand': instance.brand,
      'channel': instance.channel,
      'leaveNow': instance.leaveNow,
      'liveTurn': instance.liveTurn,
      'model': instance.model,
      'permission': instance.permission,
      'pushToken': instance.pushToken,
      'sdk': instance.sdk,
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
