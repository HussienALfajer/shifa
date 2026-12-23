// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vitals_saved.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalsSaved _$VitalsSavedFromJson(Map<String, dynamic> json) => VitalsSaved(
  setValue: VitalsSet.fromJson(json['set'] as Map<String, dynamic>),
  visitId: json['visitId'] as String,
);

Map<String, dynamic> _$VitalsSavedToJson(VitalsSaved instance) =>
    <String, dynamic>{'set': instance.setValue, 'visitId': instance.visitId};
