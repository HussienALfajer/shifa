// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vitals_set.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalsSet _$VitalsSetFromJson(Map<String, dynamic> json) => VitalsSet(
  bmi: json['bmi'] == null
      ? null
      : VitalBmi.fromJson(json['bmi'] as Map<String, dynamic>),
  id: json['id'] as String,
  marks: VitalMarks.fromJson(json['marks'] as Map<String, dynamic>),
  rangeSet: VitalRangeSetRef.fromJson(json['rangeSet'] as Map<String, dynamic>),
  recordedBy: VitalRecorder.fromJson(
    json['recordedBy'] as Map<String, dynamic>,
  ),
  syncedLate: json['syncedLate'] as bool,
  takenAt: DateTime.parse(json['takenAt'] as String),
  values: VitalValues.fromJson(json['values'] as Map<String, dynamic>),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$VitalsSetToJson(VitalsSet instance) => <String, dynamic>{
  'bmi': instance.bmi,
  'id': instance.id,
  'marks': instance.marks,
  'rangeSet': instance.rangeSet,
  'recordedBy': instance.recordedBy,
  'syncedLate': instance.syncedLate,
  'takenAt': instance.takenAt.toIso8601String(),
  'values': instance.values,
  'version': instance.version,
};
