// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_remap_number.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineRemapNumber _$OfflineRemapNumberFromJson(Map<String, dynamic> json) =>
    OfflineRemapNumber(
      from: (json['from'] as num).toInt(),
      to: (json['to'] as num).toInt(),
    );

Map<String, dynamic> _$OfflineRemapNumberToJson(OfflineRemapNumber instance) =>
    <String, dynamic>{'from': instance.from, 'to': instance.to};
