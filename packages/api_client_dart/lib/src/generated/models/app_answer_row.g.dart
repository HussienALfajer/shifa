// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_answer_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppAnswerRow _$AppAnswerRowFromJson(Map<String, dynamic> json) => AppAnswerRow(
  asked: (json['asked'] as num).toInt(),
  at: DateTime.parse(json['at'] as String),
  branchId: json['branchId'] as String,
  guardian: json['guardian'] == null
      ? null
      : PlanGuardian.fromJson(json['guardian'] as Map<String, dynamic>),
  id: json['id'] as String,
  no: (json['no'] as List<dynamic>)
      .map((e) => AppAnswerItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  open: (json['open'] as List<dynamic>)
      .map((e) => AppAnswerItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  patient: AppAnswerPatient.fromJson(json['patient'] as Map<String, dynamic>),
  phone: json['phone'] as String?,
  planId: json['planId'] as String,
  takesBack: json['takesBack'] == null
      ? null
      : PlanItemBooking.fromJson(json['takesBack'] as Map<String, dynamic>),
  whole: json['whole'] as bool,
  yes: (json['yes'] as List<dynamic>)
      .map((e) => AppAnswerItem.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$AppAnswerRowToJson(AppAnswerRow instance) =>
    <String, dynamic>{
      'asked': instance.asked,
      'at': instance.at.toIso8601String(),
      'branchId': instance.branchId,
      'guardian': instance.guardian,
      'id': instance.id,
      'no': instance.no,
      'open': instance.open,
      'patient': instance.patient,
      'phone': instance.phone,
      'planId': instance.planId,
      'takesBack': instance.takesBack,
      'whole': instance.whole,
      'yes': instance.yes,
    };
