// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_printed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentPrinted _$DocumentPrintedFromJson(Map<String, dynamic> json) =>
    DocumentPrinted(
      count: (json['count'] as num).toInt(),
      firstAt: DateTime.parse(json['firstAt'] as String),
    );

Map<String, dynamic> _$DocumentPrintedToJson(DocumentPrinted instance) =>
    <String, dynamic>{
      'count': instance.count,
      'firstAt': instance.firstAt.toIso8601String(),
    };
