// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'page_images.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PageImages _$PageImagesFromJson(Map<String, dynamic> json) => PageImages(
  logo: json['logo'] as PrintImageUrl?,
  signature: json['signature'] as PrintImageUrl?,
  stamp: json['stamp'] as PrintImageUrl?,
);

Map<String, dynamic> _$PageImagesToJson(PageImages instance) =>
    <String, dynamic>{
      'logo': instance.logo,
      'signature': instance.signature,
      'stamp': instance.stamp,
    };
