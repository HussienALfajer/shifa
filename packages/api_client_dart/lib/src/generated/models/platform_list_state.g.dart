// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_list_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformListState _$PlatformListStateFromJson(Map<String, dynamic> json) =>
    PlatformListState(
      state: $enumDecode(_$PlatformListVisibilityEnumMap, json['state']),
      version: json['version'] as String?,
    );

Map<String, dynamic> _$PlatformListStateToJson(PlatformListState instance) =>
    <String, dynamic>{'state': instance.state, 'version': instance.version};

const _$PlatformListVisibilityEnumMap = {
  PlatformListVisibility.live: 'live',
  PlatformListVisibility.hidden: 'hidden',
};
