// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_schedule_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetScheduleRequest _$SetScheduleRequestFromJson(Map<String, dynamic> json) =>
    SetScheduleRequest(
      branchId: json['branchId'] as String,
      effectiveUntil: json['effectiveUntil'] as String?,
      expectedUpdatedAt: json['expectedUpdatedAt'] == null
          ? null
          : DateTime.parse(json['expectedUpdatedAt'] as String),
      overbookLimit: (json['overbookLimit'] as num).toInt(),
      shifts: (json['shifts'] as List<dynamic>)
          .map((e) => WeeklyShift.fromJson(e as Map<String, dynamic>))
          .toList(),
      stepMinutes: (json['stepMinutes'] as num).toInt(),
      effectiveFrom: json['effectiveFrom'] as String?,
    );

Map<String, dynamic> _$SetScheduleRequestToJson(SetScheduleRequest instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'effectiveFrom': ?instance.effectiveFrom,
      'effectiveUntil': instance.effectiveUntil,
      'expectedUpdatedAt': instance.expectedUpdatedAt?.toIso8601String(),
      'overbookLimit': instance.overbookLimit,
      'shifts': instance.shifts,
      'stepMinutes': instance.stepMinutes,
    };
