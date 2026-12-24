// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'printed_document.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrintedDocument _$PrintedDocumentFromJson(Map<String, dynamic> json) =>
    PrintedDocument(
      images: PageImages.fromJson(json['images'] as Map<String, dynamic>),
      page: PageData.fromJson(json['page'] as Map<String, dynamic>),
      printedAt: DateTime.parse(json['printedAt'] as String),
    );

Map<String, dynamic> _$PrintedDocumentToJson(PrintedDocument instance) =>
    <String, dynamic>{
      'images': instance.images,
      'page': instance.page,
      'printedAt': instance.printedAt.toIso8601String(),
    };
