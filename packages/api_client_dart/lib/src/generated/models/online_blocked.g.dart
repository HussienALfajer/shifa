// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_blocked.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineBlocked _$OnlineBlockedFromJson(Map<String, dynamic> json) =>
    OnlineBlocked(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
    );

Map<String, dynamic> _$OnlineBlockedToJson(OnlineBlocked instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
    };
