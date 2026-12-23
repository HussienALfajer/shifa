// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_wordings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportWordings _$ReportWordingsFromJson(Map<String, dynamic> json) =>
    ReportWordings(
      items: (json['items'] as List<dynamic>)
          .map((e) => ReportWording.fromJson(e as Map<String, dynamic>))
          .toList(),
      listState: PlatformListState.fromJson(
        json['listState'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$ReportWordingsToJson(ReportWordings instance) =>
    <String, dynamic>{'items': instance.items, 'listState': instance.listState};
