// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_print.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentPrint _$ConsentPrintFromJson(Map<String, dynamic> json) => ConsentPrint(
  images: json['images'] == null
      ? null
      : PageImages.fromJson(json['images'] as Map<String, dynamic>),
  page: PageData.fromJson(json['page'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ConsentPrintToJson(ConsentPrint instance) =>
    <String, dynamic>{'images': instance.images, 'page': instance.page};
