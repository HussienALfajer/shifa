// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentPage _$ConsentPageFromJson(Map<String, dynamic> json) => ConsentPage(
  clinicName: json['clinicName'] as String,
  content: json['content'] == null
      ? null
      : ConsentPageContent.fromJson(json['content'] as Map<String, dynamic>),
  logo: json['logo'] as PrintImageUrl?,
  memberName: json['memberName'] as String,
  number: json['number'] as DocumentNumber?,
  signedAt: json['signedAt'] == null
      ? null
      : DateTime.parse(json['signedAt'] as String),
  state: $enumDecode(_$ConsentPageStateEnumMap, json['state']),
);

Map<String, dynamic> _$ConsentPageToJson(ConsentPage instance) =>
    <String, dynamic>{
      'clinicName': instance.clinicName,
      'content': instance.content,
      'logo': instance.logo,
      'memberName': instance.memberName,
      'number': instance.number,
      'signedAt': instance.signedAt?.toIso8601String(),
      'state': instance.state,
    };

const _$ConsentPageStateEnumMap = {
  ConsentPageState.withPatient: 'with_patient',
  ConsentPageState.signed: 'signed',
  ConsentPageState.left: 'left',
};
