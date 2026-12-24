// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_notice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportNotice _$ClinicExportNoticeFromJson(Map<String, dynamic> json) =>
    ClinicExportNotice(
      exportId: json['exportId'] as String,
      startedAt: DateTime.parse(json['startedAt'] as String),
      startedBy: ClinicExportPerson.fromJson(
        json['startedBy'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$ClinicExportNoticeToJson(ClinicExportNotice instance) =>
    <String, dynamic>{
      'exportId': instance.exportId,
      'startedAt': instance.startedAt.toIso8601String(),
      'startedBy': instance.startedBy,
    };
