// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_notices.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportNotices _$ClinicExportNoticesFromJson(Map<String, dynamic> json) =>
    ClinicExportNotices(
      items: (json['items'] as List<dynamic>)
          .map((e) => ClinicExportNotice.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ClinicExportNoticesToJson(
  ClinicExportNotices instance,
) => <String, dynamic>{'items': instance.items};
