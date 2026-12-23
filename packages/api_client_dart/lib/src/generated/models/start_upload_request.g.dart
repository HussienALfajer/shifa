// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'start_upload_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StartUploadRequest _$StartUploadRequestFromJson(Map<String, dynamic> json) =>
    StartUploadRequest(
      declaredMime: json['declaredMime'] as String,
      purpose: $enumDecode(_$FilePurposeEnumMap, json['purpose']),
      sha256: json['sha256'] as String,
      size: (json['size'] as num).toInt(),
      fileName: json['fileName'] as String?,
      patientId: json['patientId'] as String?,
    );

Map<String, dynamic> _$StartUploadRequestToJson(StartUploadRequest instance) =>
    <String, dynamic>{
      'declaredMime': instance.declaredMime,
      'fileName': ?instance.fileName,
      'patientId': ?instance.patientId,
      'purpose': instance.purpose,
      'sha256': instance.sha256,
      'size': instance.size,
    };

const _$FilePurposeEnumMap = {
  FilePurpose.attachment: 'attachment',
  FilePurpose.expensePhoto: 'expense_photo',
  FilePurpose.logo: 'logo',
  FilePurpose.signature: 'signature',
  FilePurpose.stamp: 'stamp',
};
