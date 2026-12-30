// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_paper.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentPaper _$ConsentPaperFromJson(Map<String, dynamic> json) => ConsentPaper(
  how: $enumDecode(_$ConsentPaperHowEnumMap, json['how']),
  items: (json['items'] as List<dynamic>)
      .map((e) => ConsentTreatment.fromJson(e as Map<String, dynamic>))
      .toList(),
  kind: $enumDecode(_$ConsentKindEnumMap, json['kind']),
  line: json['line'] as String?,
  presentName: json['presentName'] as String?,
  reason: json['reason'] as String?,
  signedAt: json['signedAt'] == null
      ? null
      : DateTime.parse(json['signedAt'] as String),
  signedBy: json['signedBy'] == null
      ? null
      : ConsentSigner.fromJson(json['signedBy'] as Map<String, dynamic>),
  signedOn: json['signedOn'] as String?,
  text: json['text'] == null
      ? null
      : ConsentWords.fromJson(json['text'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ConsentPaperToJson(ConsentPaper instance) =>
    <String, dynamic>{
      'how': instance.how,
      'items': instance.items,
      'kind': instance.kind,
      'line': instance.line,
      'presentName': instance.presentName,
      'reason': instance.reason,
      'signedAt': instance.signedAt?.toIso8601String(),
      'signedBy': instance.signedBy,
      'signedOn': instance.signedOn,
      'text': instance.text,
    };

const _$ConsentPaperHowEnumMap = {
  ConsentPaperHow.blank: 'blank',
  ConsentPaperHow.screen: 'screen',
  ConsentPaperHow.paper: 'paper',
  ConsentPaperHow.refused: 'refused',
};

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};
