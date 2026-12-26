// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merge_dropped_field.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MergeDroppedField _$MergeDroppedFieldFromJson(Map<String, dynamic> json) =>
    MergeDroppedField(
      keep: PatientChartField.fromJson(json['keep'] as Map<String, dynamic>),
      other: PatientChartField.fromJson(json['other'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$MergeDroppedFieldToJson(MergeDroppedField instance) =>
    <String, dynamic>{'keep': instance.keep, 'other': instance.other};
