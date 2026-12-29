// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'teeth_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TeethPreview _$TeethPreviewFromJson(Map<String, dynamic> json) => TeethPreview(
  images: json['images'] == null
      ? null
      : PageImages.fromJson(json['images'] as Map<String, dynamic>),
  page: PageData.fromJson(json['page'] as Map<String, dynamic>),
  signing: SigningOffer.fromJson(json['signing'] as Map<String, dynamic>),
  versions: (json['versions'] as List<dynamic>)
      .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$TeethPreviewToJson(TeethPreview instance) =>
    <String, dynamic>{
      'images': instance.images,
      'page': instance.page,
      'signing': instance.signing,
      'versions': instance.versions,
    };
