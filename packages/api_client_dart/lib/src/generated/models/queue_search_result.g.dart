// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_search_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueSearchResult _$QueueSearchResultFromJson(Map<String, dynamic> json) =>
    QueueSearchResult(
      items: (json['items'] as List<dynamic>)
          .map((e) => QueueSearchItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$QueueSearchResultToJson(QueueSearchResult instance) =>
    <String, dynamic>{'items': instance.items};
