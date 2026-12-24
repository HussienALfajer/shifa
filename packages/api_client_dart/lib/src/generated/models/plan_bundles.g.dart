// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_bundles.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanBundles _$PlanBundlesFromJson(Map<String, dynamic> json) => PlanBundles(
  items: (json['items'] as List<dynamic>)
      .map((e) => PlanBundle.fromJson(e as Map<String, dynamic>))
      .toList(),
  limit: (json['limit'] as num).toInt(),
);

Map<String, dynamic> _$PlanBundlesToJson(PlanBundles instance) =>
    <String, dynamic>{'items': instance.items, 'limit': instance.limit};
