// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'prescription_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrescriptionPreview _$PrescriptionPreviewFromJson(Map<String, dynamic> json) =>
    PrescriptionPreview(
      diagnoses: (json['diagnoses'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      images: json['images'] == null
          ? null
          : PageImages.fromJson(json['images'] as Map<String, dynamic>),
      incomplete: (json['incomplete'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      page: PageData.fromJson(json['page'] as Map<String, dynamic>),
      safety: SafetySummary.fromJson(json['safety'] as Map<String, dynamic>),
      signing: SigningOffer.fromJson(json['signing'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PrescriptionPreviewToJson(
  PrescriptionPreview instance,
) => <String, dynamic>{
  'diagnoses': instance.diagnoses,
  'images': instance.images,
  'incomplete': instance.incomplete,
  'page': instance.page,
  'safety': instance.safety,
  'signing': instance.signing,
};
