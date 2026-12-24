// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_start.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportStart _$ClinicExportStartFromJson(Map<String, dynamic> json) =>
    ClinicExportStart(
      archivePassword: json['archivePassword'] as ArchivePassword,
      code: json['code'] as String,
      commandId: json['commandId'] as String,
      password: json['password'] as String,
      withFiles: json['withFiles'] as bool,
    );

Map<String, dynamic> _$ClinicExportStartToJson(ClinicExportStart instance) =>
    <String, dynamic>{
      'archivePassword': instance.archivePassword,
      'code': instance.code,
      'commandId': instance.commandId,
      'password': instance.password,
      'withFiles': instance.withFiles,
    };
