// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_number.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformNumber _$PlatformNumberFromJson(Map<String, dynamic> json) =>
    PlatformNumber(
      lastSeenAt: json['lastSeenAt'] == null
          ? null
          : DateTime.parse(json['lastSeenAt'] as String),
      phoneMasked: json['phoneMasked'] as String?,
      state: $enumDecode(_$PlatformNumberStateEnumMap, json['state']),
      today: PlatformNumberToday.fromJson(
        json['today'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$PlatformNumberToJson(PlatformNumber instance) =>
    <String, dynamic>{
      'lastSeenAt': instance.lastSeenAt?.toIso8601String(),
      'phoneMasked': instance.phoneMasked,
      'state': instance.state,
      'today': instance.today,
    };

const _$PlatformNumberStateEnumMap = {
  PlatformNumberState.notLinked: 'not_linked',
  PlatformNumberState.scanning: 'scanning',
  PlatformNumberState.linking: 'linking',
  PlatformNumberState.linked: 'linked',
  PlatformNumberState.unlinkedByPhone: 'unlinked_by_phone',
  PlatformNumberState.gatewayDown: 'gateway_down',
};
