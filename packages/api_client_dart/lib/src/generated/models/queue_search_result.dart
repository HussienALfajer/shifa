// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_search_item.dart';

part 'queue_search_result.g.dart';

@JsonSerializable()
class QueueSearchResult {
  const QueueSearchResult({required this.items});

  factory QueueSearchResult.fromJson(Map<String, Object?> json) =>
      _$QueueSearchResultFromJson(json);

  final List<QueueSearchItem> items;

  Map<String, Object?> toJson() => _$QueueSearchResultToJson(this);
}
