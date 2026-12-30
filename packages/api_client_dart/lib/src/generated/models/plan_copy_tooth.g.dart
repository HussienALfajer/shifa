// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_copy_tooth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanCopyTooth _$PlanCopyToothFromJson(Map<String, dynamic> json) =>
    PlanCopyTooth(
      tooth: (json['tooth'] as num).toInt(),
      words: json['words'] as String,
    );

Map<String, dynamic> _$PlanCopyToothToJson(PlanCopyTooth instance) =>
    <String, dynamic>{'tooth': instance.tooth, 'words': instance.words};
