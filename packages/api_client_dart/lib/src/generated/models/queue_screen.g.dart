// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_screen.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueScreen _$QueueScreenFromJson(Map<String, dynamic> json) => QueueScreen(
  branchId: json['branchId'] as String,
  deviceKind: $enumDecodeNullable(
    _$ScreenDeviceKindEnumMap,
    json['deviceKind'],
  ),
  id: json['id'] as String,
  lastCall: json['lastCall'] == null
      ? null
      : QueueScreenCall.fromJson(json['lastCall'] as Map<String, dynamic>),
  lastSeenAt: json['lastSeenAt'] == null
      ? null
      : DateTime.parse(json['lastSeenAt'] as String),
  members: (json['members'] as List<dynamic>)
      .map((e) => ScreenItemRef.fromJson(e as Map<String, dynamic>))
      .toList(),
  name: json['name'] as String,
  pairedAt: json['pairedAt'] == null
      ? null
      : DateTime.parse(json['pairedAt'] as String),
  rooms: (json['rooms'] as List<dynamic>)
      .map((e) => ScreenItemRef.fromJson(e as Map<String, dynamic>))
      .toList(),
  showBy: $enumDecode(_$ScreenShowByEnumMap, json['showBy']),
  sound: SoundState.fromJson(json['sound'] as Map<String, dynamic>),
  status: $enumDecode(_$ScreenListStatusEnumMap, json['status']),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$QueueScreenToJson(QueueScreen instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'deviceKind': instance.deviceKind,
      'id': instance.id,
      'lastCall': instance.lastCall,
      'lastSeenAt': instance.lastSeenAt?.toIso8601String(),
      'members': instance.members,
      'name': instance.name,
      'pairedAt': instance.pairedAt?.toIso8601String(),
      'rooms': instance.rooms,
      'showBy': instance.showBy,
      'sound': instance.sound,
      'status': instance.status,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$ScreenDeviceKindEnumMap = {
  ScreenDeviceKind.androidTv: 'android_tv',
  ScreenDeviceKind.fullyKiosk: 'fully_kiosk',
  ScreenDeviceKind.browser: 'browser',
  ScreenDeviceKind.other: 'other',
};

const _$ScreenShowByEnumMap = {
  ScreenShowBy.doctor: 'doctor',
  ScreenShowBy.room: 'room',
};

const _$ScreenListStatusEnumMap = {
  ScreenListStatus.online: 'online',
  ScreenListStatus.polling: 'polling',
  ScreenListStatus.offline: 'offline',
  ScreenListStatus.unpaired: 'unpaired',
};
