// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_view.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentView _$DocumentViewFromJson(Map<String, dynamic> json) => DocumentView(
  document: DocumentHead.fromJson(json['document'] as Map<String, dynamic>),
  images: json['images'] == null
      ? null
      : PageImages.fromJson(json['images'] as Map<String, dynamic>),
  medicationsAdded: (json['medicationsAdded'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  page: PageData.fromJson(json['page'] as Map<String, dynamic>),
  patientId: json['patientId'] as String,
  prints: (json['prints'] as List<dynamic>)
      .map((e) => DocumentPrint.fromJson(e as Map<String, dynamic>))
      .toList(),
  release: Release.fromJson(json['release'] as Map<String, dynamic>),
  visitId: json['visitId'] as String?,
);

Map<String, dynamic> _$DocumentViewToJson(DocumentView instance) =>
    <String, dynamic>{
      'document': instance.document,
      'images': instance.images,
      'medicationsAdded': instance.medicationsAdded,
      'page': instance.page,
      'patientId': instance.patientId,
      'prints': instance.prints,
      'release': instance.release,
      'visitId': instance.visitId,
    };
