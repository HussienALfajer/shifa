// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_rows.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceRows _$ServiceRowsFromJson(Map<String, dynamic> json) => ServiceRows(
  items: (json['items'] as List<dynamic>)
      .map((e) => Service.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ServiceRowsToJson(ServiceRows instance) =>
    <String, dynamic>{'items': instance.items};
