// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_prescription.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitPrescription _$VisitPrescriptionFromJson(Map<String, dynamic> json) =>
    VisitPrescription(
      document: json['document'] == null
          ? null
          : DocumentHead.fromJson(json['document'] as Map<String, dynamic>),
      draft: json['draft'] == null
          ? null
          : PrescriptionDraft.fromJson(json['draft'] as Map<String, dynamic>),
      drugs: (json['drugs'] as List<dynamic>).map((e) => e as String).toList(),
    );

Map<String, dynamic> _$VisitPrescriptionToJson(VisitPrescription instance) =>
    <String, dynamic>{
      'document': instance.document,
      'draft': instance.draft,
      'drugs': instance.drugs,
    };
