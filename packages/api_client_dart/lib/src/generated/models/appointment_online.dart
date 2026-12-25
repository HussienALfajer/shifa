// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booked_for.dart';
import 'fee.dart';

part 'appointment_online.g.dart';

@JsonSerializable()
class AppointmentOnline {
  const AppointmentOnline({
    required this.bookedFor,
    required this.bookerName,
    required this.phoneVerified,
    required this.shownFee,
  });

  factory AppointmentOnline.fromJson(Map<String, Object?> json) =>
      _$AppointmentOnlineFromJson(json);

  final BookedFor bookedFor;
  @JsonKey(includeIfNull: true)
  final String? bookerName;
  final bool phoneVerified;
  final Fee shownFee;

  Map<String, Object?> toJson() => _$AppointmentOnlineToJson(this);
}
