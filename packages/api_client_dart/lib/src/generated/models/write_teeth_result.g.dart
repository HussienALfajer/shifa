// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'write_teeth_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WriteTeethResult _$WriteTeethResultFromJson(Map<String, dynamic> json) =>
    WriteTeethResult(
      applied: (json['applied'] as List<dynamic>)
          .map((e) => AppliedToothCommand.fromJson(e as Map<String, dynamic>))
          .toList(),
      mouth: MouthPart.fromJson(json['mouth'] as Map<String, dynamic>),
      refused: (json['refused'] as List<dynamic>)
          .map((e) => RefusedToothCommand.fromJson(e as Map<String, dynamic>))
          .toList(),
      visit: ToothWriteVisit.fromJson(json['visit'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$WriteTeethResultToJson(WriteTeethResult instance) =>
    <String, dynamic>{
      'applied': instance.applied,
      'mouth': instance.mouth,
      'refused': instance.refused,
      'visit': instance.visit,
    };
