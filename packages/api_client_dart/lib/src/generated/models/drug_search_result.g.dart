// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'drug_search_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DrugSearchResult _$DrugSearchResultFromJson(Map<String, dynamic> json) =>
    DrugSearchResult(
      items: (json['items'] as List<dynamic>)
          .map((e) => DrugFound.fromJson(e as Map<String, dynamic>))
          .toList(),
      listState: PlatformListState.fromJson(
        json['listState'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$DrugSearchResultToJson(DrugSearchResult instance) =>
    <String, dynamic>{'items': instance.items, 'listState': instance.listState};
