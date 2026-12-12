// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServicePage _$ServicePageFromJson(Map<String, dynamic> json) => ServicePage(
  items: (json['items'] as List<dynamic>)
      .map((e) => Service.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextCursor: json['nextCursor'] as String?,
  total: (json['total'] as num).toInt(),
);

Map<String, dynamic> _$ServicePageToJson(ServicePage instance) =>
    <String, dynamic>{
      'items': instance.items,
      'nextCursor': instance.nextCursor,
      'total': instance.total,
    };
