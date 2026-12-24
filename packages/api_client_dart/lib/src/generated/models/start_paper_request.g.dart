// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'start_paper_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StartPaperRequest _$StartPaperRequestFromJson(Map<String, dynamic> json) =>
    StartPaperRequest(
      kind: $enumDecode(_$PaperKindEnumMap, json['kind']),
      sha256: json['sha256'] as String,
      size: (json['size'] as num).toInt(),
      type: json['type'] as String,
    );

Map<String, dynamic> _$StartPaperRequestToJson(StartPaperRequest instance) =>
    <String, dynamic>{
      'kind': instance.kind,
      'sha256': instance.sha256,
      'size': instance.size,
      'type': instance.type,
    };

const _$PaperKindEnumMap = {
  PaperKind.identity: 'identity',
  PaperKind.degree: 'degree',
  PaperKind.licence: 'licence',
};
