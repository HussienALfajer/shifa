// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'prescription_content.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrescriptionContent _$PrescriptionContentFromJson(Map<String, dynamic> json) =>
    PrescriptionContent(
      advice: json['advice'] as String?,
      lines: (json['lines'] as List<dynamic>)
          .map((e) => RxLineContent.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PrescriptionContentToJson(
  PrescriptionContent instance,
) => <String, dynamic>{'advice': instance.advice, 'lines': instance.lines};
