// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offer_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfferPreview _$OfferPreviewFromJson(Map<String, dynamic> json) => OfferPreview(
  images: json['images'] == null
      ? null
      : PageImages.fromJson(json['images'] as Map<String, dynamic>),
  page: PageData.fromJson(json['page'] as Map<String, dynamic>),
);

Map<String, dynamic> _$OfferPreviewToJson(OfferPreview instance) =>
    <String, dynamic>{'images': instance.images, 'page': instance.page};
