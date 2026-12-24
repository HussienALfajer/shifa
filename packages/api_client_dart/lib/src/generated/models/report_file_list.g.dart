// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_file_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportFileList _$ReportFileListFromJson(Map<String, dynamic> json) =>
    ReportFileList(
      items: (json['items'] as List<dynamic>)
          .map((e) => ReportFile.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ReportFileListToJson(ReportFileList instance) =>
    <String, dynamic>{'items': instance.items};
