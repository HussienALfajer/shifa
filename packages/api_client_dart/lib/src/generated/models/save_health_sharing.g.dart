// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_health_sharing.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveHealthSharing _$SaveHealthSharingFromJson(Map<String, dynamic> json) =>
    SaveHealthSharing(
      clinicId: json['clinicId'] as String,
      commandId: json['commandId'] as String,
      onValue: json['on'] as bool,
    );

Map<String, dynamic> _$SaveHealthSharingToJson(SaveHealthSharing instance) =>
    <String, dynamic>{
      'clinicId': instance.clinicId,
      'commandId': instance.commandId,
      'on': instance.onValue,
    };
