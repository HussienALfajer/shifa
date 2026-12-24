// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'prescription_draft.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrescriptionDraft _$PrescriptionDraftFromJson(Map<String, dynamic> json) =>
    PrescriptionDraft(
      id: json['id'] as String,
      lineCount: (json['lineCount'] as num).toInt(),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$PrescriptionDraftToJson(PrescriptionDraft instance) =>
    <String, dynamic>{
      'id': instance.id,
      'lineCount': instance.lineCount,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };
