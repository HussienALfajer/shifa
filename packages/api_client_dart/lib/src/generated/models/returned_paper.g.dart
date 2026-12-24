// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'returned_paper.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReturnedPaper _$ReturnedPaperFromJson(Map<String, dynamic> json) =>
    ReturnedPaper(
      kind: $enumDecode(_$PaperKindEnumMap, json['kind']),
      note: json['note'] as String,
    );

Map<String, dynamic> _$ReturnedPaperToJson(ReturnedPaper instance) =>
    <String, dynamic>{'kind': instance.kind, 'note': instance.note};

const _$PaperKindEnumMap = {
  PaperKind.identity: 'identity',
  PaperKind.degree: 'degree',
  PaperKind.licence: 'licence',
};
