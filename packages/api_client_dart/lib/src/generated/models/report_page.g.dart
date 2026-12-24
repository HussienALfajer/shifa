// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportPage _$ReportPageFromJson(Map<String, dynamic> json) => ReportPage(
  alerts: (json['alerts'] as List<dynamic>)
      .map((e) => AlertChip.fromJson(e as Map<String, dynamic>))
      .toList(),
  images: json['images'] == null
      ? null
      : PageImages.fromJson(json['images'] as Map<String, dynamic>),
  page: PageData.fromJson(json['page'] as Map<String, dynamic>),
  patient: PatientHead.fromJson(json['patient'] as Map<String, dynamic>),
  report: ReportDraft.fromJson(json['report'] as Map<String, dynamic>),
  signing: SigningOffer.fromJson(json['signing'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReportPageToJson(ReportPage instance) =>
    <String, dynamic>{
      'alerts': instance.alerts,
      'images': instance.images,
      'page': instance.page,
      'patient': instance.patient,
      'report': instance.report,
      'signing': instance.signing,
    };
