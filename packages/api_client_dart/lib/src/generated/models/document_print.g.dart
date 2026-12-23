// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_print.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentPrint _$DocumentPrintFromJson(Map<String, dynamic> json) =>
    DocumentPrint(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      copy: json['copy'] as bool,
    );

Map<String, dynamic> _$DocumentPrintToJson(DocumentPrint instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'copy': instance.copy,
    };
