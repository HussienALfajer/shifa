// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_type.dart';
import 'appointment_type_counts.dart';

part 'appointment_type_list.g.dart';

@JsonSerializable()
class AppointmentTypeList {
  const AppointmentTypeList({required this.counts, required this.items});

  factory AppointmentTypeList.fromJson(Map<String, Object?> json) =>
      _$AppointmentTypeListFromJson(json);

  final AppointmentTypeCounts counts;
  final List<AppointmentType> items;

  Map<String, Object?> toJson() => _$AppointmentTypeListToJson(this);
}
