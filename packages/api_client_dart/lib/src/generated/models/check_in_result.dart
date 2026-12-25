// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'checked_in.dart';
import 'my_appointment.dart';

part 'check_in_result.g.dart';

@JsonSerializable()
class CheckInResult {
  const CheckInResult({required this.arrived, required this.choose});

  factory CheckInResult.fromJson(Map<String, Object?> json) =>
      _$CheckInResultFromJson(json);

  final List<CheckedIn> arrived;
  final List<MyAppointment> choose;

  Map<String, Object?> toJson() => _$CheckInResultToJson(this);
}
