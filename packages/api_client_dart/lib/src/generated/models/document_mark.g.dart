// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_mark.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentMark _$DocumentMarkFromJson(Map<String, dynamic> json) => DocumentMark(
  cancelledAt: json['cancelledAt'] == null
      ? null
      : DateTime.parse(json['cancelledAt'] as String),
  kind: $enumDecode(_$DocumentMarkKindEnumMap, json['kind']),
  printedAt: json['printedAt'] == null
      ? null
      : DateTime.parse(json['printedAt'] as String),
  withdrawnOn: json['withdrawnOn'] as String?,
);

Map<String, dynamic> _$DocumentMarkToJson(DocumentMark instance) =>
    <String, dynamic>{
      'cancelledAt': instance.cancelledAt?.toIso8601String(),
      'kind': instance.kind,
      'printedAt': instance.printedAt?.toIso8601String(),
      'withdrawnOn': instance.withdrawnOn,
    };

const _$DocumentMarkKindEnumMap = {
  DocumentMarkKind.copy: 'copy',
  DocumentMarkKind.cancelled: 'cancelled',
  DocumentMarkKind.over: 'over',
  DocumentMarkKind.withdrawn: 'withdrawn',
};
