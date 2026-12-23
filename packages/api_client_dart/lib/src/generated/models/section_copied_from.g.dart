// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'section_copied_from.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SectionCopiedFrom _$SectionCopiedFromFromJson(Map<String, dynamic> json) =>
    SectionCopiedFrom(
      doctorName: json['doctorName'] as String,
      signedAt: DateTime.parse(json['signedAt'] as String),
      visitId: json['visitId'] as String,
    );

Map<String, dynamic> _$SectionCopiedFromToJson(SectionCopiedFrom instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'signedAt': instance.signedAt.toIso8601String(),
      'visitId': instance.visitId,
    };
