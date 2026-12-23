// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'signing_previews.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SigningPreviews _$SigningPreviewsFromJson(Map<String, dynamic> json) =>
    SigningPreviews(
      cleaned: json['cleaned'] as String,
      contrast: $enumDecode(_$ImageContrastEnumMap, json['contrast']),
      original: json['original'] as String,
    );

Map<String, dynamic> _$SigningPreviewsToJson(SigningPreviews instance) =>
    <String, dynamic>{
      'cleaned': instance.cleaned,
      'contrast': instance.contrast,
      'original': instance.original,
    };

const _$ImageContrastEnumMap = {
  ImageContrast.ok: 'ok',
  ImageContrast.faint: 'faint',
};
