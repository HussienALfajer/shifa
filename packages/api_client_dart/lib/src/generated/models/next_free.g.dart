// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'next_free.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NextFree _$NextFreeFromJson(Map<String, dynamic> json) => NextFree(
  kind: $enumDecode(_$NextFreeKindEnumMap, json['kind']),
  date: json['date'] as PublicDay?,
  expectedAt: json['expectedAt'] == null
      ? null
      : DateTime.parse(json['expectedAt'] as String),
  nextNumber: (json['nextNumber'] as num?)?.toInt(),
  now: (json['now'] as num?)?.toInt(),
  openUntil: json['openUntil'] == null
      ? null
      : DateTime.parse(json['openUntil'] as String),
  opensAt: json['opensAt'] == null
      ? null
      : DateTime.parse(json['opensAt'] as String),
  searchedUntil: json['searchedUntil'] as PublicDay?,
  shiftId: json['shiftId'] as WallTime?,
  startsAt: json['startsAt'] == null
      ? null
      : DateTime.parse(json['startsAt'] as String),
);

Map<String, dynamic> _$NextFreeToJson(NextFree instance) => <String, dynamic>{
  'date': ?instance.date,
  'expectedAt': ?instance.expectedAt?.toIso8601String(),
  'kind': instance.kind,
  'nextNumber': ?instance.nextNumber,
  'now': ?instance.now,
  'openUntil': ?instance.openUntil?.toIso8601String(),
  'opensAt': ?instance.opensAt?.toIso8601String(),
  'searchedUntil': ?instance.searchedUntil,
  'shiftId': ?instance.shiftId,
  'startsAt': ?instance.startsAt?.toIso8601String(),
};

const _$NextFreeKindEnumMap = {
  NextFreeKind.slot: 'slot',
  NextFreeKind.queue: 'queue',
  NextFreeKind.full: 'full',
  NextFreeKind.none: 'none',
};
