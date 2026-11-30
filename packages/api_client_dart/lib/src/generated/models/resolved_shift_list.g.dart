// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'resolved_shift_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ResolvedShiftList _$ResolvedShiftListFromJson(Map<String, dynamic> json) =>
    ResolvedShiftList(
      shifts: (json['shifts'] as List<dynamic>)
          .map((e) => ResolvedShift.fromJson(e as Map<String, dynamic>))
          .toList(),
      timeZone: json['timeZone'] as String,
    );

Map<String, dynamic> _$ResolvedShiftListToJson(ResolvedShiftList instance) =>
    <String, dynamic>{'shifts': instance.shifts, 'timeZone': instance.timeZone};
